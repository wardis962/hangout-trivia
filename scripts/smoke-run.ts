// Checks the rules of Run For It! and plays a short match on its own fast server. Run: npm run smoke:run
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { io, type Socket } from "socket.io-client";
import { zoneCenter, zoneOf } from "../src/shared/arena";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import { CHOICE_QUESTIONS, FACT_QUESTIONS, TRICKY_QUESTIONS } from "../src/server/data/runForItQuestions";
import { runForIt, runTime } from "../src/server/modes/runForIt";
import { loadHistory, markSeen, seenBy } from "../src/server/questionHistory";
import type { Ack, ClientToServerEvents, PlayerPosition, PlayerPublic, RoomCode, RunForItView, ServerToClientEvents } from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type State = ReturnType<typeof runForIt.init>;

const PORT = 3997;
const TEMP = mkdtempSync(join(tmpdir(), "run-for-it-"));
const HISTORY_FILE = join(TEMP, "match.json");
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

function look(state: State, now = 0): RunForItView {
  const view = runForIt.getView(state, "a", now);
  if (view.modeId !== "run-for-it") throw new Error("wrong view");
  return view;
}

const player = (id: string): PlayerPublic =>
  ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });

function ruleChecks(): void {
  console.log("questions");
  check("at least 100", CHOICE_QUESTIONS.length >= 100, CHOICE_QUESTIONS.length);
  check("no prompt twice", new Set(CHOICE_QUESTIONS.map((x) => x.prompt)).size === CHOICE_QUESTIONS.length);
  check("four different answers each", CHOICE_QUESTIONS.every((x) => new Set(x.answers.map((a) => a.toLowerCase())).size === 4));
  check("answers are short enough for the floor", CHOICE_QUESTIONS.every((x) => x.answers.every((a) => a.length <= 20)));

  console.log("rules");
  check("every zone contains its own middle", [0, 1, 2, 3].every((z) => zoneOf(zoneCenter(z).x, zoneCenter(z).y) === z));
  check("rounds get faster, but never under 4s", runTime(0) === 8_000 && runTime(1) === 7_500 && runTime(14) === 4_000);

  const online = new Set(["a", "b", "c"]);
  /** Runs one round with some players on the right zone and the rest on a wrong one. Stops at the drop. */
  const round = (from: State, right: string[], here: ReadonlySet<string> = online): State => {
    const correct = from.questions[from.index].correct;
    const at = new Map(from.playerIds.map((id) => [id, zoneCenter(right.includes(id) ? correct : (correct + 1) % 4)]));
    let s = from;
    while (s.stage !== "drop") s = runForIt.tick(s, s.deadline, here, at);
    return s;
  };
  const next = (s: State): State => runForIt.tick(s, s.deadline, online, new Map());

  const start = runForIt.init(["a", "b", "c"].map(player), {}, 0);
  check("answers stay hidden while reading", look(start).answers.length === 0 && look(start).correct === null);
  const run = next(start);
  check("then all four appear, without the solution", look(run).stage === "run" && look(run).answers.length === 4 && look(run).correct === null);
  const lock = next(run);
  check("the solution is still secret while locked", look(lock).stage === "lock" && look(lock).correct === null);
  check("no moving after the buzzer, except for the grace period", runForIt.arena?.canMove(run, run.stageAt + 1) === true && runForIt.arena.canMove(lock, lock.stageAt + 100) && !runForIt.arena.canMove(lock, lock.stageAt + 300));

  const one = round(start, ["a", "b"]);
  check("wrong zone costs a life", look(one).fell.join() === "c" && look(one).lives.c === 2 && look(one).lives.a === 3);
  check("the solution shows on the drop", look(one).correct === start.questions[0].correct);
  const two = next(one);
  check("only those who fell are put back", look(two).stage === "ready" && look(two).respawns.map((r) => r.playerId).join() === "c");
  const away = round(two, ["a", "b", "c"], new Set(["a", "b"]));
  check("an offline player falls", look(away).fell.join() === "c" && look(away).lives.c === 1);
  const out = round(next(away), ["a", "b"]);
  check("three misses and you are out", look(out).lives.c === 0);
  const ghost = round(next(out), []);
  check("ghosts cannot fall again", look(ghost).fell.join() === "a,b" && look(ghost).lives.c === 0);
  const lastLife = round(next(ghost), []);
  const spared = round(next(lastLife), []);
  check("if everyone left would be out, nobody is", look(spared).spared && look(spared).lives.a === 1 && look(spared).lives.b === 1);
  const end = next(round(next(spared), ["b"]));
  check("last one standing wins", runForIt.isComplete(end) && look(end).scores[0].playerId === "b", look(end));

  const solo = runForIt.init([player("a")], {}, 0);
  check("solo game keeps going after a miss", look(next(round(solo, [], new Set(["a"])))).stage === "ready");
  let long = start;
  for (let i = 0; i < 15; i++) long = next(round(long, ["a", "b", "c"]));
  check("ends after 15 rounds at most", long.stage === "results");
}

