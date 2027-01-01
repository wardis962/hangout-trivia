import { RUN_FOR_IT, ringSpot, zoneOf } from "../../shared/arena";
import type { Lang } from "../../shared/lang";
import { TEAM_IDS, type Teams } from "../../shared/teamMatch";
import type { PlayerPosition } from "../../shared/types";
import { FACT_QUESTIONS, TRICKY_QUESTIONS, type ChoiceQuestion } from "../data/runForItQuestions";
import { inLang } from "../data/inLang";
import { freshestFirst, type Seen } from "../questionHistory";
import { shuffled } from "../shuffle";
import type { GameModeHandler } from "./types";

const READY_MS = Number(process.env.RF_READY_MS ?? 3_000);
const RUN_MS = Number(process.env.RF_RUN_MS ?? 8_000);
const FASTEST_RUN_MS = Math.min(RUN_MS, 4_000);
/** Every round is this much shorter than the last. */
const RUN_STEP_MS = 500;
const LOCK_MS = Number(process.env.RF_LOCK_MS ?? 1_600);
const DROP_MS = Number(process.env.RF_DROP_MS ?? 3_200);
/** Steps taken just before the buzzer still count after the trip over the network. */
const GRACE_MS = 250;
const LIVES = 3;
const MAX_ROUNDS = 15;
const ROUND_POINTS = 100;

interface Asked {
  key: string;
  prompt: string;
  /** One per zone. */
  answers: readonly string[];
  correct: number;
}

interface State {
  playerIds: readonly string[];
  teams: Teams | null;
  questions: readonly Asked[];
  index: number;
  stage: "ready" | "run" | "lock" | "drop" | "results";
  stageAt: number;
  deadline: number;
  lives: ReadonlyMap<string, number>;
  right: ReadonlyMap<string, number>;
  /** Who fell this round. They come back at the start of the next one. */
  fell: readonly string[];
  /** Everyone left was wrong, so nobody lost a life. */
  spared: boolean;
  respawns: readonly PlayerPosition[];
}

export const choiceKey = (q: ChoiceQuestion): string => q.key ?? q.prompt;

function ask(question: ChoiceQuestion): Asked {
  const { prompt, answers } = question;
  const order = shuffled(answers);
  return { key: choiceKey(question), prompt, answers: order, correct: order.indexOf(answers[0]) };
}

/** Tricky ones and facts take turns. */
function pickQuestions(history: readonly Seen[], lang?: Lang): ChoiceQuestion[] {
  const [tricky, facts] = [TRICKY_QUESTIONS, FACT_QUESTIONS].map((list) => freshestFirst(shuffled(inLang(list, lang)), choiceKey, history));
  return Array.from({ length: MAX_ROUNDS }, (_, i) => (i % 2 === 0 ? tricky : facts)[Math.floor(i / 2)]);
}

export function runTime(index: number): number {
  return Math.max(FASTEST_RUN_MS, RUN_MS - index * RUN_STEP_MS);
}

function ring(ids: readonly string[]): PlayerPosition[] {
  return ids.map((playerId, i) => ({ playerId, ...ringSpot(i, ids.length) }));
}

const alive = (state: State): string[] => state.playerIds.filter((id) => (state.lives.get(id) ?? 0) > 0);

/** Playing alone goes on until the lives run out. Between teams it ends when one of them has nobody left. */
function isOver({ playerIds, teams }: State, left: readonly string[]): boolean {
  if (left.length === 0) return true;
  if (teams) return TEAM_IDS.some((team) => !teams[team].some((id) => left.includes(id)));
  return left.length === 1 && playerIds.length > 1;
}

