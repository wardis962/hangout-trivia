// Checks the rules of Team Match on one screen and plays a whole board on its own fast server. Run: npm run smoke:board
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { BOARD_GAMES, TILE_VALUES, type BoardAction, type BoardGameId, type BoardSetup, type BoardView, type RoundView } from "../src/shared/board";
import { otherTeam } from "../src/shared/teamMatch";
import type { Ack, ClientToServerEvents, ServerToClientEvents } from "../src/shared/types";
import { act, newBoard, resultOf, tick, viewOf, type Board } from "../src/server/board/game";
import { EASY_LISTS, HARD_LISTS, choicesFor, hasQuestions, listsFor, numbersFor, placesFor, raresFor } from "../src/server/board/draw";
import { NUMBER_QUESTIONS } from "../src/server/data/howMuchQuestions";
import { PROMPTS } from "../src/server/data/listPrompts";
import { PLACES } from "../src/server/data/places";
import type { RarePrompt } from "../src/server/data/rare/types";
import { CHOICE_QUESTIONS } from "../src/server/data/runForItQuestions";
import { indexOf } from "../src/server/modes/throughTheRoof";

const PORT = 3990;
const SETUP: BoardSetup = { playerId: "board-guest-00001", teams: { A: { name: "Reds", character: "ember" }, B: { name: "Blues", character: "puff" } }, length: "full" };
const NEW = new Map<string, number>();
/** Later than any deadline, one step at a time. */
const LATE = 200_000;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

const go = (b: Board, action: BoardAction | Record<string, unknown>, now = 0): Board => act(b, action, NEW, now);
const tileOf = (b: Board, game: BoardGameId, value = 200): number => b.tiles.findIndex((t) => t.game === game && t.value === value);
/** A fresh board where team A has just seen the question of this game. */
function open(game: BoardGameId, helper: "double" | "pit" | null = null, value = 200): Board {
  const b = newBoard("x", SETUP, "A");
  return go(go(b, { kind: "pick", tile: tileOf(b, game, value), helper }), { kind: "next" });
}
/** The round behind the scenes, with everything the screen never gets. */
function secret<G extends BoardGameId>(b: Board, game: G): Extract<NonNullable<Board["round"]>, { game: G }> {
  if (b.round?.game !== game) throw new Error(`expected ${game}, got ${b.round?.game}`);
  return b.round as Extract<NonNullable<Board["round"]>, { game: G }>;
}
const seen = (b: Board, now = 0): RoundView => {
  const { round } = viewOf(b, now);
  if (!round) throw new Error("no round");
  return round;
};

function questionChecks(): void {
  console.log("questions");
  for (const value of TILE_VALUES) {
    check(`every game has enough for a ${value}`, Math.min(choicesFor(value).length, placesFor(value).length, numbersFor(value).length, listsFor(value).length) >= 6, [
      choicesFor(value).length, placesFor(value).length, numbersFor(value).length, listsFor(value).length, raresFor(value).length,
    ]);
  }
  const all = <T>(pick: (v: (typeof TILE_VALUES)[number]) => readonly T[]): number => new Set(TILE_VALUES.flatMap((v) => [...pick(v)])).size;
  check("no question is left out", all(choicesFor) === CHOICE_QUESTIONS.length && all(placesFor) === PLACES.length && all(numbersFor) === NUMBER_QUESTIONS.length && all(listsFor) === PROMPTS.length);
  check("every easy and hard list exists", listsFor(200).length === EASY_LISTS.size && listsFor(600).length === HARD_LISTS.size);
}

