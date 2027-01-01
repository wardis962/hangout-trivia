import { ANSWER_MAX_LENGTH, type JudgeAction, type JudgeEntry, type RevealedAnswer } from "../../shared/types";
import { QUESTIONS, type OpenQuestion } from "../data/noDuplicatesQuestions";
import { inLang } from "../data/inLang";
import { looseKey, matchAnswer, withinOneEdit } from "./answerMatching";
import { freshestFirst } from "../questionHistory";
import { shuffled } from "../shuffle";
import type { GameModeHandler } from "./types";

const ROUNDS = Number(process.env.ND_ROUNDS ?? 8);
const SHORT_ROUNDS = Math.min(ROUNDS, 5);
const ANSWER_MS = Number(process.env.ND_ANSWER_MS ?? 20_000);
const JUDGE_MS = Number(process.env.ND_JUDGE_MS ?? 20_000);
const REVEAL_MS = Number(process.env.ND_REVEAL_MS ?? 4_000);
const UNIQUE_POINTS = 100;
const FUZZY_MIN_LENGTH = 5;

interface State {
  playerIds: string[];
  /** The leader at game start. Only this player may judge. */
  leaderId: string;
  questions: OpenQuestion[];
  index: number;
  stage: "answering" | "judging" | "reveal" | "results";
  deadline: number;
  answers: Map<string, string>;
  /** playerId -> group key; answers with the same key count as the same answer. */
  groups: Map<string, string>;
  /** Answers not on the list of a closed question. They start rejected; the leader can include them. */
  unlisted: Set<string>;
  rejected: Set<string>;
  reveal: RevealedAnswer[];
  scores: Map<string, number>;
}

export const openKey = (q: OpenQuestion): string => `open:${q.key ?? q.prompt}`;

/** Puts answers that mean the same thing under one key. The list only helps with aliases. */
function groupAnswers(answers: ReadonlyMap<string, string>, question: OpenQuestion): Map<string, string> {
  const groups = new Map<string, string>();
  const seen: string[] = [];
  for (const [playerId, answer] of answers) {
    const canonical = question.answers ? matchAnswer(answer, question.answers) : null;
    if (canonical) {
      groups.set(playerId, `list:${canonical}`);
      continue;
    }
    const key = looseKey(answer);
    const near = key.length >= FUZZY_MIN_LENGTH ? seen.find((k) => withinOneEdit(k, key)) : undefined;
    const chosen = near ?? key;
    if (!near) seen.push(key);
    groups.set(playerId, `free:${chosen}`);
  }
  return groups;
}

/** Players whose answer is accepted, grouped by what they said. */
function acceptedGroups(state: State): Map<string, string[]> {
  const byGroup = new Map<string, string[]>();
  for (const [playerId, key] of state.groups) {
    if (state.rejected.has(playerId)) continue;
    byGroup.set(key, [...(byGroup.get(key) ?? []), playerId]);
  }
  return byGroup;
}

/** Scores a judged round: accepted answers that nobody else gave earn points. */
function scoreRound(state: State): RevealedAnswer[] {
  const byGroup = acceptedGroups(state);
  return state.playerIds.map((playerId) => {
    const answer = state.answers.get(playerId) ?? "";
    const key = state.groups.get(playerId);
    const outcome = !answer
      ? "blank"
      : state.rejected.has(playerId) || !key
        ? "invalid"
        : (byGroup.get(key)?.length ?? 0) > 1
          ? "duplicate"
          : "unique";
    return { playerId, answer, outcome, points: outcome === "unique" ? UNIQUE_POINTS : 0 };
  });
}

function toReveal(state: State, nowMs: number): State {
  const reveal = scoreRound(state);
  const scores = new Map(state.scores);
  for (const r of reveal) scores.set(r.playerId, (scores.get(r.playerId) ?? 0) + r.points);
  return { ...state, stage: "reveal", deadline: nowMs + REVEAL_MS, reveal, scores };
}

function parseJudge(action: unknown): JudgeAction | null {
  if (typeof action !== "object" || action === null) return null;
  const a = action as Record<string, unknown>;
  if (a.kind === "done") return { kind: "done" };
  if (a.kind === "toggle" && typeof a.playerId === "string") return { kind: "toggle", playerId: a.playerId };
  return null;
}

