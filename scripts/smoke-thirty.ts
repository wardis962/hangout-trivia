// Rule checks and a full 30 Second Challenge match on its own short-timer server. Run: npm run smoke:thirty
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { PROMPTS } from "../src/server/data/thirtySecondsPrompts";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import { matchAnswer, normalize } from "../src/server/modes/answerMatching";
import { thirtySeconds } from "../src/server/modes/thirtySeconds";
import type {
  Ack,
  ClientToServerEvents,
  PlayerPublic,
  RoomCode,
  ServerToClientEvents,
  TeamId,
  ThirtySecondsView,
} from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type State = ReturnType<typeof thirtySeconds.init>;

const PORT = 3998;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

const look = (state: State, now = 0, id = "a"): ThirtySecondsView => {
  const view = thirtySeconds.getView(state, id, now);
  if (view.modeId !== "thirty-seconds") throw new Error("wrong view");
  return view;
};

function promptChecks(): void {
  console.log("prompts");
  const answers = (prompt: string): readonly string[] => PROMPTS.find((p) => p.prompt === prompt)?.answers ?? [];
  check("every list is long enough", PROMPTS.every((p) => p.answers.length >= 20));
  const clashes = PROMPTS.flatMap((p) => {
    const names = p.answers.flatMap((e) => [...new Set(e.split("|").map(normalize))]);
    return names.filter((n, i) => names.indexOf(n) !== i || !n).map((n) => `${p.prompt}: ${n}`);
  });
  check("no name means two answers", clashes.length === 0, clashes);
  const missed = PROMPTS.flatMap((p) =>
    p.answers.filter((e) => matchAnswer(e.split("|")[0], p.answers, { forgiveLongWords: true }) !== e.split("|")[0]),
  );
  check("every answer matches itself", missed.length === 0, missed);

  const long = { forgiveLongWords: true };
  const all = answers("Name a country");
  check("jorden is Jordan", matchAnswer("jorden", all, long) === "Jordan");
  check("two typos in a long word", matchAnswer("Phillipines", all, long) === "Philippines");
  check("two typos stay rejected without the option", matchAnswer("Phillipines", all) === null);
  check("Australia is not a European country", matchAnswer("Australia", answers("Name a country in Europe"), long) === null);
  check("a typo between two countries is not guessed", matchAnswer("Slovekia", all, long) === null);
  check("U.S.A. and usa are the same", matchAnswer("U.S.A.", all, long) === "United States" && matchAnswer("usa", all, long) === "United States");
}