function boardChecks(): void {
  console.log("board");
  const full = newBoard("x", SETUP);
  const games = BOARD_GAMES.filter(hasQuestions).length;
  check("full board: every game for 200, 400 and 600", full.tiles.length === games * 3 && full.columns.length === games);
  const shorts = Array.from({ length: 60 }, () => newBoard("x", { ...SETUP, length: "short" }));
  check("short board: 3 different games", shorts.every((b) => b.tiles.length === 9 && new Set(b.columns).size === 3));
  check("not always the same ones, and either team can start", new Set(shorts.map((b) => b.columns.join())).size > 3 && new Set(shorts.map((b) => b.turn)).size === 2);

  const at = { value: 400, picker: "A", helper: null } as const;
  const points = (...args: Parameters<typeof resultOf>): string => { const p = resultOf(...args).points; return `${p.A}/${p.B}`; };
  check("a win is the value, a tie is half each", points("A", at) === "400/0" && points("B", at) === "0/400" && points("tie", at) === "200/200" && points(null, at) === "0/0");
  check("Double only works for the team that used it", points("A", { ...at, helper: "double" }) === "800/0" && points("B", { ...at, helper: "double" }) === "0/400" && points("tie", { ...at, helper: "double" }) === "400/200");
  check("The Pit only takes when its team wins", points("A", { ...at, helper: "pit" }) === "400/-400" && points("B", { ...at, helper: "pit" }) === "0/400" && points("tie", { ...at, helper: "pit" }) === "200/200");

  const b = newBoard("x", SETUP, "A");
  const picked = go(b, { kind: "pick", tile: 0, helper: "double" });
  check("a helper is gone once it is used", picked.stage === "round" && !picked.helpers.A.includes("double") && picked.helpers.B.length === 2);
  check("no second tile at the same time", go(picked, { kind: "pick", tile: 1, helper: null }) === picked);
  const skipped = go(picked, { kind: "skip" });
  check("skip: no points, the helper comes back, the others pick", skipped.stage === "board" && skipped.scores.A === 0 && skipped.helpers.A.length === 2 && skipped.turn === "B" && skipped.tiles[0].result !== null);
  check("a played tile stays closed", go(skipped, { kind: "pick", tile: 0, helper: null }) === skipped);
  const back = go(skipped, { kind: "undo" });
  check("undo opens it again, once", back.tiles[0].result === null && back.turn === "A" && go(back, { kind: "undo" }) === back);
  check("nonsense changes nothing", [{ kind: "pick", tile: 99 }, { kind: "pick", tile: "0" }, { kind: "pick", tile: 0.5 }, { kind: "boo" }, {}, { kind: "next" }, { kind: "say", text: "x" }, { kind: "rematch" }].every((a) => go(b, a) === b));
}