export const noDuplicates: GameModeHandler<State, unknown> = {
  info: {
    id: "no-duplicates",
    name: "No Duplicates",
    description: "Name something nobody else will. The leader rules on every answer.",
  },
  title: "One of a Kind",

  init(players, options, nowMs, history = []) {
    const playerIds = players.map((p) => p.playerId);
    return {
      playerIds,
      leaderId: players.find((p) => p.isLeader)?.playerId ?? playerIds[0] ?? "",
      questions: freshestFirst(shuffled(inLang(QUESTIONS, options.lang)), openKey, history).slice(0, options.short ? SHORT_ROUNDS : ROUNDS),
      index: 0,
      stage: "answering",
      deadline: nowMs + ANSWER_MS,
      answers: new Map(),
      groups: new Map(),
      unlisted: new Set(),
      rejected: new Set(),
      reveal: [],
      scores: new Map(playerIds.map((id) => [id, 0])),
    };
  },

  handleAction(state, playerId, action, nowMs) {
    if (!state.playerIds.includes(playerId)) return state;

    if (state.stage === "answering") {
      if (nowMs > state.deadline || state.answers.has(playerId) || typeof action !== "string") return state;
      const text = action.trim().slice(0, ANSWER_MAX_LENGTH);
      if (!text) return state;
      return { ...state, answers: new Map(state.answers).set(playerId, text) };
    }

    if (state.stage === "judging" && playerId === state.leaderId) {
      const judge = parseJudge(action);
      if (!judge) return state;
      if (judge.kind === "done") return toReveal(state, nowMs);
      if (!state.groups.has(judge.playerId)) return state;
      // Leaders can turn down their own answer, but never wave through one that is not on the list.
      if (judge.playerId === state.leaderId && state.unlisted.has(judge.playerId)) return state;
      const rejected = new Set(state.rejected);
      if (!rejected.delete(judge.playerId)) rejected.add(judge.playerId);
      return { ...state, rejected };
    }
    return state;
  },

  tick(state, nowMs, connectedIds) {
    if (state.stage === "answering") {
      const waiting = state.playerIds.some((id) => connectedIds.has(id) && !state.answers.has(id));
      if (waiting && nowMs < state.deadline) return state;
      const groups = groupAnswers(state.answers, state.questions[state.index]);
      // A closed question has an answer list: anything not on it starts rejected.
      const closed = state.questions[state.index].answers !== undefined;
      const unlisted = new Set(closed ? [...groups].filter(([, key]) => key.startsWith("free:")).map(([id]) => id) : []);
      const judged = { ...state, groups, unlisted, rejected: new Set(unlisted) };
      // Judging only matters if the leader has something to decide, and is there to decide it.
      const others = [...groups.keys()].filter((id) => id !== state.leaderId);
      const needsRuling = closed ? others.some((id) => unlisted.has(id)) : groups.size > 0;
      if (!needsRuling || !connectedIds.has(state.leaderId)) return toReveal(judged, nowMs);
      return { ...judged, stage: "judging", deadline: nowMs + JUDGE_MS };
    }
    if (state.stage === "judging") {
      if (nowMs < state.deadline && connectedIds.has(state.leaderId)) return state;
      return toReveal(state, nowMs);
    }
    if (state.stage === "reveal" && nowMs >= state.deadline) {
      if (state.index + 1 >= state.questions.length) return { ...state, stage: "results" };
      return {
        ...state,
        index: state.index + 1,
        stage: "answering",
        deadline: nowMs + ANSWER_MS,
        answers: new Map(),
        groups: new Map(),
        unlisted: new Set(),
        rejected: new Set(),
        reveal: [],
      };
    }
    return state;
  },

  isComplete: (state) => state.stage === "results",

  getResults: (state) =>
    Array.from(state.scores, ([playerId, score]) => ({ playerId, score })).sort((a, b) => b.score - a.score),

  fullScore: (state) => state.questions.length * UNIQUE_POINTS,

  currentQuestion: (state) => openKey(state.questions[state.index]),

  isThinking: (state, playerId) => state.stage === "answering" && state.playerIds.includes(playerId) && !state.answers.has(playerId),

  getView(state, playerId, nowMs) {
    const byGroup = acceptedGroups(state);
    const judge: JudgeEntry[] =
      state.stage === "judging"
        ? state.playerIds.flatMap((id) => {
            const answer = state.answers.get(id);
            const key = state.groups.get(id);
            if (!answer || !key) return [];
            const rejected = state.rejected.has(id);
            const sameCount = rejected ? 0 : (byGroup.get(key)?.length ?? 1) - 1;
            return [{ playerId: id, answer, rejected, unlisted: state.unlisted.has(id), sameCount }];
          })
        : [];
    return {
      modeId: "no-duplicates",
      stage: state.stage,
      round: state.index + 1,
      totalRounds: state.questions.length,
      prompt: state.questions[state.index].prompt,
      msLeft: state.stage === "results" ? 0 : Math.max(0, state.deadline - nowMs),
      submittedIds: Array.from(state.answers.keys()),
      myAnswer: state.answers.get(playerId) ?? null,
      judge,
      reveal: state.stage === "answering" || state.stage === "judging" ? [] : state.reveal,
      scores: this.getResults(state),
    };
  },
};
