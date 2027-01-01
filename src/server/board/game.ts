// The rules of Team Match on one screen: a board of tiles, and one round of a game behind each of them.
// Pure: nothing here knows about sockets. `act` and `tick` return the same object when nothing changed.
import { randomInt } from "node:crypto";
import { RUN_FOR_IT, ZONE_COUNT } from "../../shared/arena";
import {
  BOARD_GAMES,
  HELPERS,
  HOT_POTATO,
  SHORT_COLUMNS,
  TILE_VALUES,
  type BoardAction,
  type BoardGameId,
  type BoardSetup,
  type BoardTeam,
  type BoardTile,
  type BoardView,
  type ByTeam,
  type Helper,
  type RoundView,
  type TileResult,
  type TileValue,
} from "../../shared/board";
import { HOW_MUCH, distance, parseGuess } from "../../shared/howMuch";
import type { Lang } from "../../shared/lang";
import { otherTeam, type TeamId } from "../../shared/teamMatch";
import { READ_MS, THROUGH_THE_ROOF, TIER_ORDER, flightOf } from "../../shared/throughTheRoof";
import { ANSWER_MAX_LENGTH } from "../../shared/types";
import { WHERE_IN_JORDAN, isOnMap, kmBetween, type Pin } from "../../shared/whereInJordan";
import type { NumberQuestion } from "../data/howMuchQuestions";
import type { ListPrompt } from "../data/listPrompts";
import type { Place } from "../data/places";
import type { RarePrompt } from "../data/rare/types";
import { noteMissed } from "../missedAnswers";
import { matchAnswer } from "../modes/answerMatching";
import { safest, type RareAnswer } from "../modes/answerIndex";
import { potatoKey } from "../modes/hotPotato";
import { questionKey } from "../modes/howMuch";
import { choiceKey } from "../modes/runForIt";
import { indexOf, rareKey } from "../modes/throughTheRoof";
import { placeKey } from "../modes/whereInJordan";
import type { Seen } from "../questionHistory";
import { shuffled } from "../shuffle";
import { choicesFor, draw, hasQuestions, listsFor, numbersFor, placesFor, raresFor } from "./draw";

/** Tests play everything faster with this. */
const SPEED = Number(process.env.BD_SPEED ?? 1);
const ms = (seconds: number): number => Math.round((seconds * 1000) / SPEED);

const READY = ms(2.6);
const HANDOVER = ms(5);
const LOCK = ms(1.3);
const DROP = ms(2.6);
/** What was typed or tapped just before the end still counts after the trip over the network. */
const GRACE_MS = 400;
/** By value: the big ones leave less time to think. */
const TIME: Record<"run" | "steal" | "map" | "number" | "roof", Record<TileValue, number>> = {
  run: { 200: ms(30), 400: ms(30), 600: ms(20) },
  steal: { 200: ms(15), 400: ms(15), 600: ms(10) },
  map: { 200: ms(40), 400: ms(40), 600: ms(35) },
  number: { 200: ms(35), 400: ms(30), 600: ms(25) },
  roof: { 200: ms(30), 400: ms(30), 600: ms(25) },
};
/** The potato gets shorter fuses. How short is only known here. */
const FUSE: Record<TileValue, readonly [number, number]> = { 200: [ms(22), ms(48)], 400: [ms(18), ms(40)], 600: [ms(15), ms(32)] };
/** The launch takes as long as the highest flight, see endRoof. */
const REVEAL: Record<Exclude<BoardGameId, typeof THROUGH_THE_ROOF>, number> = {
  [RUN_FOR_IT]: ms(5),
  [WHERE_IN_JORDAN]: ms(8),
  [HOW_MUCH]: ms(6.5),
  [HOT_POTATO]: ms(5),
};

