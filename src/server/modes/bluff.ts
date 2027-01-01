import { FOOL_POINTS, TRUTH_POINTS, truthDelay } from "../../shared/bluff";
import { teamOf, type Teams } from "../../shared/teamMatch";
import { ANSWER_MAX_LENGTH } from "../../shared/types";
import { BLUFFS, type BluffQuestion } from "../data/bluffQuestions";
import { inLang } from "../data/inLang";
import { freshestFirst } from "../questionHistory";
import { looseKey, normalize, withinOneEdit } from "./answerMatching";
import { shuffled } from "../shuffle";
import { NEXT, allWantNext, type GameModeHandler } from "./types";

const ROUNDS = Number(process.env.BL_ROUNDS ?? 6);
const SHORT_ROUNDS = Math.min(ROUNDS, 4);
const WRITE_MS = Number(process.env.BL_WRITE_MS ?? 40_000);
const VOTE_MS = Number(process.env.BL_VOTE_MS ?? 25_000);
/** Counted from the moment the truth is open. */
const REVEAL_MS = Number(process.env.BL_REVEAL_MS ?? 5_000);
/** Big groups have more to read: this much for every line above MIN_OPTIONS. */
const EXTRA_LINE_MS = 300;
/** Phones are a little late sometimes. */
const GRACE_MS = 300;
/** With fewer lies than this, prepared ones fill the list, so small groups still have to think. */
const MIN_OPTIONS = 5;
const FUZZY_MIN_LENGTH = 5;

interface Option {
  text: string;
  truth: boolean;
  /** Empty for the truth and for prepared lies. */
  authorIds: string[];
}

interface State {
  playerIds: string[];
  teams: Teams | null;
  questions: BluffQuestion[];
  index: number;
  stage: "write" | "vote" | "reveal" | "results";
  deadline: number;
  lies: Map<string, string>;
  /** Players whose last try was the real answer. */
  tooTrue: Set<string>;
  /** Mixed once, when voting starts. */
  options: Option[];
  votes: Map<string, number>;
  /** At the reveal: false while the lies are opened, true once the truth is out. */
  truthOut: boolean;
  gained: Map<string, number>;
  nextIds: ReadonlySet<string>;
  scores: Map<string, number>;
}

export const bluffKey = (q: BluffQuestion): string => `bluff:${q.key ?? q.prompt}`;

