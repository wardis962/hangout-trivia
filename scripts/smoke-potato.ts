// Checks the answer lists and rules of Hot Potato and plays a short match on its own fast server. Run: npm run smoke:potato
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import { teamOf, type Teams } from "../src/shared/teamMatch";
import { PROMPTS } from "../src/server/data/listPrompts";
import { matchAnswer, normalize } from "../src/server/modes/answerMatching";
import { hotPotato, potatoKey } from "../src/server/modes/hotPotato";
import { NEXT } from "../src/server/modes/types";
import type { Ack, ClientToServerEvents, HotPotatoView, PlayerPublic, RoomCode, ServerToClientEvents } from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type State = ReturnType<typeof hotPotato.init>;

const PORT = 3998;
/** Every field of the view. A new one has to be looked at first: it could give the fuse away. */
const VIEW_KEYS = "gained,heat,holderId,last,lostId,modeId,nextId,prompt,rejected,round,scores,stage,totalRounds,turn,used";
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

function look(state: State): HotPotatoView {
  const view = hotPotato.getView(state, "a", 0);
  if (view.modeId !== "hot-potato") throw new Error("wrong view");
  return view;
}

const player = (id: string): PlayerPublic =>
  ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });
const say = (state: State, text: unknown, now = state.deadline - 1, id = state.holderId): State => hotPotato.handleAction(state, id, text, now);
const tick = (state: State, now: number, online: readonly string[] = state.order): State => hotPotato.tick(state, now, new Set(online), new Map());
/** A match whose fuse is already burning, with a small list. */
const holding = (ids: readonly string[], teams?: Teams, answers = ["Jordan", "Egypt", "United States|USA", "Iraq", "Syria", "Qatar", "Oman", "Yemen"]): State => {
  const ready = hotPotato.init(ids.map(player), { teams }, 0);
  return tick({ ...ready, prompts: ready.prompts.map(() => ({ prompt: "Name one", answers })) }, ready.deadline);
};
const points = (state: State, id: string): number | undefined => look(state).gained.find((g) => g.playerId === id)?.points;
/** Ends the round, and the pause after it. */
const boom = (state: State, online?: readonly string[]): State => tick(state, state.deadline, online);

function listChecks(): void {
  console.log("lists");
  const long = { forgiveLongWords: true };
  const answers = (prompt: string): readonly string[] => PROMPTS.find((p) => p.prompt === prompt)?.answers ?? [];
  const none = (name: string, list: string[]): void => check(name, list.length === 0, list);
  check(`at least 20 lists (${PROMPTS.length}), none twice`, PROMPTS.length >= 20 && new Set(PROMPTS.map((p) => p.prompt)).size === PROMPTS.length);
  none("every list has at least 20 answers", PROMPTS.filter((p) => p.answers.length < 20).map((p) => p.prompt));
  none("no name means two answers", PROMPTS.flatMap((p) => {
    const names = p.answers.flatMap((e) => [...new Set(e.split("|").map(normalize))]);
    return names.filter((n, i) => names.indexOf(n) !== i || !n).map((n) => `${p.prompt}: ${n}`);
  }));
  none("every name finds its own answer", PROMPTS.flatMap((p) => p.answers.flatMap((e) => e.split("|").filter((n) => matchAnswer(n, p.answers, long) !== e.split("|")[0]))));

  const all = answers("Name a country");
  check("jorden is Jordan, U.S.A. is usa", matchAnswer("jorden", all, long) === "Jordan" && matchAnswer("U.S.A.", all, long) === matchAnswer("usa", all, long));
  check("two typos in a long word", matchAnswer("Phillipines", all, long) === "Philippines" && matchAnswer("Phillipines", all) === null);
  check("Australia is not in Europe", matchAnswer("Australia", answers("Name a country in Europe"), long) === null);
  check("a typo between two countries is not guessed", matchAnswer("Slovekia", all, long) === null);
  const said: [string, string, string][] = [
    ["Name an animal", "cats", "Cat"], ["Name an animal", "mice", "Mouse"], ["Name an animal", "butterflies", "Butterfly"], ["Name an animal", "wolves", "Wolf"],
    ["Name a body part", "teeth", "Tooth"], ["Name a body part", "eyes", "Eye"], ["Name a body part", "the nose", "Nose"],
    ["Name a city or town in Jordan", "al salt", "Salt"], ["Name a city or town in Jordan", "zarka", "Zarqa"], ["Name a city or town in Jordan", "maan", "Ma'an"], ["Name a city or town in Jordan", "wadi musa", "Petra"],
    ["Name a currency", "JD", "Dinar"], ["Name a currency", "jordan dinar", "Dinar"], ["Name a currency", "egypt pound", "Egyptian pound"], ["Name a currency", "canada dollar", "Canadian dollar"], ["Name a currency", "turkey lira", "Lira"], ["Name a currency", "japan yen", "Yen"], ["Name a currency", "china yuan", "Yuan"], ["Name a currency", "uk pound", "Pound"], ["Name a city or town in Jordan", "jubeiha", "Jubeiha"], ["Name a currency", "kuwaiti dinar", "Kuwaiti dinar"], ["Name a currency", "złoty", "Zloty"],
    ["Name a vegetable", "potatoes", "Potato"], ["Name a vegetable", "bamia", "Okra"], ["Name a sport", "ping-pong", "Table tennis"], ["Name something you wear", "t shirts", "T-shirt"],
    ["Name a color", "gray", "Grey"], ["Name a musical instrument", "drums", "Drum"], ["Name a language", "farsi", "Persian"], ["Name a herb or spice", "zaatar", "Za'atar"],
    ["Name a country that has played at a football World Cup", "Curaçao", "Curacao"], ["Name a country that has played at a football World Cup", "jordan", "Jordan"],
  ];
  const wrong = said.filter(([prompt, text, want]) => matchAnswer(text, answers(prompt), long) !== want).map(([prompt, text]) => [prompt, text, matchAnswer(text, answers(prompt), long)]);
  check("the way people write it is understood", wrong.length === 0, wrong);
}