interface Base {
  value: TileValue;
  picker: TeamId;
  helper: Helper | null;
  team: TeamId;
  /** When the stage ends. While the potato is out that is the boom, which the screen may never know. */
  deadline: number;
  result: TileResult | null;
}
interface RunRound extends Base {
  game: typeof RUN_FOR_IT;
  stage: "ready" | "answer" | "lock" | "drop" | "steal" | "reveal";
  /** For the history. */
  key: string;
  prompt: string;
  choices: readonly string[];
  correct: number;
  chosen: number | null;
  fallen: readonly { choice: number; team: TeamId }[];
}
interface MapRound extends Base {
  game: typeof WHERE_IN_JORDAN;
  stage: "ready" | "guess" | "handover" | "reveal";
  place: Place;
  pins: Partial<ByTeam<Pin>>;
  done: readonly TeamId[];
}
interface NumberRound extends Base {
  game: typeof HOW_MUCH;
  stage: "ready" | "guess" | "handover" | "reveal";
  question: NumberQuestion;
  typed: Partial<ByTeam<number>>;
  done: readonly TeamId[];
}
interface RoofRound extends Base {
  game: typeof THROUGH_THE_ROOF;
  stage: "ready" | "answer" | "reveal";
  prompt: RarePrompt;
  said: Partial<ByTeam<RareAnswer>>;
  maybe: readonly RareAnswer[];
  rejected: { text: string; reason: "unknown" | "taken"; count: number } | null;
}
interface PotatoRound extends Base {
  game: typeof HOT_POTATO;
  stage: "ready" | "hold" | "reveal";
  list: ListPrompt;
  turn: number;
  heat: 1 | 2 | 3;
  heatAt: readonly [number, number];
  used: readonly string[];
  rejected: { text: string; reason: "unknown" | "used"; count: number } | null;
  lost: TeamId | null;
}
type Round = RunRound | MapRound | NumberRound | RoofRound | PotatoRound;

export interface Board {
  id: string;
  setup: BoardSetup;
  stage: "board" | "round" | "over";
  scores: ByTeam<number>;
  turn: TeamId;
  columns: readonly BoardGameId[];
  tiles: readonly BoardTile[];
  helpers: ByTeam<readonly Helper[]>;
  tile: number | null;
  round: Round | null;
  pausedAt: number | null;
  /** The board as it was before the last tile, to take it back. */
  before: Board | null;
}

const NOTHING: ByTeam<number> = { A: 0, B: 0 };

export function newBoard(id: string, setup: BoardSetup, first?: TeamId): Board {
  const games = BOARD_GAMES.filter(hasQuestions);
  const picked = setup.length === "full" ? games : shuffled(games).slice(0, SHORT_COLUMNS);
  // Always in the same order, so people find their way back.
  const columns = games.filter((g) => picked.includes(g));
  return {
    id,
    setup,
    stage: "board",
    scores: NOTHING,
    turn: first ?? (randomInt(2) === 0 ? "A" : "B"),
    columns,
    tiles: columns.flatMap((game) => TILE_VALUES.map((value) => ({ game, value, result: null }))),
    helpers: { A: HELPERS, B: HELPERS },
    tile: null,
    round: null,
    pausedAt: null,
    before: null,
  };
}

/** The question on screen, for the history. Null while there is none, or while only its title card is shown. */
export function currentQuestion({ round }: Board): string | null {
  if (!round || round.stage === "ready") return null;
  switch (round.game) {
    case RUN_FOR_IT:
      return round.key;
    case WHERE_IN_JORDAN:
      return placeKey(round.place);
    case HOW_MUCH:
      return questionKey(round.question);
    case THROUGH_THE_ROOF:
      return rareKey(round.prompt);
    case HOT_POTATO:
      return potatoKey(round.list);
  }
}

/** Points for a tile. A tie is half for each. Helpers only ever work for the team that used them. */
export function resultOf(winner: TileResult["winner"], { value, picker, helper }: Pick<Base, "value" | "picker" | "helper">): TileResult {
  const share = winner === "tie" ? value / 2 : value;
  const points = { A: 0, B: 0 };
  for (const team of ["A", "B"] as const) {
    if (winner === team || winner === "tie") points[team] = share * (helper === "double" && team === picker ? 2 : 1);
  }
  if (helper === "pit" && winner === picker) points[otherTeam(picker)] = -value;
  return { winner, points };
}

