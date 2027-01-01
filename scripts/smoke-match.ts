// Checks coins, teams and the podium, and plays a Team Match on its own fast server. Run: npm run smoke:match
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { zoneCenter } from "../src/shared/arena";
import { DEFAULT_EQUIPPED, STARTING_COINS } from "../src/shared/cosmetics";
import type { TeamId, Teams } from "../src/shared/teamMatch";
import type { Ack, ClientToServerEvents, GameView, PlayerPosition, PlayerPublic, RoomCode, RoomState, ServerToClientEvents } from "../src/shared/types";
import { BLUFFS } from "../src/server/data/bluffQuestions";
import { NUMBER_QUESTIONS } from "../src/server/data/howMuchQuestions";
import { CHOICE_QUESTIONS } from "../src/server/data/runForItQuestions";
import { bluff } from "../src/server/modes/bluff";
import { howMuch } from "../src/server/modes/howMuch";
import { noDuplicates } from "../src/server/modes/noDuplicates";
import { getMode, listModeInfo } from "../src/server/modes/registry";
import { runForIt } from "../src/server/modes/runForIt";
import { NEXT } from "../src/server/modes/types";
import { whereInJordan } from "../src/server/modes/whereInJordan";
import { gameCoins, judgeGame, matchPodium, pickMvp, soloPodium, soloWinners, teamAverages, totalCoins } from "../src/server/payout";
import { matchVerdict, newMatch, pickNextMode, refreshedTeams, shuffledTeams, withTeam } from "../src/server/teamMatch";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const PORT = 3993;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, JSON.stringify(detail) ?? "");
  }
}

const player = (id: string): PlayerPublic =>
  ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });
const score = (playerId: string, points: number) => ({ playerId, score: points });

function coinChecks(): void {
  console.log("coins");
  const coins = (results: { playerId: string; score: number }[], full: number): number[] =>
    Array.from(gameCoins(results, full, soloWinners(results)).values(), totalCoins);
  check("half a full score is 10, winning is 10 more", coins([score("a", 400), score("b", 200)], 800).join() === "25,10", coins([score("a", 400), score("b", 200)], 800));
  check("never more than 35 for one game", coins([score("a", 5000), score("b", 0)], 800).join() === "35,5");
  check("alone there is nobody to beat", coins([score("a", 800)], 800).join() === "25");
  check("everyone on the best score has won", coins([score("a", 400), score("b", 400), score("c", 0)], 800).join() === "25,25,5");
  check("nobody wins with nothing", coins([score("a", 0), score("b", 0)], 800).join() === "5,5");
  const every = listModeInfo().map((m) => getMode(m.id)!);
  check("every game says what a full score is, and has a title", every.every((m) => m.fullScore(m.init(["a", "b"].map(player), {}, 0)) > 0 && m.title.length > 2));
}