function ruleChecks(): void {
  console.log("rules");
  const ids = ["a", "b", "c", "d"];
  const fresh = hotPotato.init(ids.map(player), {}, 0);
  const first = look(fresh);
  check("6 rounds, or 4 in a match", first.totalRounds === 6 && look(hotPotato.init(ids.map(player), { short: true }, 0)).totalRounds === 4);
  check("ready shows the prompt and who starts", first.stage === "ready" && first.prompt !== "" && ids.includes(first.holderId ?? "") && first.nextId !== first.holderId);
  check("no answers before the fuse burns", say(fresh, "Egypt", 1) === fresh);
  check("anybody can start", new Set(Array.from({ length: 80 }, () => hotPotato.init(ids.map(player), {}, 0).holderId)).size === 4);

  const start = holding(ids);
  check("then the fuse burns", look(start).stage === "hold" && look(start).heat === 1);
  check("only the holder answers", ids.filter((id) => id !== start.holderId).every((id) => say(start, "Egypt", undefined, id) === start) && say(start, "Egypt", undefined, "zz") === start);
  check("only text counts", [null, undefined, 5, {}, "", "   ", NEXT].every((x) => say(start, x) === start));

  const passed = say(start, " jorden ");
  check("a right answer passes it on", look(passed).holderId === look(start).nextId && look(passed).turn === look(start).turn + 1);
  check("and everyone sees it", look(passed).last?.answer === "Jordan" && look(passed).last?.playerId === start.holderId && look(passed).used.join() === "Jordan");
  const unknown = say(say(passed, "Narnia"), "Mordor");
  check("not on the list: it stays, and tries are counted", unknown.holderId === passed.holderId && look(unknown).rejected?.count === 2 && look(unknown).rejected?.reason === "unknown" && look(unknown).rejected?.text === "Mordor" && unknown.turn === passed.turn);
  check("already used: it stays", look(say(passed, "JORDAN")).rejected?.reason === "used" && say(passed, "JORDAN").holderId === passed.holderId);
  check("an alias is used too", look(say(say(passed, "usa"), "United States")).rejected?.reason === "used");
  check("a wrong try is forgotten after passing", look(say(unknown, "Egypt")).rejected === null);
  check("long texts are cut", (look(say(start, "x".repeat(500))).rejected?.text.length ?? 0) === 40);

  let lap = start;
  const holders: string[] = [];
  for (const answer of ["Jordan", "Egypt", "Iraq", "Syria", "Oman"]) {
    holders.push(lap.holderId);
    lap = say(lap, answer);
  }
  check("a full circle, always in the same order", new Set(holders.slice(0, 4)).size === 4 && holders[4] === holders[0], holders);

  check("the last moment counts, the boom does not", say(start, "Egypt", start.deadline - 1) !== start && say(start, "Egypt", start.deadline) === start && say(start, "Egypt", start.deadline + 50) === start);
  check("no boom before its time", tick(start, start.deadline - 1).stage === "hold");
  const lost = boom(lap);
  check("it explodes on the holder", look(lost).stage === "boom" && look(lost).lostId === lap.holderId && look(lost).nextId === null);
  check("no answers after it", say(lost, "Yemen", lost.deadline - 1) === lost);
  // The first two answered twice and once, and the second one holds it now.
  check("points: nothing for the holder", points(lost, holders[1]) === 0 && points(lost, holders[0]) === 100 && points(lost, holders[2]) === 80, look(lost).gained);
  check("60 for only staying out of it", points(boom(start), start.order.find((id) => id !== start.holderId) ?? "") === 60);
  const eager = { ...start, given: new Map([["a", 9], ["b", 9], ["c", 9], ["d", 9]]) };
  check("never more than 100", look(boom(eager)).gained.every((g) => g.points === 100 || g.playerId === eager.holderId));
  const second = boom(lost);
  check("a clean new round", second.stage === "ready" && look(second).round === 2 && look(second).used.length === 0 && look(second).last === null && look(second).gained.length === 0 && look(second).lostId === null && look(second).turn > look(lost).turn);

  const few = holding(["a", "b"], undefined, ["Jordan", "Egypt"]);
  const empty = say(say(few, "Egypt"), "Jordan");
  check("list used up: nobody loses", empty.stage === "boom" && look(empty).lostId === null && look(empty).gained.every((g) => g.points === 80), look(empty));

  let end = lost;
  for (let i = 0; i < 100 && end.stage !== "results"; i++) end = boom(end);
  const final = look(end);
  check("over after 6 rounds, best first", hotPotato.isComplete(end) && final.round === 6 && final.scores[0].score >= final.scores[3].score && final.scores.reduce((sum, s) => sum + s.score, 0) > 0);
  check("a full score is 80 a round", hotPotato.fullScore(end) === 480 && hotPotato.fullScore(hotPotato.init(ids.map(player), { short: true }, 0)) === 320);
  const seen = new Map(PROMPTS.slice(0, 8).map((p, i) => [potatoKey(p), i + 1]));
  const later = Array.from({ length: 30 }, () => hotPotato.init([player("a")], {}, 0, [seen]).prompts).flat();
  check("lists you have seen come last", later.every((p) => !seen.has(potatoKey(p))) && hotPotato.currentQuestion?.(fresh) === potatoKey(fresh.prompts[0]));
}