function startRound(game: BoardGameId, value: TileValue, picker: TeamId, helper: Helper | null, history: Seen, now: number, lang?: Lang): Round {
  const base: Base = { value, picker, helper, team: picker, deadline: now + READY, result: null };
  switch (game) {
    case RUN_FOR_IT: {
      const question = draw(choicesFor(value), choiceKey, history, lang);
      const { prompt, answers } = question;
      const choices = shuffled(answers);
      return { ...base, game, stage: "ready", key: choiceKey(question), prompt, choices, correct: choices.indexOf(answers[0]), chosen: null, fallen: [] };
    }
    case WHERE_IN_JORDAN:
      return { ...base, game, stage: "ready", place: draw(placesFor(value), placeKey, history, lang), pins: {}, done: [] };
    case HOW_MUCH:
      return { ...base, game, stage: "ready", question: draw(numbersFor(value), questionKey, history, lang), typed: {}, done: [] };
    case THROUGH_THE_ROOF:
      return { ...base, game, stage: "ready", prompt: draw(raresFor(value), rareKey, history, lang), said: {}, maybe: [], rejected: null };
    case HOT_POTATO: {
      const list = draw(listsFor(value), potatoKey, history, lang);
      return { ...base, game, stage: "ready", list, turn: 1, heat: 1, heatAt: [0, 0], used: [], rejected: null, lost: null };
    }
  }
}

/** Ends a round: who wins, and long enough to enjoy it. */
function reveal<R extends Round>(round: R, winner: TileResult["winner"], now: number): R {
  const time = round.game === THROUGH_THE_ROOF ? ms(READ_MS / 1000 + flightOf([round.said.A?.tier ?? null, round.said.B?.tier ?? null]).endAt) : REVEAL[round.game];
  return { ...round, stage: "reveal", deadline: now + time, result: resultOf(winner, round) };
}

/** The lower number wins. Null for a team that did not answer. */
function closer(a: number | null, b: number | null): TileResult["winner"] {
  if (a === null || b === null) return a === b ? null : a === null ? "B" : "A";
  return a === b ? "tie" : a < b ? "A" : "B";
}

function endMap(round: MapRound, now: number): MapRound {
  const km = (team: TeamId): number | null => {
    const pin = round.pins[team];
    return pin ? kmBetween(pin, round.place) : null;
  };
  return reveal(round, closer(km("A"), km("B")), now);
}

function endNumber(round: NumberRound, now: number): NumberRound {
  const off = (team: TeamId): number | null => {
    const value = round.typed[team];
    return value === undefined ? null : distance(value, round.question.answer);
  };
  return reveal(round, closer(off("A"), off("B")), now);
}

function endRoof(round: RoofRound, now: number): RoofRound {
  const height = (team: TeamId): number | null => {
    const answer = round.said[team];
    return answer ? -TIER_ORDER.indexOf(answer.tier) : null;
  };
  return reveal(round, closer(height("A"), height("B")), now);
}

/** This team is done with a secret guess: the other one's turn, or the reveal. */
function passSeat<R extends MapRound | NumberRound>(round: R, now: number, end: (round: R, now: number) => R): R {
  const next = { ...round, done: [...round.done, round.team] };
  if (next.done.length > 1) return end(next, now);
  return { ...next, stage: "handover", team: otherTeam(round.team), deadline: now + HANDOVER };
}

function passRoof(round: RoofRound, now: number): RoofRound {
  const next: RoofRound = { ...round, maybe: [], rejected: null };
  if (round.team !== round.picker) return endRoof(next, now);
  return { ...next, team: otherTeam(round.team), deadline: now + TIME.roof[round.value] };
}

/** The floor opens, or it does not. */
function judge(round: RunRound, now: number): RunRound {
  const { chosen, correct, team, picker } = round;
  if (chosen === correct) return reveal(round, team, now);
  const fallen = chosen === null ? round.fallen : [...round.fallen, { choice: chosen, team }];
  if (team !== picker) return reveal({ ...round, fallen }, null, now);
  return { ...round, stage: "drop", fallen, team: otherTeam(team), deadline: now + DROP };
}

function lightFuse(round: PotatoRound, now: number): PotatoRound {
  const [min, max] = FUSE[round.value];
  const between = (a: number, b: number): number => Math.round(a) + randomInt(Math.max(1, Math.round(b - a)));
  // Drawn without looking at the fuse, or the heat would tell how long is left.
  const warm = between(min * 0.3, min * 0.9);
  const hot = between(warm + min * 0.2, max * 0.9);
  return { ...round, stage: "hold", deadline: now + between(min, max), heatAt: [now + warm, now + hot] };
}

