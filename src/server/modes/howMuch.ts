import { CLOSEST_BONUS, EXACT_BONUS, HOW_MUCH, MAX_POINTS, distance, parseGuess, pointsFor } from "../../shared/howMuch";
import type { Lang } from "../../shared/lang";
import { NUMBER_QUESTIONS, type NumberQuestion } from "../data/howMuchQuestions";
import { inLang } from "../data/inLang";
import { freshestFirst, type Seen } from "../questionHistory";
import { shuffled } from "../shuffle";
import { NEXT, allWantNext, type GameModeHandler } from "./types";

const GUESS_MS = Number(process.env.HM_GUESS_MS ?? 20_000);
/** The number lands a good second into this. */
const REVEAL_MS = Number(process.env.HM_REVEAL_MS ?? 6_500);
/** Guesses sent just before the end still count after the trip over the network. */
const GRACE_MS = 300;
/** Rounds per match about Jordan and its neighbors, and about the rest of the world. */
const NEARBY_ROUNDS = 3;
const WORLD_ROUNDS = 5;
const SHORT_NEARBY_ROUNDS = 2;
const SHORT_WORLD_ROUNDS = 3;
/** Guessing years gets dull when there are too many of them. */
const MAX_YEARS = 2;

interface Guess {
  playerId: string;
  value: number;
  points: number;
  closest: boolean;
  exact: boolean;
}

interface State {
  playerIds: readonly string[];
  questions: readonly NumberQuestion[];
  index: number;
  stage: "guess" | "reveal" | "results";
  deadline: number;
  typed: ReadonlyMap<string, number>;
  /** Closest first. Filled in at the reveal. */
  guesses: readonly Guess[];
  nextIds: ReadonlySet<string>;
  scores: ReadonlyMap<string, number>;
}

export const questionKey = (question: NumberQuestion): string => `much:${question.key ?? question.prompt}`;

function pickQuestions(history: readonly Seen[], short: boolean, lang?: Lang): NumberQuestion[] {
  const picked: NumberQuestion[] = [];
  let years = 0;
  const [nearbyRounds, worldRounds] = short ? [SHORT_NEARBY_ROUNDS, SHORT_WORLD_ROUNDS] : [NEARBY_ROUNDS, WORLD_ROUNDS];
  for (const [nearby, count] of [[true, nearbyRounds], [false, worldRounds]] as const) {
    const pool = freshestFirst(shuffled(inLang(NUMBER_QUESTIONS, lang).filter((q) => q.nearby === nearby)), questionKey, history);
    const full = picked.length + count;
    for (const question of pool) {
      if (picked.length === full) break;
      if (question.unit === "" && ++years > MAX_YEARS) continue;
      picked.push(question);
    }
  }
  return shuffled(picked);
}

function reveal(state: State, now: number): State {
  const { answer, fade } = state.questions[state.index];
  const measured = Array.from(state.typed, ([playerId, value]) => ({ playerId, value, off: distance(value, answer) })).sort(
    (a, b) => a.off - b.off,
  );
  const guesses = measured.map(({ playerId, value, off }) => {
    // Being closest only means something when there was somebody to beat.
    const closest = measured.length > 1 && off === measured[0].off;
    const exact = off === 0;
    const points = pointsFor(off, fade) + (closest ? CLOSEST_BONUS : 0) + (exact ? EXACT_BONUS : 0);
    return { playerId, value, points, closest, exact };
  });
  const scores = new Map(state.scores);
  for (const g of guesses) scores.set(g.playerId, (scores.get(g.playerId) ?? 0) + g.points);
  return { ...state, stage: "reveal", deadline: now + REVEAL_MS, guesses, scores };
}

export const howMuch: GameModeHandler<State, unknown> = {
  info: {
    id: HOW_MUCH,
    name: "How Much?",
    description: "How tall, how old, how many? Guess the number. The closest one wins the round.",
  },
  title: "Human Calculator",

  init(players, options, nowMs, history = []) {
    const playerIds = players.map((p) => p.playerId);
    return {
      playerIds,
      questions: pickQuestions(history, options.short === true, options.lang),
      index: 0,
      stage: "guess",
      deadline: nowMs + GUESS_MS,
      typed: new Map(),
      guesses: [],
      nextIds: new Set(),
      scores: new Map(playerIds.map((id) => [id, 0])),
    };
  },

  handleAction(state, playerId, action, nowMs) {
    if (state.stage === "reveal" && action === NEXT) {
      return !state.scores.has(playerId) || state.nextIds.has(playerId) ? state : { ...state, nextIds: new Set(state.nextIds).add(playerId) };
    }

    if (state.stage !== "guess" || nowMs > state.deadline + GRACE_MS) return state;
    if (!state.scores.has(playerId) || state.typed.has(playerId)) return state;
    const value = parseGuess(action);
    return value === null ? state : { ...state, typed: new Map(state.typed).set(playerId, value) };
  },

  tick(state, now, connectedIds) {
    if (state.stage === "guess") {
      const waiting = state.playerIds.filter((id) => connectedIds.has(id) && !state.typed.has(id));
      return waiting.length === 0 || now >= state.deadline + GRACE_MS ? reveal(state, now) : state;
    }
    if (state.stage === "results") return state;
    if (now < state.deadline && !allWantNext(state.nextIds, state.playerIds, connectedIds)) return state;
    if (state.index + 1 >= state.questions.length) return { ...state, stage: "results" };
    return { ...state, index: state.index + 1, stage: "guess", deadline: now + GUESS_MS, typed: new Map(), guesses: [], nextIds: new Set() };
  },

  isComplete: (state) => state.stage === "results",

  getResults: (state) =>
    Array.from(state.scores, ([playerId, score]) => ({ playerId, score })).sort((a, b) => b.score - a.score),

  fullScore: (state) => state.questions.length * MAX_POINTS,

  getView(state, playerId, now) {
    const { prompt, unit, answer, fade, fact, source } = state.questions[state.index];
    return {
      modeId: HOW_MUCH,
      stage: state.stage,
      round: state.index + 1,
      totalRounds: state.questions.length,
      prompt,
      unit,
      msLeft: state.stage === "results" ? 0 : Math.max(0, state.deadline - now),
      myGuess: state.typed.get(playerId) ?? null,
      doneIds: [...state.typed.keys()],
      // Everything that gives the number away waits for the reveal. So does `fade`: it grows with the answer.
      answer: state.stage === "guess" ? null : { value: answer, fade, fact, source },
      guesses: [...state.guesses],
      nextIds: [...state.nextIds],
      scores: this.getResults(state),
    };
  },

  currentQuestion: (state) => questionKey(state.questions[state.index]),

  isThinking: (state, playerId) => state.stage === "guess" && state.scores.has(playerId) && !state.typed.has(playerId),
};