function offlineChecks(): void {
  console.log("people who go offline");
  const start = holding(["a", "b", "c", "d"]);
  const [holder, next, after] = [start.holderId, look(start).nextId ?? "", look(say(start, "Egypt")).nextId ?? ""];
  const without = (...gone: string[]): string[] => start.order.filter((id) => !gone.includes(id));
  const t = 4_000;
  const away = tick(start, t, without(holder));
  check("a moment offline is fine", away.holderId === holder && tick(away, t + 900, without(holder)).holderId === holder);
  check("back in time: nothing happened", tick(tick(tick(away, t + 800), t + 1_000, without(holder)), t + 1_900, without(holder)).holderId === holder);
  const skipped = tick(away, t + 1_000, without(holder));
  check("then it moves on, without points", skipped.holderId === next && look(skipped).last?.kind === "skipped" && look(skipped).last?.playerId === holder && look(skipped).used.length === 0 && skipped.turn === start.turn + 1);
  check("straight to somebody who is here", tick(away, t + 1_000, without(holder, next)).holderId === after);
  let alone = away;
  for (let now = t; now < start.deadline; now += 200) alone = tick(alone, now, []);
  check("nobody else is here: it stays", alone.holderId === holder && alone.turn === start.turn && boom(alone, []).lostId === holder);

  const ghost = without(holder)[2];
  const second = boom(boom(start), without(ghost));
  const lit = tick(second, second.deadline, without(ghost));
  check("an offline player never starts", second.holderId !== ghost);
  check("away for the whole round: 0 points", points(boom(lit, without(ghost)), ghost) === 0);
  check("back halfway: they count", lit.holderId !== ghost && points(boom(tick(lit, lit.deadline - 100)), ghost) === 60);
}

