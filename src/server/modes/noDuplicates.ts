import { randomInt } from "node:crypto";
import { ANSWER_MAX_LENGTH, type RevealedAnswer } from "../../shared/types";
import { QUESTIONS, type OpenQuestion } from "../data/noDuplicatesQuestions";
import { matchAnswer } from "./answerMatching";
import type { GameModeHandler } from "./types";

const ROUNDS = Number(process.env.ND_ROUNDS ?? 8);
const ANSWER_MS = Number(process.env.ND_ANSWER_MS ?? 20_000);
const REVEAL_MS = Number(process.env.ND_REVEAL_MS ?? 7_000);
const UNIQUE_POINTS = 100;

interface State {
  playerIds: string[];
  questions: OpenQuestion[];
  index: number;
  stage: "answering" | "reveal" | "results";
  deadline: number;
  answers: Map<string, string>;
  reveal: RevealedAnswer[];
  scores: Map<string, number>;
}

function pickQuestions(count: number): OpenQuestion[] {
  const pool = [...QUESTIONS];
  const picked: OpenQuestion[] = [];
  while (picked.length < count && pool.length > 0) {
    picked.push(...pool.splice(randomInt(pool.length), 1));
  }
  return picked;
}

/** Scores a finished round: only answers on the list that nobody else gave earn points. */
function scoreRound(state: State, question: OpenQuestion): RevealedAnswer[] {
  const matched = state.playerIds.map((playerId) => {
    const answer = state.answers.get(playerId) ?? "";
    return { playerId, answer, canonical: answer ? matchAnswer(answer, question.answers) : null };
  });
  const uses = new Map<string, number>();
  for (const m of matched) {
    if (m.canonical) uses.set(m.canonical, (uses.get(m.canonical) ?? 0) + 1);
  }
  return matched.map(({ playerId, answer, canonical }) => {
    const outcome = !answer
      ? "blank"
      : !canonical
        ? "invalid"
        : (uses.get(canonical) ?? 0) > 1
          ? "duplicate"
          : "unique";
    return { playerId, answer, outcome, points: outcome === "unique" ? UNIQUE_POINTS : 0 };
  });
}

export const noDuplicates: GameModeHandler<State, unknown> = {
  info: {
    id: "no-duplicates",
    name: "No Duplicates",
    description: "Name something nobody else will. Matching answers score nothing.",
    supportsTeams: false,
  },

  init(players, _options, nowMs) {
    const playerIds = players.map((p) => p.playerId);
    return {
      playerIds,
      questions: pickQuestions(ROUNDS),
      index: 0,
      stage: "answering",
      deadline: nowMs + ANSWER_MS,
      answers: new Map(),
      reveal: [],
      scores: new Map(playerIds.map((id) => [id, 0])),
    };
  },

  handleAction(state, playerId, action, nowMs) {
    if (state.stage !== "answering" || nowMs > state.deadline) return state;
    if (!state.playerIds.includes(playerId) || state.answers.has(playerId)) return state;
    if (typeof action !== "string") return state;
    const text = action.trim().slice(0, ANSWER_MAX_LENGTH);
    if (!text) return state;
    return { ...state, answers: new Map(state.answers).set(playerId, text) };
  },

  tick(state, nowMs, connectedIds) {
    if (state.stage === "answering") {
      const waiting = state.playerIds.some((id) => connectedIds.has(id) && !state.answers.has(id));
      if (waiting && nowMs < state.deadline) return state;
      const reveal = scoreRound(state, state.questions[state.index]);
      const scores = new Map(state.scores);
      for (const r of reveal) scores.set(r.playerId, (scores.get(r.playerId) ?? 0) + r.points);
      return { ...state, stage: "reveal", deadline: nowMs + REVEAL_MS, reveal, scores };
    }
    if (state.stage === "reveal" && nowMs >= state.deadline) {
      if (state.index + 1 >= state.questions.length) return { ...state, stage: "results" };
      return {
        ...state,
        index: state.index + 1,
        stage: "answering",
        deadline: nowMs + ANSWER_MS,
        answers: new Map(),
        reveal: [],
      };
    }
    return state;
  },

  isComplete: (state) => state.stage === "results",

  getResults: (state) =>
    Array.from(state.scores, ([playerId, score]) => ({ playerId, score })).sort((a, b) => b.score - a.score),

  getView(state, playerId, nowMs) {
    return {
      modeId: "no-duplicates",
      stage: state.stage,
      round: state.index + 1,
      totalRounds: state.questions.length,
      prompt: state.questions[state.index].prompt,
      msLeft: state.stage === "results" ? 0 : Math.max(0, state.deadline - nowMs),
      submittedIds: Array.from(state.answers.keys()),
      myAnswer: state.answers.get(playerId) ?? null,
      reveal: state.stage === "answering" ? [] : state.reveal,
      scores: this.getResults(state),
    };
  },
};
