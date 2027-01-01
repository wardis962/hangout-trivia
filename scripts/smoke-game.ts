// Plays a full No Duplicates game on its own short-timer server. Run: npm run smoke:game
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { QUESTIONS } from "../src/server/data/noDuplicatesQuestions";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import { matchAnswer } from "../src/server/modes/answerMatching";
import { noDuplicates, openKey } from "../src/server/modes/noDuplicates";
import type {
  Ack,
  ClientToServerEvents,
  NoDuplicatesView,
  PlayerPublic,
  RoomCode,
  ServerToClientEvents,
} from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const PORT = 3999;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

function connect(): Promise<Client> {
  return new Promise((resolve) => {
    // Keeps retrying until the freshly spawned server is listening.
    const socket: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
    socket.once("connect", () => resolve(socket));
  });
}

function call<T>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> {
  return new Promise((resolve) => run(resolve));
}

/** Records every view so a test can never miss one that arrived early. */
function watch(socket: Client) {
  const seen: NoDuplicatesView[] = [];
  socket.on("mode:state", (v) => {
    if (v.modeId === "no-duplicates") seen.push(v);
  });
  return async (predicate: (v: NoDuplicatesView) => boolean): Promise<NoDuplicatesView> => {
    for (let i = 0; i < 200; i++) {
      const found = seen.find(predicate);
      if (found) return found;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error("timed out waiting for a game view");
  };
}

function leaderView(state: Parameters<typeof noDuplicates.getView>[0], now: number): NoDuplicatesView {
  const view = noDuplicates.getView(state, "L", now);
  if (view.modeId !== "no-duplicates") throw new Error("wrong view");
  return view;
}

async function main(): Promise<void> {
  console.log("answer matching");
  const list = ["United States|USA|America", "Austria", "Australia", "Iran", "Iraq", "Jordan"];
  check("alias", matchAnswer("usa", list) === "United States");
  check("case and punctuation", matchAnswer("  JORDAN! ", list) === "Jordan");
  check("one typo in a long word", matchAnswer("Jordon", list) === "Jordan");
  check("no typo guessing for short words", matchAnswer("Irak", list) === null);
  check("unknown answer", matchAnswer("Narnia", list) === null);

  console.log("judging rules");
  const fixture = (id: string, isLeader: boolean): PlayerPublic =>
    ({ playerId: id, nickname: id, isLeader, ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });
  const players = [fixture("L", true), fixture("P", false), fixture("Q", false)];
  const everyone = new Set(["L", "P", "Q"]);
  const LATE = 30_000; // past the answer timer, so a round ends even if someone has not answered
  const fruit = { prompt: "Name a fruit", answers: ["Apple", "Banana", "Cherry"] };
  const round = (question: { prompt: string; answers?: readonly string[] }, said: Record<string, string>) => {
    let st = noDuplicates.init(players, {}, 0);
    st = { ...st, questions: [question] };
    for (const [id, text] of Object.entries(said)) st = noDuplicates.handleAction(st, id, text, 1);
    return noDuplicates.tick(st, LATE, everyone, new Map());
  };
  const skipped = round(fruit, { L: "apple", P: "Banana", Q: "cherry" });
  check("closed question with only listed answers skips judging", skipped.stage === "reveal");
  const flagged = round(fruit, { L: "apple", P: "Banana", Q: "pizza" });
  check("an unlisted answer on a closed question needs a ruling", flagged.stage === "judging");
  check("and starts rejected", leaderView(flagged, LATE).judge.find((e) => e.playerId === "Q")?.rejected === true);
  const open = round({ prompt: "Name something round" }, { L: "ball", P: "Moon", Q: "coin" });
  check("open question always goes to judging", open.stage === "judging");
  check("and starts accepted", leaderView(open, LATE).judge.every((e) => !e.rejected));
  const alone = round({ prompt: "Name something round" }, { L: "ball" });
  check("alone the leader still judges their own answer", alone.stage === "judging");
  const mine = noDuplicates.handleAction(open, "L", { kind: "toggle", playerId: "L" }, LATE + 1);
  const refused = noDuplicates.handleAction(mine, "L", { kind: "done" }, LATE + 2);
  check("the leader rejects their own answer", leaderView(refused, LATE + 2).reveal.find((r) => r.playerId === "L")?.outcome === "invalid" && refused.scores.get("L") === 0 && refused.scores.get("P") === 100);
  const both = round(fruit, { L: "burger", P: "Banana", Q: "pizza" });
  check("but cannot allow their own answer that is not on the list", noDuplicates.handleAction(both, "L", { kind: "toggle", playerId: "L" }, LATE + 1) === both);
  const gone = noDuplicates.tick(flagged, LATE + 1, new Set(["P", "Q"]), new Map());
  check("no leader connected: defaults stand", gone.stage === "reveal");
  const included = noDuplicates.handleAction(flagged, "L", { kind: "toggle", playerId: "Q" }, LATE + 1);
  check("leader includes an unlisted answer", leaderView(included, LATE + 1).judge.find((e) => e.playerId === "Q")?.rejected === false);
  check("a player cannot judge", noDuplicates.handleAction(flagged, "P", { kind: "toggle", playerId: "Q" }, LATE + 1) === flagged);
  check("judging gets 20s by default", leaderView(flagged, LATE).msLeft === 20_000);

  const seen = new Map(QUESTIONS.slice(0, QUESTIONS.length - 10).map((q, i) => [openKey(q), i + 1]));
  const fresh = noDuplicates.init(players, {}, 0, [seen]);
  check("questions you have seen come last", fresh.questions.every((q) => !seen.has(openKey(q))));

  console.log("full game");
  const a = await connect();
  const b = await connect();
  const c = await connect();
  const viewA = watch(a);
  const viewB = watch(b);
  const created = await call<{ code: RoomCode }>((cb) =>
    a.emit("room:create", { playerId: "game-leader-0001", nickname: "A" }, cb),
  );
  if (!created.ok) throw new Error("create failed");
  const { code } = created.data;
  await call((cb) => b.emit("room:join", { code, playerId: "game-guest-00002", nickname: "B" }, cb));
  await call((cb) => c.emit("room:join", { code, playerId: "game-guest-00003", nickname: "C" }, cb));
  b.emit("player:ready", { ready: true });
  c.emit("player:ready", { ready: true });
  await new Promise((r) => setTimeout(r, 200));
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "no-duplicates" }, cb));
  const notLeader = await call((cb) => b.emit("leader:startMode", cb));
  check("only the leader starts", !notLeader.ok && notLeader.error === "NOT_LEADER", notLeader);
  check("leader starts the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);

  const first = await viewB((v) => v.stage === "answering" && v.round === 1);
  check("question arrives without answers", first.prompt.startsWith("Name") && first.reveal.length === 0);

  // A and B give the same answer, C gives one that is on no list.
  // Open question: the leader rejects B. Closed question: C starts rejected and the leader includes it.
  const listed = QUESTIONS.find((q) => q.prompt === first.prompt)?.answers;
  const closed = listed !== undefined;
  const same = listed ? listed[0].split("|")[0] : "zzzz";
  console.log(`  (round 1 is a ${closed ? "closed" : "open"} question: "${first.prompt}")`);
  await call((cb) => a.emit("mode:answer", { text: same }, cb));
  const beforeReveal = await viewB((v) => v.submittedIds.length === 1);
  check("others cannot see an answer early", beforeReveal.myAnswer === null && beforeReveal.reveal.length === 0);
  const twice = await call((cb) => a.emit("mode:answer", { text: "changed" }, cb));
  check("one answer per round", !twice.ok);
  await call((cb) => b.emit("mode:answer", { text: same }, cb));
  await call((cb) => c.emit("mode:answer", { text: "qqqq" }, cb));
  const judging = await viewA((v) => v.stage === "judging" && v.round === 1);
  check("judging shows every answer", judging.judge.length === 3, judging.judge);
  check("same answers are grouped", judging.judge.filter((e) => e.sameCount === 1).length === 2, judging.judge);
  const early = await viewB((v) => v.stage === "judging" && v.round === 1);
  check("answers stay hidden until judging", early.reveal.length === 0);
  const sneaky = await call((cb) => b.emit("mode:judge", { kind: "toggle", playerId: "game-leader-0001" }, cb));
  check("only the leader judges", !sneaky.ok, sneaky);
  const own = await call((cb) => a.emit("mode:judge", { kind: "toggle", playerId: "game-leader-0001" }, cb));
  check("leader rejects their own answer", own.ok, own);
  check("and takes it back", (await call((cb) => a.emit("mode:judge", { kind: "toggle", playerId: "game-leader-0001" }, cb))).ok);
  const defaultC = judging.judge.find((e) => e.playerId === "game-guest-00003");
  check("unlisted answers start rejected only on closed questions", defaultC?.rejected === closed && defaultC?.unlisted === closed, defaultC);
  const target = closed ? "game-guest-00003" : "game-guest-00002";
  check("leader flips an answer", (await call((cb) => a.emit("mode:judge", { kind: "toggle", playerId: target }, cb))).ok);
  await viewA((v) => v.stage === "judging" && v.judge.find((e) => e.playerId === target)?.rejected === !closed);
  check("leader finishes judging", (await call((cb) => a.emit("mode:judge", { kind: "done" }, cb))).ok);
  const reveal = await viewA((v) => v.stage === "reveal" && v.round === 1);
  const outcome = (id: string) => reveal.reveal.find((r) => r.playerId === id)?.outcome;
  check("reveal lists everyone", reveal.reveal.length === 3);
  if (closed) {
    check("matching listed answers are duplicates", outcome("game-leader-0001") === "duplicate" && outcome("game-guest-00002") === "duplicate", reveal.reveal);
    check("an included answer scores", outcome("game-guest-00003") === "unique", reveal.reveal);
  } else {
    check("rejected answer scores 0", outcome("game-guest-00002") === "invalid", reveal.reveal);
    check("answer left alone by a rejection is unique", outcome("game-leader-0001") === "unique", reveal.reveal);
    check("different answer is unique", outcome("game-guest-00003") === "unique", reveal.reveal);
  }

  const second = await viewA((v) => v.stage === "answering" && v.round === 2);
  check("next round starts", second.submittedIds.length === 0);
  const done = await viewA((v) => v.stage === "results");
  check("results list every player", done.scores.length === 3);
  check("leader returns to the lobby", (await call((cb) => a.emit("leader:backToLobby", cb))).ok);

  a.disconnect();
  b.disconnect();
  c.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", ND_ROUNDS: "2", ND_ANSWER_MS: "3000", ND_JUDGE_MS: "3000", ND_REVEAL_MS: "600" },
  stdio: "inherit",
});

main()
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    server.kill();
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