function ruleChecks(): void {
  console.log("rules");
  const player = (id: string): PlayerPublic =>
    ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, x: 0, y: 0, equipped: DEFAULT_EQUIPPED });
  const everyone = new Set(["a", "b", "c", "d"]);
  const act = thirtySeconds.handleAction.bind(thirtySeconds);
  const tick = (s: typeof fresh, now: number, online: ReadonlySet<string>): typeof fresh => thirtySeconds.tick(s, now, online, new Map());

  const fresh = thirtySeconds.init(["a", "b", "c", "d"].map(player), {}, 0);
  check("the prompt stays secret while picking teams", look(fresh).prompt === "");
  check("only the leader starts", act(fresh, "b", { kind: "start" }, 0) === fresh);
  check("only the leader randomizes", act(fresh, "b", { kind: "randomize" }, 0) === fresh);
  const mixed = look(act(fresh, "a", { kind: "randomize" }, 0)).teams;
  check("randomize makes even teams of everyone", mixed.A.length === 2 && mixed.B.length === 2 && new Set([...mixed.A, ...mixed.B]).size === 4);
  let st = act(fresh, "a", { kind: "join", team: "B" }, 0);
  st = act(st, "a", { kind: "join", team: "A" }, 0);
  check("switching sides leaves the old one", look(st).teams.A.join() === "a" && look(st).teams.B.length === 0);
  let crowded = st;
  for (const id of ["b", "c", "d"]) crowded = act(crowded, id, { kind: "join", team: "A" }, 0);
  check("cannot start against an empty team", !look(crowded).canStart && act(crowded, "a", { kind: "start" }, 0) === crowded);
  check("leader role moves on if they drop", look(tick(fresh, 1, new Set(["b", "c"])), 1, "b").canManage);
  const filled = look(act(st, "a", { kind: "start" }, 0)).teams;
  check("undecided players are added evenly", filled.A.length === 2 && filled.B.length === 2, filled);

  // Fixed teams a,c against b,d with team A to start.
  st = act(st, "b", { kind: "join", team: "B" }, 0);
  st = act(st, "c", { kind: "join", team: "A" }, 0);
  st = act(st, "d", { kind: "join", team: "B" }, 0);
  st = { ...act(st, "a", { kind: "start" }, 0), activeTeam: "A", prompts: [{ prompt: "Name one", answers: ["Jordan", "Egypt", "United States|USA", "Iraq", "Syria"] }] };
  const start = tick(st, 4_000, everyone);
  check("first turn after the intro", look(start).stage === "turn" && look(start).activeId === "a");
  check("only the active player answers", act(start, "b", "Egypt", 4_001) === start && act(start, "c", "Egypt", 4_001) === start);

  const wrong = act(start, "a", "Narnia", 5_000);
  check("unknown answer: no strike, same turn", look(wrong).rejected?.text === "Narnia" && look(wrong).strikes.A === 0 && look(wrong).activeId === "a");
  check("and the clock keeps running", look(wrong, 5_000).msLeft === 11_000);
  const ok = act(wrong, "a", "jorden", 5_500);
  check("typo is corrected", look(ok).last?.kind === "accepted" && look(ok).last?.answer === "Jordan");
  check("turn goes to the other team", look(ok).activeId === "b" && look(ok).nextId === "c" && look(ok).rejected === null);
  const repeat = act(ok, "b", "JORDAN", 6_000);
  check("repeat is a strike", look(repeat).last?.kind === "repeat" && look(repeat).strikes.B === 1);
  let chain = act(act(act(start, "a", "usa", 4_100), "b", "egypt", 4_200), "c", "iraq", 4_300);
  check("everyone gets a go in order", look(chain).activeId === "d");
  chain = act(chain, "d", "United States", 4_400);
  check("an alias counts as a repeat", look(chain).last?.kind === "repeat" && look(chain).activeId === "a");

  check("answer just after the buzzer still counts", look(act(start, "a", "Egypt", 16_250)).last?.kind === "accepted");
  check("no strike inside the grace period", tick(start, 16_250, everyone) === start);
  const slow = tick(start, 16_300, everyone);
  check("timeout is a strike", look(slow).last?.kind === "timeout" && look(slow).strikes.A === 1 && look(slow).activeId === "b");
  check("too late is ignored", act(start, "a", "Egypt", 16_301) === start);

  const lost = act({ ...start, strikes: { A: 2, B: 0 }, used: new Set(["Egypt"]) }, "a", "Egypt", 5_000);
  check("third strike loses the round", look(lost).stage === "roundEnd" && look(lost).roundWinner === "B" && look(lost).wins.B === 1);
  const second = tick(lost, 10_000, everyone);
  check("loser starts the next round, clean slate", look(second).round === 2 && look(second).activeTeam === "A" && look(second).strikes.A === 0 && second.used.size === 0);
  const four = new Set(["Jordan", "Egypt", "Iraq", "United States"]);
  check("list used up: tie is replayed", look(act({ ...start, used: four }, "a", "Syria", 5_000)).roundWinner === null);
  check("list used up: fewer strikes wins", look(act({ ...start, used: four, strikes: { A: 1, B: 0 } }, "a", "Syria", 5_000)).roundWinner === "B");
  const final = tick({ ...lost, wins: { A: 2, B: 3 } }, 10_000, everyone);
  check("three rounds win the match", thirtySeconds.isComplete(final) && look(final).matchWinner === "B");
  check("winners top the results", look(final).scores.slice(0, 2).every((s) => ["b", "d"].includes(s.playerId)));

  const skipped = tick(start, 6_000, new Set(["b", "c", "d"]));
  check("offline player is skipped with a full clock", look(skipped, 6_000).activeId === "c" && look(skipped, 6_000).msLeft === 12_000 && look(skipped).strikes.A === 0);
  const paused = tick(start, 6_000, new Set(["b", "d"]));
  check("whole team offline pauses", look(paused).stage === "paused");
  check("and resumes when one is back", look(tick(paused, 20_000, new Set(["b", "c", "d"]))).activeId === "c");
  const forfeit = look(tick({ ...paused, wins: { A: 2, B: 0 } }, 36_000, new Set(["b", "d"])));
  check("or forfeits after 30s", forfeit.matchWinner === "B" && forfeit.scores[0].playerId === "b", forfeit);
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