function choose(round: RunRound, choice: unknown, now: number): RunRound {
  if ((round.stage !== "answer" && round.stage !== "steal") || now > round.deadline + GRACE_MS) return round;
  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice >= ZONE_COUNT) return round;
  if (round.fallen.some((f) => f.choice === choice)) return round;
  return { ...round, stage: "lock", chosen: choice, deadline: now + LOCK };
}

function pin(round: MapRound, action: { lat: unknown; lon: unknown; lock: unknown }, now: number): MapRound {
  const { lat, lon } = action;
  if (round.stage !== "guess" || now > round.deadline + GRACE_MS) return round;
  if (typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) return round;
  if (!isOnMap(round.place.map, { lat, lon })) return round;
  const next = { ...round, pins: { ...round.pins, [round.team]: { lat, lon } } };
  return action.lock === true ? passSeat(next, now, endMap) : next;
}

function say(round: Round, raw: unknown, now: number): Round {
  if (typeof raw !== "string") return round;
  const text = raw.trim().slice(0, ANSWER_MAX_LENGTH);
  if (!text) return round;
  if (round.game === HOW_MUCH) {
    const value = round.stage === "guess" && now <= round.deadline + GRACE_MS ? parseGuess(raw) : null;
    return value === null ? round : passSeat({ ...round, typed: { ...round.typed, [round.team]: value } }, now, endNumber);
  }
  if (round.game === THROUGH_THE_ROOF) {
    if (round.stage !== "answer" || now > round.deadline + GRACE_MS) return round;
    const taken = round.said[otherTeam(round.team)];
    const found = indexOf(round.prompt).find(text);
    const no = (reason: "unknown" | "taken"): RoofRound => ({ ...round, maybe: [], rejected: { text, reason, count: (round.rejected?.count ?? 0) + 1 } });
    if (found.kind === "none") {
      noteMissed(round.prompt.key ?? round.prompt.prompt, text);
      return no("unknown");
    }
    if (found.kind === "hit") return found.answer === taken ? no("taken") : passRoof({ ...round, said: { ...round.said, [round.team]: found.answer } }, now);
    const maybe = found.options.filter((o) => o !== taken);
    return maybe.length === 0 ? no("taken") : { ...round, maybe, rejected: null };
  }
  if (round.game === HOT_POTATO) {
    // The clock only looks a few times a second, so an answer has to check the fuse itself.
    if (round.stage !== "hold" || now >= round.deadline) return round;
    const answer = matchAnswer(text, round.list.answers, { forgiveLongWords: true });
    if (!answer || round.used.includes(answer)) {
      return { ...round, rejected: { text, reason: answer ? "used" : "unknown", count: (round.rejected?.count ?? 0) + 1 } };
    }
    const used = [...round.used, answer];
    if (used.length >= round.list.answers.length) return reveal({ ...round, used, rejected: null }, "tie", now);
    return { ...round, used, rejected: null, turn: round.turn + 1, team: otherTeam(round.team) };
  }
  return round;
}

/** What happens when a stage runs out. Also what "next" does to the ones nobody has to wait for. */
function advance(round: Round, now: number): Round {
  switch (round.game) {
    case RUN_FOR_IT:
      if (round.stage === "ready") return { ...round, stage: "answer", deadline: now + TIME.run[round.value] };
      if (round.stage === "drop") return { ...round, stage: "steal", chosen: null, deadline: now + TIME.steal[round.value] };
      // Out of time is wrong too, but then no floor falls.
      return judge(round, now);
    case WHERE_IN_JORDAN:
      return round.stage === "guess" ? passSeat(round, now, endMap) : { ...round, stage: "guess", deadline: now + TIME.map[round.value] };
    case HOW_MUCH:
      return round.stage === "guess" ? passSeat(round, now, endNumber) : { ...round, stage: "guess", deadline: now + TIME.number[round.value] };
    case THROUGH_THE_ROOF: {
      if (round.stage === "ready") return { ...round, stage: "answer", deadline: now + TIME.roof[round.value] };
      // Doubt never pays extra: of the names it could have been, the most common one counts.
      const likely = safest(round.maybe);
      const said = likely ? { ...round.said, [round.team]: likely } : round.said;
      return passRoof({ ...round, said }, now);
    }
    case HOT_POTATO:
      return round.stage === "ready" ? lightFuse(round, now) : reveal({ ...round, rejected: null, lost: round.team }, otherTeam(round.team), now);
  }
}