/** Everything on the list gets the same look, so capitals, articles and full stops give nothing away. */
export function tidy(text: string): string {
  const plain = text
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["'“”‘’«»]+|["'“”‘’«».!?,;:؟،؛]+$/g, "")
    .trim();
  return (plain.replace(/^(a|an|the) (?=\S)/i, "") || plain).toUpperCase();
}

/**
 * The same word with a plural or a small typo. The first letter has to match,
 * or "socks" would count as "rocks".
 */
function sameAnswer(a: string, b: string): boolean {
  const [x, y] = [looseKey(a), looseKey(b)];
  if (x === y) return true;
  if (x[0] !== y[0] || Math.min(x.length, y.length) < FUZZY_MIN_LENGTH) return false;
  const letters = (word: string): string => [...word].sort().join("");
  return withinOneEdit(x, y) || letters(x) === letters(y);
}

/** " big dog ", so a whole word can be looked up inside it. */
const words = (text: string): string => ` ${normalize(text).split(" ").map(looseKey).join(" ")} `;

/** Also true for "a big dog" when the answer is "dog": two right lines on the list would be unfair. */
export function isTruth(text: string, question: BluffQuestion): boolean {
  return question.truth.split("|").some((t) => sameAnswer(text, t) || words(text).includes(words(t)));
}

function buildOptions(lies: ReadonlyMap<string, string>, question: BluffQuestion): Option[] {
  const options: Option[] = [{ text: tidy(question.truth.split("|")[0]), truth: true, authorIds: [] }];
  for (const [playerId, lie] of lies) {
    // Two people with the same idea share one line, and both earn from it.
    const twin = options.find((o) => !o.truth && sameAnswer(o.text, lie));
    if (twin) twin.authorIds.push(playerId);
    else options.push({ text: tidy(lie), truth: false, authorIds: [playerId] });
  }
  for (const decoy of shuffled(question.decoys)) {
    if (options.length >= MIN_OPTIONS) break;
    if (!options.some((o) => sameAnswer(o.text, decoy))) options.push({ text: tidy(decoy), truth: false, authorIds: [] });
  }
  return shuffled(options);
}

function startRound(state: State, index: number, now: number): State {
  return {
    ...state,
    index,
    stage: "write",
    deadline: now + WRITE_MS,
    lies: new Map(),
    tooTrue: new Set(),
    options: [],
    votes: new Map(),
    truthOut: false,
    gained: new Map(),
    nextIds: new Set(),
  };
}

function openTruth(state: State, now: number): State {
  const gained = new Map(state.playerIds.map((id) => [id, 0]));
  const give = (id: string, points: number): void => void gained.set(id, (gained.get(id) ?? 0) + points);
  for (const [voterId, choice] of state.votes) {
    const option = state.options[choice];
    if (option.truth) give(voterId, TRUTH_POINTS);
    for (const authorId of option.authorIds) {
      // Fooling your own teammate earns nothing.
      const sameTeam = state.teams !== null && teamOf(state.teams, authorId) === teamOf(state.teams, voterId);
      if (!sameTeam) give(authorId, FOOL_POINTS);
    }
  }
  const scores = new Map(state.playerIds.map((id) => [id, (state.scores.get(id) ?? 0) + (gained.get(id) ?? 0)]));
  const extra = Math.max(0, state.options.length - MIN_OPTIONS) * EXTRA_LINE_MS;
  return { ...state, truthOut: true, deadline: now + REVEAL_MS + extra, gained, scores };
}

export const bluff: GameModeHandler<State, unknown> = {
  info: {
    id: "bluff",
    name: "Bluff",
    description: "Finish the strange fact with a lie. Find the truth, and fool your friends.",
  },
  title: "Master of Lies",

  init(players, options, nowMs, history = []) {
    const playerIds = players.map((p) => p.playerId);
    const blank: State = {
      playerIds,
      teams: options.teams ?? null,
      questions: freshestFirst(shuffled(inLang(BLUFFS, options.lang)), bluffKey, history).slice(0, options.short ? SHORT_ROUNDS : ROUNDS),
      index: 0,
      stage: "write",
      deadline: 0,
      lies: new Map(),
      tooTrue: new Set(),
      options: [],
      votes: new Map(),
      truthOut: false,
      gained: new Map(),
      nextIds: new Set(),
      scores: new Map(playerIds.map((id) => [id, 0])),
    };
    return startRound(blank, 0, nowMs);
  },

  handleAction(state, playerId, action, nowMs) {
    if (state.stage === "reveal" && action === NEXT) {
      return !state.truthOut || !state.playerIds.includes(playerId) || state.nextIds.has(playerId) ? state : { ...state, nextIds: new Set(state.nextIds).add(playerId) };
    }

    if (!state.playerIds.includes(playerId) || nowMs > state.deadline + GRACE_MS) return state;

    if (state.stage === "write") {
      if (typeof action !== "string" || state.lies.has(playerId)) return state;
      const text = action.trim().slice(0, ANSWER_MAX_LENGTH);
      if (!tidy(text)) return state;
      if (isTruth(text, state.questions[state.index])) return { ...state, tooTrue: new Set(state.tooTrue).add(playerId) };
      const tooTrue = new Set(state.tooTrue);
      tooTrue.delete(playerId);
      return { ...state, tooTrue, lies: new Map(state.lies).set(playerId, text) };
    }

    if (state.stage === "vote") {
      if (typeof action !== "object" || action === null || state.votes.has(playerId)) return state;
      const choice = (action as Record<string, unknown>).option;
      if (typeof choice !== "number" || !Number.isInteger(choice)) return state;
      const option = state.options[choice];
      if (!option || option.authorIds.includes(playerId)) return state;
      return { ...state, votes: new Map(state.votes).set(playerId, choice) };
    }
    return state;
  },

  tick(state, now, connectedIds) {
    if (state.stage === "results") return state;
    if (state.stage === "reveal") {
      const skip = state.truthOut && allWantNext(state.nextIds, state.playerIds, connectedIds);
      if (now < state.deadline && !skip) return state;
      if (!state.truthOut) return openTruth(state, now);
      if (state.index + 1 >= state.questions.length) return { ...state, stage: "results" };
      return startRound(state, state.index + 1, now);
    }
    const done = state.stage === "write" ? state.lies : state.votes;
    const waiting = state.playerIds.some((id) => connectedIds.has(id) && !done.has(id));
    if (waiting && now < state.deadline + GRACE_MS) return state;
    if (state.stage === "vote") return { ...state, stage: "reveal", deadline: now + truthDelay(state.options.length) };
    return {
      ...state,
      stage: "vote",
      deadline: now + VOTE_MS,
      tooTrue: new Set(),
      options: buildOptions(state.lies, state.questions[state.index]),
    };
  },

  isComplete: (state) => state.stage === "results",

  getResults: (state) =>
    Array.from(state.scores, ([playerId, score]) => ({ playerId, score })).sort((a, b) => b.score - a.score),

  fullScore: (state) => state.questions.length * TRUTH_POINTS,

  currentQuestion: (state) => bluffKey(state.questions[state.index]),

  isThinking: (state, playerId) =>
    state.playerIds.includes(playerId) &&
    ((state.stage === "write" && !state.lies.has(playerId)) || (state.stage === "vote" && !state.votes.has(playerId))),

  getView(state, playerId, nowMs) {
    const question = state.questions[state.index];
    const open = state.stage === "reveal" || state.stage === "results";
    return {
      modeId: "bluff",
      stage: state.stage,
      round: state.index + 1,
      totalRounds: state.questions.length,
      prompt: question.prompt,
      msLeft: state.stage === "results" ? 0 : Math.max(0, state.deadline - nowMs),
      myLie: state.lies.get(playerId) ?? null,
      tooTrue: state.tooTrue.has(playerId),
      doneIds: Array.from((state.stage === "write" ? state.lies : state.votes).keys()),
      options: state.options.map((o, i) => ({
        text: o.text,
        mine: o.authorIds.includes(playerId),
        authorIds: open ? o.authorIds : [],
        voterIds: open ? Array.from(state.votes).filter(([, choice]) => choice === i).map(([id]) => id) : [],
      })),
      myVote: state.votes.get(playerId) ?? null,
      truth: state.truthOut ? state.options.findIndex((o) => o.truth) : null,
      fact: state.truthOut ? question.fact : null,
      gained: Array.from(state.gained, ([id, points]) => ({ playerId: id, points })),
      nextIds: [...state.nextIds],
      scores: this.getResults(state),
    };
  },
};