function teamChecks(): void {
  console.log("teams, 3 against 2");
  const teams: Teams = { A: ["a", "b", "c"], B: ["d", "e"] };
  const ids = [...teams.A, ...teams.B];
  let state = holding(ids, teams, Array.from({ length: 30 }, (_, i) => `Answer number ${"abcdefghijklmnopqrstuvwxyzABCD"[i]}${i}`));
  const answers = state.prompts[0].answers;
  const holders: string[] = [];
  let promised = true;
  for (let i = 0; i < 12; i++) {
    holders.push(state.holderId);
    const next = look(state).nextId;
    state = say(state, answers[i]);
    if (state.holderId !== next) promised = false;
  }
  const sides = holders.map((id) => teamOf(teams, id));
  check("the teams take turns", sides.every((side, i) => i === 0 || side !== sides[i - 1]), holders);
  const turns = (id: string): number => holders.filter((x) => x === id).length;
  check("equal turns inside each team", teams.A.every((id) => turns(id) === 2) && teams.B.every((id) => turns(id) === 3), holders);
  check("next is always who it says", promised);
  const second = boom(boom(state));
  const third = boom(boom(boom(second)));
  check("the other team starts the next round", teamOf(teams, second.holderId) !== sides[0] && teamOf(teams, third.holderId) === sides[0]);
  check("either team can start the match", new Set(Array.from({ length: 60 }, () => teamOf(teams, holding(ids, teams).holderId))).size === 2);

  const start = holding(ids, teams);
  const mine = teams[teamOf(teams, start.holderId) ?? "A"];
  const rivals = ids.filter((id) => !mine.includes(id));
  const skip = (online: string[]): State => tick(tick(start, 4_000, online), 5_000, online);
  check("offline: a teammate takes over", mine.includes(skip(ids.filter((id) => id !== start.holderId)).holderId));
  check("the whole team offline: the others do", rivals.includes(skip(rivals).holderId));
  check("somebody left before the game: no empty turns", holding(["a", "d", "e"], teams).order.length === 3 && look(holding(["a", "b"], teams)).nextId !== null);
}

function soloChecks(): void {
  console.log("alone");
  const start = holding(["a"]);
  const again = say(start, "Egypt");
  check("the potato comes back to you", again.holderId === "a" && look(again).nextId === "a" && again.turn === start.turn + 1);
  check("every answer counts, although it explodes on you", points(boom(again), "a") === 20 && points(boom(start), "a") === 0);
  let end = again;
  for (let i = 0; i < 100 && end.stage !== "results"; i++) end = boom(end);
  check("and the game ends", hotPotato.isComplete(end) && look(end).scores.length === 1);
}

function secretChecks(): void {
  console.log("the fuse");
  const fuses: number[] = [];
  const heats: number[][] = [];
  let leaks = 0;
  let ticks = 0;
  for (let i = 0; i < 400; i++) {
    let state = holding(["a", "b", "c"]);
    const lit = 3_500;
    fuses.push(state.deadline - lit);
    heats.push(state.heatAt.map((at) => at - lit));
    const secrets = [state.deadline, state.deadline - lit, ...state.heatAt].map(String);
    let before = 1;
    while (state.stage === "hold") {
      const text = JSON.stringify(look(state));
      if (secrets.some((s) => text.includes(s)) || Object.keys(look(state)).sort().join() !== VIEW_KEYS) leaks++;
      if (state.heat < before) leaks++;
      before = state.heat;
      state = tick(state, Math.min(state.deadline, lit + 200 * ++ticks));
    }
    ticks = 0;
    if (Object.keys(look(state)).sort().join() !== VIEW_KEYS) leaks++;
  }
  check("no view holds it, or anything new", leaks === 0, leaks);
  check("14 to 30 seconds, all over the range", Math.min(...fuses) >= 14_000 && Math.max(...fuses) <= 30_000 && Math.min(...fuses) < 15_500 && Math.max(...fuses) > 28_500);
  const mean = (list: number[]): number => list.reduce((sum, x) => sum + x, 0) / list.length;
  const short = heats.filter((_, i) => fuses[i] < 20_000).map((h) => h[1]);
  const long = heats.filter((_, i) => fuses[i] > 24_000).map((h) => h[1]);
  check("the heat does not know the fuse", Math.abs(mean(short) - mean(long)) < 2_000, [mean(short), mean(long)]);
  check("sometimes it blows before it looks dangerous", heats.some((h, i) => h[1] > fuses[i]) && heats.some((h, i) => h[1] < fuses[i]));
}

