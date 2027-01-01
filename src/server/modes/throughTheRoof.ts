import { READ_MS, THROUGH_THE_ROOF, TIERS, flightOf } from "../../shared/throughTheRoof";
import { ANSWER_MAX_LENGTH } from "../../shared/types";
import { inLang } from "../data/inLang";
import { RARE_PROMPTS } from "../data/rare";
import type { RarePrompt } from "../data/rare/types";
import { noteMissed } from "../missedAnswers";
import { freshestFirst } from "../questionHistory";
import { shuffled } from "../shuffle";
import { buildIndex, safest, type AnswerIndex, type RareAnswer } from "./answerIndex";
import { NEXT, allWantNext, type GameModeHandler } from "./types";

const ROUNDS = 7;
const SHORT_ROUNDS = 5;
const ANSWER_MS = Number(process.env.TR_ANSWER_MS ?? 25_000);
/** Fixes the reading time in tests. */
const REVEAL_MS = process.env.TR_REVEAL_MS ? Number(process.env.TR_REVEAL_MS) : null;
/** Answers typed in the last moment still have to travel here. */
const GRACE_MS = 700;
/** What a very good player gets per round: rare every time. */
const GOOD_ROUND = TIERS.rare.points;

interface Try {
  text: string;
  /** Empty when it is on no list at all. */
  options: readonly RareAnswer[];
  /** Goes up with every try, so the same mistake twice still shows. */
  count: number;
}

interface Given {
  answer: RareAnswer;
  corrected: boolean;
}

interface State {
  playerIds: readonly string[];
  prompts: readonly RarePrompt[];
  index: number;
  stage: "answer" | "launch" | "results";
  deadline: number;
  given: ReadonlyMap<string, Given>;
  tries: ReadonlyMap<string, Try>;
  nextIds: ReadonlySet<string>;
  scores: ReadonlyMap<string, number>;
}

export const rareKey = (p: RarePrompt): string => `rare:${p.key ?? p.prompt}`;

const indexes = new Map<RarePrompt, AnswerIndex>();
/** Made once per question, when it is first played. */
export function indexOf(prompt: RarePrompt): AnswerIndex {
  const index = indexes.get(prompt) ?? buildIndex(prompt);
  indexes.set(prompt, index);
  return index;
}

function launch(state: State, now: number): State {
  // Whoever was still being asked "did you mean" gets the most common one.
  const given = new Map(state.given);
  for (const [playerId, { options }] of state.tries) {
    const answer = safest(options);
    if (answer && !given.has(playerId)) given.set(playerId, { answer, corrected: true });
  }
  const scores = new Map(state.scores);
  for (const [playerId, { answer }] of given) scores.set(playerId, (scores.get(playerId) ?? 0) + TIERS[answer.tier].points);
  const tiers = state.playerIds.map((id) => given.get(id)?.answer.tier ?? null);
  return {
    ...state,
    stage: "launch",
    deadline: now + (REVEAL_MS ?? flightOf(tiers).endAt * 1000 + READ_MS),
    given,
    tries: new Map(),
    nextIds: new Set(),
    scores,
  };
}