function teamChecks(): void {
  console.log("teams");
  const teams: Teams = { A: ["a", "b", "c"], B: ["d", "e"] };
  const results = [score("d", 300), score("a", 250), score("b", 250), score("c", 100), score("e", 200)];
  check("averages, so three against two is fair", JSON.stringify(teamAverages(results, teams)) === '{"A":200,"B":250}', teamAverages(results, teams));
  const game = judgeGame("bluff", "Title", results, teams);
  check("the better average gets the game", game.winner === "B" && game.best?.playerId === "d");
  check("what looks level is level", judgeGame("x", "T", [score("a", 100), score("d", 100.4)], teams).winner === null);
  check("nobody scored: no best player", judgeGame("x", "T", [score("a", 0), score("d", 0)], teams).best === null);
  check("someone who left does not pull the average down", teamAverages([score("a", 90), score("d", 60)], teams).A === 90);

  const split = shuffledTeams(["1", "2", "3", "4", "5"]);
  check("shuffling splits evenly", split.A.length === 3 && split.B.length === 2 && new Set([...split.A, ...split.B]).size === 5);
  check("moving keeps everyone on one team", JSON.stringify(withTeam(teams, "a", "B")) === '{"A":["b","c"],"B":["d","e","a"]}');
  const again = refreshedTeams(teams, ["a", "b", "c", "d", "new"]);
  check("the teams are kept for the next match", again.A.join() === "a,b,c" && again.B.join() === "d,new", again);

  const played = ["a", "b"].map((modeId) => ({ modeId, average: { A: 0, B: 0 }, winner: null, best: null }));
  check("no game twice", Array.from({ length: 60 }, () => pickNextMode(["a", "b", "c", "d"], played)).every((id) => id === "c" || id === "d"));
  check("never the same twice in a row, even when all are used up", Array.from({ length: 60 }, () => pickNextMode(["a", "b"], played)).every((id) => id === "a"));

  const state = (A: number, B: number, games: number) => ({ ...newMatch(teams), wins: { A, B }, games: Array.from({ length: games }, () => played[0]) });
  check("two games win the match", matchVerdict(state(2, 0, 2))?.winner === "A" && matchVerdict(state(1, 2, 3))?.winner === "B");
  check("one each goes on", matchVerdict(state(1, 1, 2)) === null && matchVerdict(state(1, 0, 4)) === null);
  check("level games cannot go on forever", matchVerdict(state(1, 0, 5))?.winner === "A" && matchVerdict(state(1, 1, 5))?.winner === null);
  check("a team that walked out has lost", matchVerdict({ ...state(0, 1, 1), teams: { A: ["a"], B: [] } })?.winner === "A");

  const performance = new Map([["a", 0.5], ["b", 1.4], ["d", 2]]);
  check("the MVP is the best of the winners", pickMvp("A", teams, performance) === "b" && pickMvp(null, teams, performance) === null && pickMvp("B", teams, new Map()) === null);
  const people = ["a", "b", "c", "d", "e"].map(player);
  const podium = matchPodium(people, teams, "A", "b", [game, game], performance, new Map());
  check("winners first, their MVP in front", podium.map((p) => `${p.playerId}${p.place}`).join() === "b1,a1,c1,d2,e2" && podium[0].mvp && podium[0].score === 70 && podium[3].titles.length === 2, podium);
  const solo = soloPodium(people, [score("a", 5), score("b", 9), score("c", 9), score("d", 1)], "Title", new Map());
  check("the same score is the same place", solo.map((p) => `${p.playerId}${p.place}`).join() === "b1,c1,a3,d4" && solo[1].titles[0] === "Title" && solo[2].titles.length === 0, solo);
}