function gameChecks(): void {
  console.log("run for it");
  let b = open("run-for-it", "pit");
  let run = secret(b, "run-for-it");
  const { correct } = run;
  const wrong = (correct + 1) % 4;
  const view = seen(b);
  check("the right floor is not sent", view.game === "run-for-it" && view.correct === null && !JSON.stringify(view).includes('"correct":' + correct));
  let win = tick(go(b, { kind: "choose", choice: correct }), 5_000);
  check("right: the points are theirs", win.round?.result?.winner === "A");
  win = go(win, { kind: "next" });
  check("and they are on the board after the reveal, with The Pit", win.scores.A === 200 && win.scores.B === -200 && win.turn === "B");
  b = tick(go(b, { kind: "choose", choice: wrong }), 5_000);
  run = secret(b, "run-for-it");
  check("wrong: the floor drops and the others get ready", run.stage === "drop" && run.team === "B" && run.fallen.length === 1);
  b = tick(b, 10_000);
  check("they cannot jump where it fell", secret(b, "run-for-it").stage === "steal" && go(b, { kind: "choose", choice: wrong }, 10_000) === b);
  const stolen = tick(go(b, { kind: "choose", choice: correct }, 10_000), 20_000);
  check("a steal wins the tile", stolen.round?.result?.winner === "B" && stolen.round.result.points.B === 200);
  const both = tick(go(b, { kind: "choose", choice: (correct + 2) % 4 }, 10_000), 20_000);
  check("both wrong: nobody", both.round?.stage === "reveal" && both.round.result?.winner === null);
  b = tick(open("run-for-it"), LATE);
  check("too slow: nothing falls, but the others may steal", secret(b, "run-for-it").stage === "drop" && secret(b, "run-for-it").fallen.length === 0);

  console.log("where in jordan");
  b = open("where-in-jordan");
  const { place } = secret(b, "where-in-jordan");
  b = go(b, { kind: "pin", lat: place.lat, lon: place.lon, lock: true });
  let map = JSON.stringify(seen(b));
  check("the first pin and the place stay hidden", seen(b).stage === "handover" && !map.includes(String(place.lat)) && !map.includes(place.name) && !map.includes(place.source));
  b = go(b, { kind: "next" });
  map = JSON.stringify(seen(b));
  check("also while the second team looks for it", seen(b).team === "B" && !map.includes(String(place.lat)));
  check("no pin outside the map", go(b, { kind: "pin", lat: 0, lon: 0, lock: true }) === b && go(b, { kind: "pin", lat: "x", lon: 1, lock: true } as Record<string, unknown>) === b);
  const near = go(b, { kind: "pin", lat: place.lat + 0.02, lon: place.lon, lock: true });
  check("the closer one wins", near.round?.result?.winner === "A");
  check("only one team answered: it wins", tick(b, LATE).round?.result?.winner === "A");
  check("nobody answered: nobody wins", tick(tick(tick(open("where-in-jordan"), LATE), 2 * LATE), 3 * LATE).round?.result?.winner === null);

  console.log("how much");
  b = open("how-much");
  const { question } = secret(b, "how-much");
  check("a word is not a number", go(b, { kind: "say", text: "many" }) === b);
  b = go(b, { kind: "say", text: "987654321" });
  check("the first number and the answer stay hidden", !JSON.stringify(seen(b)).includes("987654321") && !JSON.stringify(seen(b)).includes(question.fact));
  b = go(go(b, { kind: "next" }), { kind: "say", text: String(question.answer) });
  const number = seen(b);
  check("the closer one wins, and now it is all out", b.round?.result?.winner === "B" && number.game === "how-much" && number.answer?.value === question.answer && number.guesses.length === 2);
  b = open("how-much");
  b = go(go(go(b, { kind: "say", text: "7" }), { kind: "next" }), { kind: "say", text: "7" });
  check("the same number is a tie", b.round?.result?.winner === "tie" && b.round.result.points.A === 100);

  console.log("through the roof");
  // With a question of its own, so the lists can change as they like.
  const prompt: RarePrompt = {
    prompt: "Name a chocolate bar",
    level: 1,
    tiers: { common: "Snickers, Twix", good: "Bounty", rare: "Daim, Lion", ultra: "Zagnut" },
    golden: "Curly Wurly",
    goldenFact: "It is a ladder.",
  };
  const base = newBoard("x", SETUP, "A");
  b = {
    ...base,
    stage: "round",
    tile: 0,
    round: { game: "through-the-roof", value: 400, picker: "A", helper: null, team: "A", deadline: 30_000, result: null, stage: "answer", prompt, said: {}, maybe: [], rejected: null },
  };
  const roof = b;
  const no = go(b, { kind: "say", text: "zzqx wrrgh" });
  const said = seen(no);
  check("not on the list: try again", said.game === "through-the-roof" && said.team === "A" && said.rejected?.reason === "unknown" && said.rejected.count === 1);
  b = go(no, { kind: "say", text: "snikers" });
  const next = seen(b);
  check("said openly, but not how rare it is", next.game === "through-the-roof" && next.said.A === "Snickers" && next.tiers === null && next.goldenFact === null && next.team === "B", next);
  const same = seen(go(b, { kind: "say", text: "snickers" }));
  check("the second team cannot repeat it", same.game === "through-the-roof" && same.rejected?.reason === "taken");
  const end = seen(go(b, { kind: "say", text: "lion" }));
  check("the rarer one wins", end.result?.winner === "B" && end.result.points.B === 400 && end.game === "through-the-roof" && end.tiers?.A === "common" && end.tiers.B === "rare" && end.goldenFact === null && !JSON.stringify(end).includes("Curly Wurly"), end);
  check("equally rare is a tie", seen(go(b, { kind: "say", text: "twix" })).result?.winner === "tie");
  const asked = go(roof, { kind: "say", text: "curly" });
  const maybe = seen(asked);
  check("did you mean", maybe.game === "through-the-roof" && maybe.team === "A" && maybe.maybe[0] === "Curly Wurly" && secret(go(asked, { kind: "mean", option: 0 }), "through-the-roof").said.A?.tier === "golden");
  const [snickers, , , , , zagnut] = indexOf(prompt).answers;
  const doubt: Board = { ...roof, round: { ...secret(roof, "through-the-roof"), maybe: [zagnut, snickers] } };
  check("nobody chose in time: the common one counts", secret(tick(doubt, LATE), "through-the-roof").said.A?.name === "Snickers");

  console.log("hot potato");
  b = open("hot-potato");
  const { list, deadline, heatAt } = secret(b, "hot-potato");
  const names = list.answers.map((a) => a.split("|")[0]);
  const fuse = JSON.stringify(seen(b));
  check("the fuse is never sent", seen(b).msLeft === 0 && !fuse.includes(String(deadline)) && !fuse.includes(String(heatAt[0])));
  b = go(b, { kind: "say", text: names[0] });
  check("an answer passes it on", secret(b, "hot-potato").team === "B");
  const used = seen(go(b, { kind: "say", text: names[0] }));
  check("not the same one again", used.game === "hot-potato" && used.rejected?.reason === "used" && used.team === "B");
  check("nothing counts after the boom", go(b, { kind: "say", text: names[1] }, deadline) === b);
  const boom = tick(b, deadline);
  check("whoever holds it loses the tile", secret(boom, "hot-potato").lost === "B" && boom.round?.result?.winner === "A");
  let all = open("hot-potato", null, 600);
  for (const entry of secret(all, "hot-potato").list.answers) all = go(all, { kind: "say", text: entry.split("|")[0] });
  check("a finished list is a tie", all.round?.result?.winner === "tie" && secret(all, "hot-potato").lost === null);

  console.log("pause");
  b = open("hot-potato");
  const boomAt = secret(b, "hot-potato").deadline;
  const paused = go(b, { kind: "pause", on: true }, 1_000);
  check("nothing happens during a pause", tick(paused, LATE) === paused && go(paused, { kind: "say", text: names[2] }) === paused);
  check("and everything waits that much longer", secret(go(paused, { kind: "pause", on: false }, 11_000), "hot-potato").deadline === boomAt + 10_000);
}

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
const connect = async (): Promise<Client> => {
  const s: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
  await new Promise<void>((resolve, reject) => {
    s.once("connect", resolve);
    setTimeout(() => reject(new Error("no connection")), 15_000);
  });
  return s;
};