const call = <T>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> => new Promise(run);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function match(): Promise<void> {
  console.log("full match");
  const [a, b] = await Promise.all(
    [0, 1].map(() => new Promise<Client>((resolve) => {
      const s: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
      s.once("connect", () => resolve(s));
    })),
  );
  const sockets = new Map([["potato-leader-01", a], ["potato-guest-0001", b]]);
  let view: HotPotatoView | null = null;
  let leaks = 0;
  let podium = false;
  const stages = new Set<string>();
  b.on("room:state", (room) => {
    podium = room.phase === "PODIUM";
  });
  b.on("mode:state", (v) => {
    if (v.modeId !== "hot-potato") return;
    view = v;
    stages.add(v.stage);
    if (Object.keys(v).sort().join() !== VIEW_KEYS) leaks++;
  });
  const until = async (test: (v: HotPotatoView) => boolean): Promise<HotPotatoView> => {
    for (let i = 0; i < 500; i++) {
      if (view && test(view)) return view;
      await sleep(10);
    }
    throw new Error("timed out waiting for a game view");
  };
  const created = await call<{ code: RoomCode }>((cb) => a.emit("room:create", { playerId: "potato-leader-01", nickname: "A" }, cb));
  if (!created.ok) throw new Error("create failed");
  await call((cb) => b.emit("room:join", { code: created.data.code, playerId: "potato-guest-0001", nickname: "B" }, cb));
  b.emit("player:ready", { ready: true });
  await sleep(100);
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "hot-potato" }, cb));
  check("leader starts the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);

  let refused = 0;
  let passes = 0;
  for (let round = 1; round <= 6; round++) {
    let now = await until((v) => v.stage === "hold" && v.round === round);
    const answers = (PROMPTS.find((p) => p.prompt === now.prompt)?.answers ?? []).map((entry) => entry.split("|")[0]);
    const send = (id: string | null, text: string): Promise<Ack<null>> => call((cb) => sockets.get(id ?? "")?.emit("mode:answer", { text }, cb));
    if (round === 1) {
      await send(now.holderId, "qqqq");
      check("everyone sees a wrong try", (await until((v) => v.rejected !== null)).rejected?.text === "qqqq");
    }
    for (let i = 0; i < 3; i++) {
      if (!(await send(now.nextId, answers[i])).ok) refused++;
      const { turn } = now;
      if ((await send(now.holderId, answers[i])).ok) passes++;
      now = await until((v) => v.turn > turn);
    }
    const over = await until((v) => v.stage === "boom" && v.round === round);
    if (over.lostId !== now.holderId || over.used.length !== 3 || over.gained.find((g) => g.playerId === over.lostId)?.points !== 0) throw new Error(`round ${round}: wrong ending`);
    if ((await send(over.holderId, answers[5])).ok) throw new Error("an answer after the boom counted");
  }
  check("only the holder can answer, and passes it on", refused === 18 && passes === 18, { refused, passes });
  await until((v) => v.stage === "results");
  await sleep(100);
  check("the match ends on the podium", podium && ["ready", "hold", "boom", "results"].every((s) => stages.has(s)), [...stages]);
  check("no view ever held anything about the fuse", leaks === 0, leaks);
  check("back to the lounge", (await call((cb) => a.emit("leader:backToLobby", cb))).ok);
  a.disconnect();
  b.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", HP_READY_MS: "200", HP_FUSE_MIN_MS: "700", HP_FUSE_MAX_MS: "1200", HP_BOOM_MS: "400" },
  stdio: "inherit",
});

Promise.resolve()
  .then(listChecks)
  .then(ruleChecks)
  .then(offlineChecks)
  .then(teamChecks)
  .then(soloChecks)
  .then(secretChecks)
  .then(match)
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    server.kill();
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