/** The moment of truth: who stands on the right answer? */
function drop(
  state: State,
  now: number,
  connectedIds: ReadonlySet<string>,
  positions: ReadonlyMap<string, { x: number; y: number }>,
): State {
  const { correct } = state.questions[state.index];
  const contenders = alive(state);
  const safe = (id: string): boolean => {
    const at = positions.get(id);
    return at !== undefined && connectedIds.has(id) && zoneOf(at.x, at.y) === correct;
  };
  const fell = contenders.filter((id) => !safe(id));
  // If this would knock out everyone still in, there would be no winner: let them all try again.
  const spared = contenders.length > 1 && contenders.every((id) => !safe(id) && state.lives.get(id) === 1);
  const lives = new Map(state.lives);
  if (!spared) for (const id of fell) lives.set(id, (lives.get(id) ?? 1) - 1);
  const right = new Map(state.right);
  for (const id of contenders) if (safe(id)) right.set(id, (right.get(id) ?? 0) + 1);
  return { ...state, stage: "drop", stageAt: now, deadline: now + DROP_MS, lives, right, fell, spared, respawns: [] };
}

export const runForIt: GameModeHandler<State, unknown> = {
  info: {
    id: RUN_FOR_IT,
    name: "Run For It!",
    description: "Run to the right answer before the floor drops. 3 lives, last one standing wins.",
  },
  title: "Quickest Feet",

  init(players, options, nowMs, history = []) {
    const playerIds = players.map((p) => p.playerId);
    return {
      playerIds,
      teams: options.teams ?? null,
      questions: pickQuestions(history, options.lang).map(ask),
      index: 0,
      stage: "ready",
      stageAt: nowMs,
      deadline: nowMs + READY_MS,
      lives: new Map(playerIds.map((id) => [id, LIVES])),
      right: new Map(playerIds.map((id) => [id, 0])),
      fell: [],
      spared: false,
      respawns: ring(playerIds),
    };
  },

  // Everything happens by moving.
  handleAction: (state) => state,

  tick(state, now, connectedIds, positions) {
    if (now < state.deadline) return state;
    switch (state.stage) {
      case "ready":
        return { ...state, stage: "run", stageAt: now, deadline: now + runTime(state.index), respawns: [] };
      case "run":
        return { ...state, stage: "lock", stageAt: now, deadline: now + LOCK_MS };
      case "lock":
        return drop(state, now, connectedIds, positions);
      case "drop": {
        if (isOver(state, alive(state)) || state.index + 1 >= state.questions.length) return { ...state, stage: "results", stageAt: now };
        return {
          ...state,
          index: state.index + 1,
          stage: "ready",
          stageAt: now,
          deadline: now + READY_MS,
          fell: [],
          spared: false,
          respawns: ring(state.fell),
        };
      }
      case "results":
        return state;
    }
  },

  isComplete: (state) => state.stage === "results",

  // Nobody knocked out can have outscored a survivor: they were wrong more often over the same rounds.
  getResults: (state) =>
    Array.from(state.right, ([playerId, n]) => ({
      playerId,
      score: n * ROUND_POINTS + (state.lives.get(playerId) ?? 0) * 10,
    })).sort((a, b) => b.score - a.score),

  fullScore: (state) => (state.index + 1) * ROUND_POINTS,

  getView(state, _playerId, now) {
    const { prompt, answers, correct } = state.questions[state.index];
    const shown = state.stage === "drop" || state.stage === "results";
    return {
      modeId: RUN_FOR_IT,
      stage: state.stage,
      round: state.index + 1,
      prompt,
      // Read the question first; the race starts when the answers appear.
      answers: state.stage === "ready" ? [] : [...answers],
      msLeft: state.stage === "results" ? 0 : Math.max(0, state.deadline - now),
      correct: shown ? correct : null,
      lives: Object.fromEntries(state.lives),
      maxLives: LIVES,
      fell: [...state.fell],
      spared: state.spared,
      respawns: [...state.respawns],
      scores: this.getResults(state),
    };
  },

  currentQuestion: (state) => state.questions[state.index].key,

  isThinking: (state, playerId) => (state.stage === "ready" || state.stage === "run") && (state.lives.get(playerId) ?? 0) > 0,

  arena: {
    canMove: (state, now) =>
      state.stage === "ready" || state.stage === "run" || (state.stage === "lock" && now < state.stageAt + GRACE_MS),
    placements: (state) => state.respawns,
  },
};