async function match(): Promise<void> {
  console.log("a whole board over the network");
  let screen = await connect();
  let view: BoardView | null = null;
  /** What every tile asked. Noted as it arrives: a busy computer may miss a short round when it only looks now and then. */
  const asked = new Map<number, string>();
  const listen = (s: Client): void =>
    void s.on("board:state", (v) => {
      view = v;
      if (v.tile !== null && v.round && "prompt" in v.round && v.round.prompt) asked.set(v.tile, v.round.prompt);
    });
  listen(screen);
  const start = (s: Client, setup: unknown): Promise<Ack<BoardView>> => new Promise((r) => s.emit("board:start", setup as BoardSetup, r));
  const openIt = (s: Client, boardId: string): Promise<Ack<BoardView>> => new Promise((r) => s.emit("board:open", { boardId }, r));
  const send = (action: BoardAction): Promise<Ack<null>> => new Promise((r) => screen.emit("board:act", action, r));
  const now = (): BoardView => {
    if (!view) throw new Error("no view");
    return view;
  };
  const until = async (what: string, test: (v: BoardView) => boolean): Promise<BoardView> => {
    for (let i = 0; i < 600; i++) {
      if (view && test(view)) return view;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`waited too long for: ${what}. Stuck at ${JSON.stringify(view?.round)?.slice(0, 400)}`);
  };

  const bad = [{}, null, { ...SETUP, length: "long" }, { ...SETUP, playerId: 1 }, { ...SETUP, teams: { A: SETUP.teams.A } }, { ...SETUP, teams: { ...SETUP.teams, B: { name: " ", character: "puff" } } }, { ...SETUP, teams: { ...SETUP.teams, B: { name: "x", character: "dragon" } } }];
  const answers = await Promise.all(bad.map((setup) => start(screen, setup)));
  check("strange setups are refused", answers.every((a) => !a.ok));
  check("no board, no moves", !(await send({ kind: "next" })).ok);
  const started = await start(screen, SETUP);
  if (!started.ok) throw new Error(started.error);
  view = started.data;
  const { id } = now();

  // A refresh in the middle of a round.
  await send({ kind: "pick", tile: 0, helper: "double" });
  await send({ kind: "next" });
  const before = await until("the first question", (v) => v.round?.stage === "answer");
  screen.disconnect();
  await new Promise((r) => setTimeout(r, 400));
  screen = await connect();
  listen(screen);
  const again = await openIt(screen, id);
  check("a refresh finds the same question, with the clock stopped", again.ok && again.data.paused && JSON.stringify(again.data.round?.game === "run-for-it" && again.data.round.choices) === JSON.stringify(before.round?.game === "run-for-it" && before.round.choices));
  check("a made up board does not exist", !(await openIt(await connect(), "nope")).ok);
  await openIt(screen, id);
  await send({ kind: "pause", on: false });

  // Then everything runs out by itself, or is answered badly. Nothing may get stuck.
  const total = now().tiles.length;
  let sum = 0;
  let late = 0;
  while (now().stage !== "over") {
    const v = now();
    if (v.stage === "board") {
      const left = v.tiles.findIndex((t) => t.result === null);
      const done = v.tiles.filter((t) => t.result !== null).length;
      await send({ kind: "pick", tile: left, helper: v.helpers[v.turn][0] ?? null });
      await until("the title card", (x) => x.stage === "round");
      check(`tile ${done + 1} of ${total}: ${now().round?.game} for ${now().round?.value}`, JSON.stringify(now().round).length < 3_000);
      continue;
    }
    const round = v.round;
    if (!round) continue;
    const key = JSON.stringify([round.stage, round.team, round.game === "hot-potato" && round.turn, v.tile]);
    if (round.stage === "ready" || round.stage === "handover") await send({ kind: "next" });
    else if (round.stage === "guess" && round.game === "how-much") await send({ kind: "say", text: "100" });
    else if (round.stage === "guess") await send({ kind: "pin", lat: 31.95, lon: 35.93, lock: true });
    else if (round.stage === "reveal") {
      sum += (round.result?.points.A ?? 0) + (round.result?.points.B ?? 0);
      await send({ kind: "next" });
    } else late++;
    await until("the next step", (x) => x.stage !== "round" || JSON.stringify([x.round?.stage, x.round?.team, x.round?.game === "hot-potato" && x.round.turn, x.tile]) !== key);
  }
  const end = now();
  check("every tile is played", end.tiles.every((t) => t.result !== null) && late > 0);
  check("the scores add up", end.scores.A + end.scores.B === sum, [end.scores, sum]);
  check("the winner has the most", end.winner === (end.scores.A === end.scores.B ? "tie" : end.scores.A > end.scores.B ? "A" : "B"));
  check("no question came twice", asked.size === total - 3 && new Set(asked.values()).size === asked.size, [...asked]);
  const loser = end.winner === "A" || end.winner === "B" ? otherTeam(end.winner) : null;
  await send({ kind: "rematch" });
  const fresh = await until("a new board", (v) => v.stage === "board");
  check("rematch: a clean board, and the losers start", fresh.scores.A === 0 && fresh.tiles.every((t) => t.result === null) && (loser === null || fresh.turn === loser));
  screen.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", BD_SPEED: "25" },
  stdio: "inherit",
});

Promise.resolve()
  .then(questionChecks)
  .then(boardChecks)
  .then(gameChecks)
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