/** Puts the points on the board and gives the turn away. */
function closeTile(board: Board, result: TileResult): Board {
  const { round, tile } = board;
  if (!round || tile === null) return board;
  const tiles = board.tiles.map((t, i) => (i === tile ? { ...t, result } : t));
  const over = tiles.every((t) => t.result !== null);
  return {
    ...board,
    stage: over ? "over" : "board",
    tiles,
    scores: { A: board.scores.A + result.points.A, B: board.scores.B + result.points.B },
    turn: otherTeam(round.picker),
    round: null,
  };
}

export function winnerOf({ scores }: Pick<Board, "scores">): TeamId | "tie" {
  return scores.A === scores.B ? "tie" : scores.A > scores.B ? "A" : "B";
}

/** Everything that waits for a moment waits longer. */
function resume(board: Board, now: number): Board {
  if (board.pausedAt === null) return board;
  const late = now - board.pausedAt;
  const { round } = board;
  return {
    ...board,
    pausedAt: null,
    round:
      round &&
      (round.game === HOT_POTATO
        ? { ...round, deadline: round.deadline + late, heatAt: [round.heatAt[0] + late, round.heatAt[1] + late] }
        : { ...round, deadline: round.deadline + late }),
  };
}

export function setPaused(board: Board, on: boolean, now: number): Board {
  if (!on) return resume(board, now);
  return board.pausedAt === null && board.stage === "round" ? { ...board, pausedAt: now } : board;
}

const isFree = (round: Round): boolean => round.stage === "ready" || round.stage === "handover" || round.stage === "reveal";

/** @param action comes straight from the network, so nothing about it is certain. */
export function act(board: Board, action: Partial<Record<string, unknown>>, history: Seen, now: number): Board {
  if (action.kind === "pause") return setPaused(board, action.on === true, now);
  if (board.pausedAt !== null && action.kind !== "skip") return board;
  const { round } = board;

  switch (action.kind as BoardAction["kind"]) {
    case "pick": {
      const tile = typeof action.tile === "number" ? board.tiles[action.tile] : undefined;
      const helper = HELPERS.find((h) => h === action.helper) ?? null;
      if (board.stage !== "board" || !tile || tile.result) return board;
      if (helper && !board.helpers[board.turn].includes(helper)) return board;
      return {
        ...board,
        stage: "round",
        tile: board.tiles.indexOf(tile),
        helpers: helper ? { ...board.helpers, [board.turn]: board.helpers[board.turn].filter((h) => h !== helper) } : board.helpers,
        round: startRound(tile.game, tile.value, board.turn, helper, history, now, board.setup.lang),
        before: { ...board, before: null },
      };
    }
    case "undo":
      return board.stage !== "round" && board.before ? board.before : board;
    case "rematch":
      // Whoever lost starts.
      return board.stage === "over" ? newBoard(board.id, board.setup, winnerOf(board) === "A" ? "B" : winnerOf(board) === "B" ? "A" : undefined) : board;
    case "skip": {
      if (!round || round.stage === "reveal") return board;
      return { ...closeTile(board, { winner: null, points: NOTHING }), helpers: board.before?.helpers ?? board.helpers, pausedAt: null };
    }
    case "next":
      if (!round || !isFree(round)) return board;
      return round.result ? closeTile(board, round.result) : { ...board, round: advance(round, now) };
    case "choose":
    case "pin":
    case "say":
    case "mean": {
      if (!round) return board;
      let next: Round = round;
      if (action.kind === "choose" && round.game === RUN_FOR_IT) next = choose(round, action.choice, now);
      if (action.kind === "pin" && round.game === WHERE_IN_JORDAN) next = pin(round, { lat: action.lat, lon: action.lon, lock: action.lock }, now);
      if (action.kind === "say") next = say(round, action.text, now);
      if (action.kind === "mean" && round.game === THROUGH_THE_ROOF && round.stage === "answer" && typeof action.option === "number") {
        const meant = round.maybe[action.option];
        if (meant) next = passRoof({ ...round, said: { ...round.said, [round.team]: meant } }, now);
      }
      return next === round ? board : { ...board, round: next };
    }
    default:
      return board;
  }
}