function modeChecks(): void {
  console.log("games in a match");
  const teams: Teams = { A: ["a", "b"], B: ["c"] };
  const people = ["a", "b", "c"].map(player);
  const all = new Set(["a", "b", "c"]);
  const none = new Map<string, { x: number; y: number }>();
  const short = { teams, short: true };
  check("shorter games", noDuplicates.init(people, short, 0).questions.length === 5 && whereInJordan.init(people, short, 0).places.length === 5 && howMuch.init(people, short, 0).questions.length === 5 && bluff.init(people, short, 0).questions.length === 4);
  check("alone they stay long", noDuplicates.init(people, {}, 0).questions.length === 8 && whereInJordan.init(people, {}, 0).places.length === 8 && howMuch.init(people, {}, 0).questions.length === 8 && bluff.init(people, {}, 0).questions.length === 6);
  const nearby = howMuch.init(people, short, 0).questions.filter((q) => q.nearby).length;
  check("two of five questions are from here", nearby === 2, nearby);

  // b and c both fall for a's lie, c finds nothing.
  const fool = (options: typeof short | object) => {
    let s = bluff.init(people, options, 0);
    for (const [id, lie] of [["a", "purple cow"], ["b", "green cow"], ["c", "tall cow"]]) s = bluff.handleAction(s, id, lie, 1);
    s = bluff.tick(s, 2, all, none);
    const lie = s.options.findIndex((o) => o.authorIds.includes("a"));
    s = bluff.handleAction(s, "b", { option: lie }, 3);
    s = bluff.handleAction(s, "c", { option: lie }, 3);
    s = bluff.handleAction(s, "a", { option: s.options.findIndex((o) => o.truth) }, 3);
    s = bluff.tick(s, 4, all, none);
    return s;
  };
  const opening = fool(short);
  const early = bluff.handleAction(opening, "a", NEXT, 5);
  check("Bluff: no Next while the lies are opened", early === opening);
  const open = bluff.tick(opening, opening.deadline, all, none);
  const alone = bluff.tick(fool({}), 1e6, all, none);
  check("Bluff: fooling a teammate earns nothing", open.scores.get("a") === 150 && alone.scores.get("a") === 200, [open.scores.get("a"), alone.scores.get("a")]);
  check("Bluff: about 5 seconds to read", open.deadline - opening.deadline === 5_000, open.deadline - opening.deadline);

  const nextAll = <S,>(mode: { handleAction(s: S, id: string, a: unknown, now: number): S; tick(s: S, now: number, on: ReadonlySet<string>, at: typeof none): S }, s: S, now: number) => {
    const two = mode.handleAction(mode.handleAction(s, "a", NEXT, now), "b", NEXT, now);
    return { two: mode.tick(two, now, all, none) === two, offline: mode.tick(two, now, new Set(["a", "b"]), none) !== two, three: mode.tick(mode.handleAction(two, "c", NEXT, now), now, all, none), twice: mode.handleAction(two, "a", NEXT, now) === two, stranger: mode.handleAction(two, "x", NEXT, now) === two };
  };
  const ok = (r: { two: boolean; offline: boolean; twice: boolean; stranger: boolean }): boolean => r.two && r.offline && r.twice && r.stranger;
  const b = nextAll(bluff, open, opening.deadline + 1);
  check("Bluff: Next moves on once everyone online has pressed it", ok(b) && b.three.stage === "write" && b.three.index === 1 && b.three.nextIds.size === 0, b);
  const seen = whereInJordan.tick(whereInJordan.init(people, {}, 0), 1e6, all, none);
  const w = nextAll(whereInJordan, seen, 1e6 + 1);
  check("Where in Jordan?: the same, or 5 seconds", ok(w) && w.three.stage === "guess" && w.three.nextIds.size === 0 && seen.deadline - 1e6 === 5_000);
  const told = howMuch.tick(howMuch.init(people, {}, 0), 1e6, all, none);
  const h = nextAll(howMuch, told, 1e6 + 1);
  check("How Much?: the same", ok(h) && h.three.stage === "guess" && h.three.nextIds.size === 0);

  // Only a ever stands on the right floor: with teams that is a's whole team against c.
  const run = (options: typeof short | object) => {
    let s = runForIt.init(people, options, 0);
    for (let i = 0; i < 200 && s.stage !== "results"; i++) {
      const right = zoneCenter(s.questions[s.index].correct);
      const wrong = zoneCenter((s.questions[s.index].correct + 1) % 4);
      s = runForIt.tick(s, s.deadline, all, new Map([["a", right], ["b", right], ["c", wrong]]));
    }
    return s;
  };
  check("Run For It!: over when a whole team is out", run(short).index === 2 && run({}).index === 14, [run(short).index, run({}).index]);
}

/** The browser side of the money: same payouts again and again, reloads, old profiles. */
async function walletChecks(): Promise<void> {
  console.log("wallet");
  const store = new Map<string, string>();
  const KEY = "hangout-trivia:profile";
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });
  const load = async (n: number) => (await import(`../src/lib/profile.ts?reload=${n}`)) as typeof import("../src/lib/profile");
  const old = { version: 3, playerId: "wallet-player-01", nickname: "W", xp: 0, level: 1, coins: 70, unlockedCosmetics: ["crown"], equippedCosmetics: { ...DEFAULT_EQUIPPED, hat: "crown" } };
  store.set(KEY, JSON.stringify(old));
  const one = await load(1);
  check("a profile from before this update keeps its coins and items", one.loadProfile().coins === 70 && one.loadProfile().unlockedCosmetics.includes("crown") && one.loadProfile().equippedCosmetics.hat === "crown");
  const me = "wallet-player-01";
  const none = { winners: [] as string[], mvp: null };
  const mine = { id: "p1", coins: { "wallet-player-01": 110, other: 5 }, winners: [me], mvp: me };
  one.claimPayouts([mine]);
  one.claimPayouts([mine]);
  check("the same payout counts once", one.loadProfile().coins === 180, one.loadProfile().coins);
  one.claimPayouts([mine, { id: "p2", coins: { other: 500 }, ...none, winners: ["other"] }, { id: "p3", coins: { "wallet-player-01": 20 }, ...none }]);
  check("only mine, and only new ones", one.loadProfile().coins === 200, one.loadProfile().coins);
  const two = await load(2);
  two.claimPayouts([mine]);
  check("also after a refresh", two.loadProfile().coins === 200, two.loadProfile().coins);
  check("and the coins can be spent", two.buyCosmetic("character", "sprout") && two.loadProfile().coins === 50 && !two.buyCosmetic("hat", "cap"));
  check("a win and an MVP count once, and only mine", two.loadProfile().feats.wins === 1 && two.loadProfile().feats.mvps === 1, two.loadProfile().feats);
  check("rewards cannot be bought", !two.buyCosmetic("hat", "dallah") && !two.buyCosmetic("hat", "mansaf") && two.equipCosmetic("hat", "dallah") === null);
  const win = (n: number) => ({ id: `w${n}`, coins: { [me]: 0 }, winners: [me], mvp: n <= 2 ? me : null });
  for (let n = 1; n <= 8; n++) two.claimPayouts([win(n)]);
  check("nine wins are not enough, three MVPs are", !two.loadProfile().unlockedCosmetics.includes("dallah") && two.loadProfile().unlockedCosmetics.includes("mansaf"));
  two.claimPayouts([win(9)]);
  const four = await load(4);
  check("the tenth win gives the dallah, also after a refresh", four.loadProfile().feats.wins === 10 && four.equipCosmetic("hat", "dallah")?.hat === "dallah");
  store.clear();
  const fresh = (await load(5)).loadProfile();
  check("nobody starts with a reward", fresh.feats.wins === 0 && !fresh.unlockedCosmetics.includes("dallah") && !fresh.unlockedCosmetics.includes("mansaf") && !fresh.unlockedCosmetics.includes("jamal"));
  store.clear();
  check("a new player starts with coins", (await load(3)).loadProfile().coins === STARTING_COINS);
}