async function matchChecks(): Promise<void> {
  console.log("full match");
  const a = await connect();
  const b = await connect();
  const seen: ThirtySecondsView[] = [];
  b.on("mode:state", (v) => {
    if (v.modeId === "thirty-seconds") seen.push(v);
  });
  const until = async (predicate: (v: ThirtySecondsView) => boolean): Promise<ThirtySecondsView> => {
    for (let i = 0; i < 1600; i++) {
      const found = seen.find(predicate);
      if (found) return found;
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error("timed out waiting for a game view");
  };

  const ids = { A: "thirty-leader-01", B: "thirty-guest-001" };
  const sockets: Record<TeamId, Client> = { A: a, B: b };
  const created = await call<{ code: RoomCode }>((cb) => a.emit("room:create", { playerId: ids.A, nickname: "A" }, cb));
  if (!created.ok) throw new Error("create failed");
  await call((cb) => b.emit("room:join", { code: created.data.code, playerId: ids.B, nickname: "B" }, cb));
  b.emit("player:ready", { ready: true });
  await new Promise((r) => setTimeout(r, 100));
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "thirty-seconds" }, cb));
  check("leader opens the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);
  await until((v) => v.stage === "teams");
  check("players pick teams", (await call((cb) => a.emit("mode:team", { kind: "join", team: "A" }, cb))).ok && (await call((cb) => b.emit("mode:team", { kind: "join", team: "B" }, cb))).ok);
  check("guest cannot start", !(await call((cb) => b.emit("mode:team", { kind: "start" }, cb))).ok);
  check("leader starts", (await call((cb) => a.emit("mode:team", { kind: "start" }, cb))).ok);

  const first = await until((v) => v.stage === "turn");
  const me = first.activeTeam;
  const rival: TeamId = me === "A" ? "B" : "A";
  const answer = PROMPTS.find((p) => p.prompt === first.prompt)?.answers[0].split("|")[0] ?? "";
  check("wrong player is refused", !(await call((cb) => sockets[rival].emit("mode:answer", { text: answer }, cb))).ok);
  await call((cb) => sockets[me].emit("mode:answer", { text: "qqqq" }, cb));
  check("everyone sees the rejected answer", (await until((v) => v.rejected !== null)).rejected?.text === "qqqq");
  await call((cb) => sockets[me].emit("mode:answer", { text: answer }, cb));
  check("accepted answer is announced", (await until((v) => v.last?.kind === "accepted")).last?.answer === answer);
  await call((cb) => sockets[rival].emit("mode:answer", { text: answer }, cb));
  check("repeat is announced as a strike", (await until((v) => v.last?.kind === "repeat")).strikes[rival] === 1);
  check("nothing sent to players holds the answer list", !JSON.stringify(seen).includes("answers"));

  // Nobody answers from here on, so timeouts play the match out.
  const done = await until((v) => v.stage === "results");
  check("match ends with a winner", done.matchWinner !== null && done.scores.length === 2);
  check("back to the lobby", (await call((cb) => a.emit("leader:backToLobby", cb))).ok);
  a.disconnect();
  b.disconnect();
}

promptChecks();
ruleChecks();

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", TS_TURN_MS: "500", TS_INTRO_MS: "100", TS_ROUND_END_MS: "100" },
  stdio: "inherit",
});

matchChecks()
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    server.kill();
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