function historyChecks(): void {
  console.log("fresh questions");
  const file = join(TEMP, "rules.json");
  loadHistory(file);
  const deal = (...ids: string[]): string[] =>
    runForIt.init(ids.map(player), {}, 0, ids.map(seenBy)).questions.map((x) => x.prompt);
  const tricky = new Set(TRICKY_QUESTIONS.map((x) => x.prompt));
  check("tricky questions and facts take turns", deal("a").every((p, i) => tricky.has(p) === (i % 2 === 0)));

  let now = 1;
  let repeats = 0;
  const order: string[] = [];
  const matches = Math.floor(Math.min(FACT_QUESTIONS.length / 7, TRICKY_QUESTIONS.length / 8));
  for (let m = 0; m < matches; m++) {
    for (const p of deal("a")) {
      if (order.includes(p)) repeats++;
      order.push(p);
      markSeen(["a"], p, now++);
    }
  }
  check(`no repeats in ${matches} full matches`, repeats === 0, repeats);

  for (const x of CHOICE_QUESTIONS) {
    if (order.includes(x.prompt)) continue;
    order.push(x.prompt);
    markSeen(["a"], x.prompt, now++);
  }
  const older = [FACT_QUESTIONS, TRICKY_QUESTIONS].flatMap((list) => {
    const kind = new Set(list.map((x) => x.prompt));
    return order.filter((p) => kind.has(p)).slice(0, Math.ceil(list.length / 2));
  });
  const again = [deal("a"), deal("a"), deal("a")];
  check("after that, only ones from the older half come back", again.flat().every((p) => older.includes(p)));
  check("in a new random order each time", new Set([order.slice(0, 15), ...again].map((d) => d.join())).size === 4);

  // b has seen half of each kind; with a, who has seen all, the other half is still the best choice.
  const half = [FACT_QUESTIONS, TRICKY_QUESTIONS].flatMap((list) => list.slice(0, list.length / 2).map((x) => x.prompt));
  for (const p of half) markSeen(["b"], p, now++);
  check("a group gets what the fewest of them have seen", deal("a", "b").every((p) => !half.includes(p)));

  const before = JSON.stringify([...seenBy("b")]);
  loadHistory(file);
  check("history survives a restart", before.length > 2 && JSON.stringify([...seenBy("b")]) === before);
}

function connect(): Promise<Client> {
  return new Promise((resolve) => {
    const socket: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
    socket.once("connect", () => resolve(socket));
  });
}

const call = <T>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> => new Promise(run);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function match(): Promise<void> {
  console.log("full match");
  const a = await connect();
  const b = await connect();
  const seen: RunForItView[] = [];
  let spots: PlayerPosition[] = [];
  a.on("mode:state", (v) => {
    if (v.modeId === "run-for-it") seen.push(v);
  });
  a.on("lobby:positions", (p) => (spots = p));
  const until = async (test: (v: RunForItView) => boolean): Promise<RunForItView> => {
    for (let i = 0; i < 400; i++) {
      const hit = seen.find(test);
      if (hit) return hit;
      await sleep(25);
    }
    throw new Error("timed out waiting for a game view");
  };
  const ids = ["run-leader-00001", "run-guest-000002"];
  const created = await call<{ code: RoomCode }>((cb) => a.emit("room:create", { playerId: ids[0], nickname: "A" }, cb));
  if (!created.ok) throw new Error("create failed");
  await call((cb) => b.emit("room:join", { code: created.data.code, playerId: ids[1], nickname: "B" }, cb));
  b.emit("player:ready", { ready: true });
  await sleep(100);
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "run-for-it" }, cb));
  check("leader starts the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);
  const where = (id: string): PlayerPosition | undefined => spots.find((p) => p.playerId === id);
  await sleep(150);
  check("everyone starts in the middle", ids.every((id) => Math.hypot(where(id)?.x ?? 99, where(id)?.y ?? 99) < 2), spots);

  // A always runs to the right answer, B to the top left whatever the question.
  let playing = true;
  const runner = (async () => {
    while (playing) {
      const now = seen[seen.length - 1];
      const truth = CHOICE_QUESTIONS.find((x) => x.prompt === now?.prompt)?.answers[0];
      const zone = now?.stage === "run" ? now.answers.indexOf(truth ?? "") : -1;
      if (zone >= 0) a.emit("player:move", zoneCenter(zone));
      const wrong = zone === 0 ? 1 : 0;
      if (zone >= 0) b.emit("player:move", zoneCenter(wrong));
      await sleep(60);
    }
  })();
  const first = await until((v) => v.stage === "drop" && v.round === 1);
  check("moving is allowed, and the server decides who fell", first.fell.join() === ids[1], first);
  const held = where(ids[0]);
  a.emit("player:move", { x: 0, y: 0 });
  await sleep(150);
  check("nobody moves during the drop", where(ids[0])?.x === held?.x && where(ids[0])?.y === held?.y);
  const done = await until((v) => v.stage === "results");
  playing = false;
  await runner;
  loadHistory(HISTORY_FILE);
  const shown = [...new Set(seen.map((v) => v.prompt))].sort().join();
  check("only questions that were shown are remembered, for both", ids.every((id) => [...seenBy(id).keys()].sort().join() === shown), shown);
  check("the match ends with A on top", done.round === 3 && done.scores[0].playerId === ids[0] && done.lives[ids[1]] === 0, done);
  check("back to the lounge", (await call((cb) => a.emit("leader:backToLobby", cb))).ok);
  await sleep(150);
  check("and nobody lands in the furniture", ids.every((id) => (where(id)?.y ?? 0) > 2.5), spots);
  a.disconnect();
  b.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE, RF_READY_MS: "300", RF_RUN_MS: "1500", RF_LOCK_MS: "400", RF_DROP_MS: "600" },
  stdio: "inherit",
});

Promise.resolve()
  .then(ruleChecks)
  .then(historyChecks)
  .then(match)
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    server.kill();
    rmSync(TEMP, { recursive: true, force: true });
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