const call = <T,>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> => new Promise(run);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

interface Phone {
  id: string;
  socket: Client;
  room: RoomState | null;
  view: GameView | null;
  spots: PlayerPosition[];
}

/** Read through a function: the sockets change these behind TypeScript's back. */
const viewOf = (p: Phone): GameView | null => p.view;

async function phone(id: string): Promise<Phone> {
  const socket: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
  const p: Phone = { id, socket, room: null, view: null, spots: [] };
  socket.on("room:state", (s) => (p.room = s));
  socket.on("mode:state", (v) => (p.view = v));
  socket.on("lobby:positions", (s) => (p.spots = s));
  await new Promise<void>((resolve) => socket.once("connect", resolve));
  return p;
}

async function until(what: string, test: () => boolean): Promise<void> {
  for (let i = 0; i < 1200; i++) {
    if (test()) return;
    await sleep(20);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function openRoom(prefix: string, count: number): Promise<{ phones: Phone[]; code: RoomCode }> {
  const phones = await Promise.all(Array.from({ length: count }, (_, i) => phone(`${prefix}-player-000${i}`)));
  const [lead, ...rest] = phones;
  const created = await call<{ code: RoomCode }>((cb) => lead.socket.emit("room:create", { playerId: lead.id, nickname: "P0" }, cb));
  if (!created.ok) throw new Error("create failed");
  const { code } = created.data;
  for (const [i, p] of rest.entries()) {
    await call((cb) => p.socket.emit("room:join", { code, playerId: p.id, nickname: `P${i + 1}` }, cb));
    p.socket.emit("player:ready", { ready: true });
  }
  await sleep(100);
  await call((cb) => lead.socket.emit("leader:openModeSelect", cb));
  return { phones, code };
}

async function teamMatch(): Promise<void> {
  const { phones, code } = await openRoom("match", 3);
  const [a, b, c] = phones;
  const lead = a.socket;
  const put = (id: string, team: TeamId) => call((cb) => lead.emit("leader:setTeam", { playerId: id, team }, cb));
  check("only the leader opens a Team Match", !(await call((cb) => b.socket.emit("leader:openTeams", cb))).ok && (await call((cb) => lead.emit("leader:openTeams", cb))).ok);
  check("everyone has a team from the start", (a.room?.match?.teams.A.length ?? 0) + (a.room?.match?.teams.B.length ?? 0) === 3);
  for (const p of phones) await put(p.id, "A");
  const empty = await call((cb) => lead.emit("leader:startMatch", cb));
  check("no match against an empty team", !empty.ok && empty.error === "TEAM_EMPTY");
  check("nobody else moves players", !(await call((cb) => b.socket.emit("leader:setTeam", { playerId: b.id, team: "B" }, cb))).ok);
  check("nonsense is refused", !(await put("nobody-here-000", "B")).ok && !(await put(c.id, "C" as TeamId)).ok);
  await put(c.id, "B");
  check("the match starts", (await call((cb) => lead.emit("leader:startMatch", cb))).ok);
  await until("the first break", () => b.room?.phase === "INTERMISSION" && b.room.match?.modeId === "how-much");
  await until("game 1", () => c.room?.phase === "MODE_ACTIVE");

  // Game 1, How Much?: c knows everything, a is far off, b says nothing.
  for (let round = 1; round <= 5; round++) {
    await until(`question ${round}`, () => c.view?.modeId === "how-much" && c.view.stage === "guess" && c.view.round === round);
    const answer = NUMBER_QUESTIONS.find((q) => c.view?.modeId === "how-much" && q.prompt === c.view.prompt)?.answer;
    await call((cb) => c.socket.emit("mode:answer", { text: String(answer) }, cb));
    await call((cb) => a.socket.emit("mode:answer", { text: "987654321" }, cb));
    await call((cb) => b.socket.emit("mode:answer", { text: "987654321" }, cb));
    await until("the reveal", () => c.view?.modeId === "how-much" && c.view.stage === "reveal");
    for (const p of phones) await call((cb) => p.socket.emit("mode:next", cb));
  }
  await until("the break", () => c.room?.phase === "INTERMISSION");
  const first = c.room?.match?.games[0];
  check("team B gets game 1", first?.winner === "B" && first.average.B > first.average.A && first.best?.title === "Human Calculator" && c.room?.match?.wins.B === 1, first);
  check("everyone is paid after each game", c.room?.payouts.length === 1 && c.room.payouts[0].coins[c.id] === 35 && c.room.payouts[0].coins[b.id] === 5, c.room?.payouts);
  check("a different game is next", c.room?.match?.modeId === "run-for-it");
  c.view = null;
  c.socket.disconnect();
  await sleep(60);
  c.socket.connect();
  await call((cb) => c.socket.emit("room:join", { code, playerId: c.id, nickname: "P2" }, cb));
  check("coming back in a break shows no old results", c.view === null && c.room?.match?.wins.B === 1);
  check("the leader can start early", (await call((cb) => lead.emit("leader:nextGame", cb))).ok && a.room?.phase === "MODE_ACTIVE");

  // Game 2, Run For It!: only c runs to the right floor.
  while (c.room?.phase === "MODE_ACTIVE") {
    const now = viewOf(c);
    if (now?.modeId === "run-for-it" && now.stage === "run") {
      const truth = CHOICE_QUESTIONS.find((q) => q.prompt === now.prompt)?.answers[0];
      const zone = now.answers.indexOf(truth ?? "");
      c.socket.emit("player:move", zoneCenter(zone));
      for (const p of [a, b]) p.socket.emit("player:move", zoneCenter((zone + 1) % 4));
    }
    await sleep(50);
  }
  const podium = c.room?.podium;
  check("two wins end the match", c.room?.phase === "PODIUM" && podium?.winner === "B" && podium.wins?.B === 2 && podium.wins.A === 0, podium);
  const star = podium?.players[0];
  check("c is first and MVP, with both titles", star?.playerId === c.id && star.mvp && star.titles.join() === "Human Calculator,Quickest Feet", star);
  const paid = (id: string): number => (c.room?.payouts ?? []).reduce((sum, p) => sum + (p.coins[id] ?? 0), 0);
  const shown = (id: string): number => totalCoins(podium?.players.find((p) => p.playerId === id)?.coins ?? { finished: 0, performance: 0, wins: 0, bonus: 0 });
  check("the podium shows exactly what was paid", phones.every((p) => paid(p.id) === shown(p.id)) && star?.coins.bonus === 25 && star.coins.wins === 20, phones.map((p) => [paid(p.id), shown(p.id)]));
  const counted = (c.room?.payouts ?? []).filter((p) => p.winners.length > 0);
  check("the whole match is one win, for the winning team, with one MVP", counted.length === 1 && counted[0].winners.includes(c.id) && !counted[0].winners.includes(a.id) && counted[0].mvp === c.id, c.room?.payouts);
  const before = JSON.stringify(c.room?.payouts);
  check("back to the lounge", (await call((cb) => lead.emit("leader:backToLobby", cb))).ok);
  await sleep(150);
  check("a phone that slept through it still gets its coins", JSON.stringify(c.room?.payouts) === before && c.room?.match === null && c.room.podium === null);
  check("nobody lands in the furniture", (c.room?.players ?? []).every((p) => p.y > 2.5), c.room?.players);
  for (const p of phones) p.socket.disconnect();
}

async function levelAndQuit(): Promise<void> {
  const { phones } = await openRoom("level", 2);
  const [a, b] = phones;
  await call((cb) => a.socket.emit("leader:openTeams", cb));
  await call((cb) => a.socket.emit("leader:startMatch", cb));
  await call((cb) => a.socket.emit("leader:nextGame", cb));
  await until("a game nobody plays", () => b.room?.phase === "INTERMISSION" && b.room.match?.games.length === 1);
  check("a level game goes to nobody, and another one comes", b.room?.match?.games[0].winner === null && b.room.match.wins.A === 0 && b.room.match.modeId === "run-for-it");
  await call((cb) => a.socket.emit("leader:nextGame", cb));
  const before = b.room?.payouts.length;
  await call((cb) => a.socket.emit("leader:backToLobby", cb));
  await sleep(100);
  check("ending early pays nothing", b.room?.phase === "LOBBY" && b.room.payouts.length === before && before === 1);

  // The other team walks out during a break.
  b.socket.emit("player:ready", { ready: true });
  await sleep(50);
  await call((cb) => a.socket.emit("leader:openModeSelect", cb));
  await call((cb) => a.socket.emit("leader:openTeams", cb));
  await call((cb) => a.socket.emit("leader:startMatch", cb));
  b.socket.emit("room:leave");
  await until("a win by default", () => a.room?.phase === "PODIUM");
  check("a team that leaves loses, without a bonus", a.room?.podium?.players.length === 1 && a.room.podium.winner !== null && a.room.payouts.length === before);
  for (const p of phones) p.socket.disconnect();
}

async function singleGame(): Promise<void> {
  const { phones, code } = await openRoom("single", 2);
  const [a, b] = phones;
  await call((cb) => a.socket.emit("leader:selectMode", { modeId: "bluff" }, cb));
  await call((cb) => a.socket.emit("leader:startMode", cb));
  while (a.room?.phase === "MODE_ACTIVE" || a.room?.phase === "MODE_SELECT") {
    const now = viewOf(a);
    if (now?.modeId === "bluff") {
      const truth = BLUFFS.find((q) => q.prompt === now.prompt)?.truth.split("|")[0].toUpperCase();
      if (now.stage === "write" && now.myLie === null) for (const p of phones) p.socket.emit("mode:answer", { text: p === a ? "purple elephant" : "tiny trombone" }, () => undefined);
      const right = now.options.findIndex((o) => truth?.includes(o.text));
      if (now.stage === "vote" && now.myVote === null) {
        a.socket.emit("mode:vote", { option: right }, () => undefined);
        const lie = now.options.findIndex((o) => o.mine);
        b.socket.emit("mode:vote", { option: lie }, () => undefined);
      }
      if (now.truth !== null) for (const p of phones) p.socket.emit("mode:next", () => undefined);
    }
    await sleep(40);
  }
  const podium = a.room?.podium;
  check("a single game has a podium too", podium?.modeId === "bluff" && podium.winner === null && podium.players.map((p) => p.place).join() === "1,2" && podium.players[0].titles[0] === "Master of Lies", podium);
  const id = a.room?.payouts[0]?.id;
  b.socket.disconnect();
  await sleep(60);
  b.room = null;
  b.socket.connect();
  await call((cb) => b.socket.emit("room:join", { code, playerId: b.id, nickname: "P1" }, cb));
  check("after a refresh it is the same payout, not a second one", b.room !== null && (b.room as RoomState).payouts.map((p) => p.id).join() === id);
  for (const p of phones) p.socket.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: {
    ...process.env, PORT: String(PORT), HISTORY_FILE: "", TM_MODES: "how-much,run-for-it,bluff", TM_INTERMISSION_MS: "900",
    HM_GUESS_MS: "900", HM_REVEAL_MS: "300", RF_READY_MS: "300", RF_RUN_MS: "1500", RF_LOCK_MS: "400", RF_DROP_MS: "500", BL_ROUNDS: "2", BL_REVEAL_MS: "3000",
  },
  stdio: "inherit",
});

Promise.resolve()
  .then(coinChecks)
  .then(teamChecks)
  .then(modeChecks)
  .then(walletChecks)
  .then(() => console.log("three rooms at once"))
  .then(() => Promise.all([teamMatch(), levelAndQuit(), singleGame()]))
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    server.kill();
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