export function tick(board: Board, now: number): Board {
  const { round } = board;
  if (!round || board.pausedAt !== null) return board;
  const typing = round.stage === "guess" || round.stage === "steal" || round.stage === "answer";
  if (now >= round.deadline + (typing ? GRACE_MS : 0)) {
    return round.result ? closeTile(board, round.result) : { ...board, round: advance(round, now) };
  }
  if (round.game === HOT_POTATO && round.stage === "hold") {
    const heat = now >= round.heatAt[1] ? 3 : now >= round.heatAt[0] ? 2 : 1;
    if (heat !== round.heat) return { ...board, round: { ...round, heat } };
  }
  return board;
}

function roundView(round: Round, now: number): RoundView {
  const open = round.stage === "reveal";
  const base = {
    value: round.value,
    picker: round.picker,
    helper: round.helper,
    team: round.team,
    msLeft: Math.max(0, round.deadline - now),
    result: round.result,
  };
  // While it says "get ready" the question stays here, so nobody gets a head start by looking.
  const ready = round.stage === "ready";
  switch (round.game) {
    case RUN_FOR_IT:
      return {
        ...base,
        game: round.game,
        stage: round.stage,
        prompt: ready ? "" : round.prompt,
        choices: ready ? [] : [...round.choices],
        chosen: round.chosen,
        fallen: [...round.fallen],
        correct: open ? round.correct : null,
      };
    case WHERE_IN_JORDAN: {
      const { place } = round;
      return {
        ...base,
        game: round.game,
        stage: round.stage,
        map: place.map,
        photo: ready ? "" : `/places/${place.photo}.webp`,
        pin: round.stage === "guess" ? (round.pins[round.team] ?? null) : null,
        done: [...round.done],
        answer: open ? { lat: place.lat, lon: place.lon, name: place.name, fact: place.fact, credit: place.credit, source: place.source } : null,
        guesses: open ? (["A", "B"] as const).flatMap((team) => {
          const at = round.pins[team];
          return at ? [{ team, pin: at, km: kmBetween(at, place) }] : [];
        }) : [],
      };
    }
    case HOW_MUCH: {
      const { prompt, unit, answer, fact, source } = round.question;
      return {
        ...base,
        game: round.game,
        stage: round.stage,
        prompt: ready ? "" : prompt,
        unit: ready ? "" : unit,
        done: [...round.done],
        answer: open ? { value: answer, fact, source } : null,
        guesses: open ? (["A", "B"] as const).flatMap((team) => {
          const value = round.typed[team];
          return value === undefined ? [] : [{ team, value, off: distance(value, answer) }];
        }) : [],
      };
    }
    case THROUGH_THE_ROOF:
      return {
        ...base,
        game: round.game,
        stage: round.stage,
        prompt: ready ? "" : round.prompt.prompt,
        said: { A: round.said.A?.name ?? null, B: round.said.B?.name ?? null },
        maybe: round.maybe.map((a) => a.name),
        rejected: round.rejected,
        tiers: open ? { A: round.said.A?.tier ?? null, B: round.said.B?.tier ?? null } : null,
        // Only once somebody found it. Otherwise it would give the best answer away for the next game.
        goldenFact: open && [round.said.A, round.said.B].some((a) => a?.tier === "golden") ? round.prompt.goldenFact : null,
      };
    case HOT_POTATO:
      return {
        ...base,
        // The fuse stays here.
        msLeft: round.stage === "hold" ? 0 : base.msLeft,
        game: round.game,
        stage: round.stage,
        prompt: ready ? "" : round.list.prompt,
        turn: round.turn,
        heat: round.heat,
        used: [...round.used],
        rejected: round.rejected,
        lost: round.lost,
      };
  }
}

const teamView = ({ name, character }: BoardTeam): BoardTeam => ({ name, character });

/** The only thing the screen ever sees. */
export function viewOf(board: Board, now: number): BoardView {
  return {
    id: board.id,
    stage: board.stage,
    teams: { A: teamView(board.setup.teams.A), B: teamView(board.setup.teams.B) },
    scores: board.scores,
    turn: board.turn,
    columns: [...board.columns],
    tiles: [...board.tiles],
    helpers: { A: [...board.helpers.A], B: [...board.helpers.B] },
    tile: board.tile,
    round: board.round && roundView(board.round, board.pausedAt ?? now),
    paused: board.pausedAt !== null,
    canUndo: board.stage !== "round" && board.before !== null,
    winner: board.stage === "over" ? winnerOf(board) : null,
  };
}