export const throughTheRoof: GameModeHandler<State, unknown> = {
  info: {
    id: THROUGH_THE_ROOF,
    name: "Through the Roof!",
    description: "Everyone answers the same question. The rarer your answer, the higher the sofa launches you.",
  },
  title: "Rocket Scientist",

  init(players, options, nowMs, history = []) {
    const playerIds = players.map((p) => p.playerId);
    return {
      playerIds,
      prompts: freshestFirst(shuffled(inLang(RARE_PROMPTS, options.lang)), rareKey, history).slice(0, options.short ? SHORT_ROUNDS : ROUNDS),
      index: 0,
      stage: "answer",
      deadline: nowMs + ANSWER_MS,
      given: new Map(),
      tries: new Map(),
      nextIds: new Set(),
      scores: new Map(playerIds.map((id) => [id, 0])),
    };
  },

  handleAction(state, playerId, action, nowMs) {
    if (!state.scores.has(playerId)) return state;
    if (state.stage === "launch" && action === NEXT) {
      return state.nextIds.has(playerId) ? state : { ...state, nextIds: new Set(state.nextIds).add(playerId) };
    }
    if (state.stage !== "answer" || nowMs > state.deadline + GRACE_MS || state.given.has(playerId) || typeof action !== "string") return state;
    const text = action.trim().slice(0, ANSWER_MAX_LENGTH);
    if (!text) return state;
    const prompt = state.prompts[state.index];
    const before = state.tries.get(playerId);
    const found = indexOf(prompt).find(text);
    if (found.kind === "hit") {
      // Picking one of the options after a typo is a correction too.
      const corrected = found.corrected || (before?.options.includes(found.answer) ?? false);
      return { ...state, given: new Map(state.given).set(playerId, { answer: found.answer, corrected }) };
    }
    if (found.kind === "none") noteMissed(prompt.key ?? prompt.prompt, text);
    const next: Try = { text, options: found.kind === "maybe" ? found.options : [], count: (before?.count ?? 0) + 1 };
    return { ...state, tries: new Map(state.tries).set(playerId, next) };
  },

  tick(state, now, connectedIds) {
    if (state.stage === "results") return state;
    if (state.stage === "answer") {
      const here = state.playerIds.filter((id) => connectedIds.has(id));
      const done = here.length > 0 && here.every((id) => state.given.has(id));
      return done || now >= state.deadline + GRACE_MS ? launch(state, now) : state;
    }
    if (now < state.deadline && !allWantNext(state.nextIds, state.playerIds, connectedIds)) return state;
    if (state.index + 1 >= state.prompts.length) return { ...state, stage: "results" };
    return { ...state, index: state.index + 1, stage: "answer", deadline: now + ANSWER_MS, given: new Map(), tries: new Map(), nextIds: new Set() };
  },

  isComplete: (state) => state.stage === "results",

  getResults: (state) =>
    Array.from(state.scores, ([playerId, score]) => ({ playerId, score })).sort((a, b) => b.score - a.score),

  fullScore: (state) => state.prompts.length * GOOD_ROUND,

  currentQuestion: (state) => rareKey(state.prompts[state.index]),

  isThinking: (state, playerId) => state.stage === "answer" && state.scores.has(playerId) && !state.given.has(playerId),

  getView(state, playerId, now) {
    const prompt = state.prompts[state.index];
    const open = state.stage !== "answer";
    const mine = state.given.get(playerId);
    const tried = state.tries.get(playerId);
    return {
      modeId: THROUGH_THE_ROOF,
      stage: state.stage,
      round: state.index + 1,
      totalRounds: state.prompts.length,
      prompt: prompt.prompt,
      msLeft: state.stage === "results" ? 0 : Math.max(0, state.deadline - now),
      // Not how rare it is: that is the fun of the launch.
      myAnswer: mine ? { name: mine.answer.name, corrected: mine.corrected } : null,
      myTry: !mine && tried ? { text: tried.text, options: tried.options.map((o) => o.name), count: tried.count } : null,
      doneIds: [...state.given.keys()],
      jumps: open
        ? state.playerIds
            .map((id) => {
              const answer = state.given.get(id)?.answer;
              return { playerId: id, answer: answer?.name ?? "", tier: answer?.tier ?? null, points: answer ? TIERS[answer.tier].points : 0 };
            })
            .sort((a, b) => b.points - a.points)
        : [],
      // Only once somebody found it. Otherwise it would give the best answer away for the next game.
      goldenFact: open && Array.from(state.given.values()).some((g) => g.answer.tier === "golden") ? prompt.goldenFact : null,
      nextIds: [...state.nextIds],
      scores: this.getResults(state),
    };
  },
};
