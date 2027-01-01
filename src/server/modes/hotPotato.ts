import { randomInt } from "node:crypto";
import { otherTeam, teamOf, type TeamId, type Teams } from "../../shared/teamMatch";
import { ANSWER_MAX_LENGTH, type HotPotatoView, type PotatoReject } from "../../shared/types";
import { PROMPTS, type ListPrompt } from "../data/listPrompts";
import { inLang } from "../data/inLang";
import { freshestFirst } from "../questionHistory";
import { shuffled } from "../shuffle";
import { matchAnswer } from "./answerMatching";
import type { GameModeHandler } from "./types";

const ROUNDS = 6;
const SHORT_ROUNDS = 4;
const READY_MS = Number(process.env.HP_READY_MS ?? 3_500);
const FUSE_MIN_MS = Number(process.env.HP_FUSE_MIN_MS ?? 14_000);
const FUSE_MAX_MS = Number(process.env.HP_FUSE_MAX_MS ?? 30_000);
const BOOM_MS = Number(process.env.HP_BOOM_MS ?? 4_500);
/** Long enough for a phone that only lost its connection for a moment. */
const OFFLINE_MS = 1_000;

const SAFE_POINTS = 60;
const ANSWER_POINTS = 20;
const MAX_ANSWER_POINTS = 40;
const GOOD_ROUND = 80;
/** Alone you are always the one it explodes on, so there every answer counts. */
const MAX_SOLO_POINTS = 100;

interface State {
  /** The circle the potato goes around in. Fixed for the match. */
  order: readonly string[];
  teams: Teams | null;
  /** In a Team Match: who of each team is up next. Carries over between rounds, so everyone gets equal turns. */
  cursor: Readonly<Record<TeamId, number>>;
  startTeam: TeamId;
  prompts: readonly ListPrompt[];
  index: number;
  stage: HotPotatoView["stage"];
  /** When this stage ends. During hold that is the boom, which no client may ever know. */
  deadline: number;
  heat: 1 | 2 | 3;
  /** When it starts to look more dangerous. */
  heatAt: readonly [number, number];
  turn: number;
  holderId: string;
  /** When the holder was first noticed to be away. */
  awaySince: number | null;
  last: HotPotatoView["last"];
  rejected: PotatoReject | null;
  used: readonly string[];
  /** Accepted answers per player this round. */
  given: ReadonlyMap<string, number>;
  /** Everyone who was online at some point this round. The others earn nothing. */
  present: ReadonlySet<string>;
  lostId: string | null;
  gained: ReadonlyMap<string, number>;
  scores: ReadonlyMap<string, number>;
}

export const potatoKey = (p: ListPrompt): string => `potato:${p.key ?? p.prompt}`;

const between = (min: number, max: number): number => (max > min ? min + randomInt(Math.round(max - min) + 1) : min);

const from = <T>(list: readonly T[], start: number): T[] => list.map((_, i) => list[(start + i) % list.length]);

/** Everyone who could get the potato after the holder, in order. The holder comes last. */
function queue(state: State): string[] {
  const { teams, cursor, holderId } = state;
  if (!teams) return from(state.order, state.order.indexOf(holderId) + 1);
  const mine = teamOf(teams, holderId) ?? "A";
  const rival = otherTeam(mine);
  return [...from(teams[rival], cursor[rival]), ...from(teams[mine], cursor[mine]).filter((id) => id !== holderId), holderId];
}

/** Who takes over from a holder who went away: with teams somebody of the same team, so the teams keep alternating. */
function standIn(state: State, online: ReadonlySet<string>): string | undefined {
  const others = queue(state).filter((id) => id !== state.holderId && online.has(id));
  const { teams } = state;
  if (!teams) return others[0];
  return others.find((id) => teamOf(teams, id) === teamOf(teams, state.holderId)) ?? others[0];
}

function giveTo(state: State, holderId: string): State {
  const team = state.teams && teamOf(state.teams, holderId);
  const cursor = state.teams && team ? { ...state.cursor, [team]: (state.teams[team].indexOf(holderId) + 1) % state.teams[team].length } : state.cursor;
  return { ...state, cursor, holderId, turn: state.turn + 1, awaySince: null, rejected: null };
}

function startRound(state: State, index: number, online: ReadonlySet<string>, now: number): State {
  const { teams, cursor } = state;
  // Only the first round starts with a random team. After that they take turns.
  const startTeam = index === 0 ? state.startTeam : otherTeam(state.startTeam);
  const starters = teams
    ? [startTeam, otherTeam(startTeam)].flatMap((team) => from(teams[team], cursor[team]))
    : shuffled(state.order);
  return giveTo(
    {
      ...state,
      startTeam,
      index,
      stage: "ready",
      deadline: now + READY_MS,
      heat: 1,
      last: null,
      used: [],
      given: new Map(),
      present: new Set(online),
      lostId: null,
      gained: new Map(),
    },
    starters.find((id) => online.has(id)) ?? starters[0] ?? "",
  );
}

function lightFuse(state: State, now: number): State {
  // Drawn without looking at the fuse, or the heat would tell how long is left. A short fuse may never reach 3.
  const warm = between(FUSE_MIN_MS * 0.3, FUSE_MIN_MS * 0.9);
  const hot = between(warm + FUSE_MIN_MS * 0.2, FUSE_MAX_MS * 0.9);
  return { ...state, stage: "hold", deadline: now + between(FUSE_MIN_MS, FUSE_MAX_MS), heatAt: [now + warm, now + hot] };
}

/** @param lostId null when the list ran out before the fuse did. */
function endRound(state: State, lostId: string | null, now: number): State {
  const gained = new Map(
    state.order.map((id) => {
      if (state.order.length === 1) return [id, Math.min(MAX_SOLO_POINTS, (state.given.get(id) ?? 0) * ANSWER_POINTS)];
      if (id === lostId || !state.present.has(id)) return [id, 0];
      return [id, SAFE_POINTS + Math.min(MAX_ANSWER_POINTS, (state.given.get(id) ?? 0) * ANSWER_POINTS)];
    }),
  );
  const scores = new Map(state.order.map((id) => [id, (state.scores.get(id) ?? 0) + (gained.get(id) ?? 0)]));
  return { ...state, stage: "boom", deadline: now + BOOM_MS, lostId, rejected: null, gained, scores };
}

export const hotPotato: GameModeHandler<State, unknown> = {
  info: {
    id: "hot-potato",
    name: "Hot Potato",
    description: "Say something that fits and pass it on, fast. Don't be holding it when it goes boom!",
  },
  title: "Cool Hands",

  init(players, options, nowMs, history = []) {
    const order = shuffled(players.map((p) => p.playerId));
    // Somebody may have left since the teams were made. One team alone just plays in a circle.
    const here = (team: TeamId): string[] => shuffled((options.teams?.[team] ?? []).filter((id) => order.includes(id)));
    const teams = { A: here("A"), B: here("B") };
    const blank: State = {
      order,
      teams: teams.A.length > 0 && teams.B.length > 0 ? teams : null,
      cursor: { A: 0, B: 0 },
      startTeam: randomInt(2) === 0 ? "A" : "B",
      prompts: freshestFirst(shuffled(inLang(PROMPTS, options.lang)), potatoKey, history).slice(0, options.short ? SHORT_ROUNDS : ROUNDS),
      index: 0,
      stage: "ready",
      deadline: 0,
      heat: 1,
      heatAt: [0, 0],
      turn: 0,
      holderId: "",
      awaySince: null,
      last: null,
      rejected: null,
      used: [],
      given: new Map(),
      present: new Set(),
      lostId: null,
      gained: new Map(),
      scores: new Map(order.map((id) => [id, 0])),
    };
    return startRound(blank, 0, new Set(players.filter((p) => p.connected).map((p) => p.playerId)), nowMs);
  },

  handleAction(state, playerId, action, nowMs) {
    // The clock only looks a few times a second, so an answer has to check the fuse itself.
    if (state.stage !== "hold" || playerId !== state.holderId || nowMs >= state.deadline || typeof action !== "string") return state;
    const text = action.trim().slice(0, ANSWER_MAX_LENGTH);
    if (!text) return state;
    const { answers } = state.prompts[state.index];
    const answer = matchAnswer(text, answers, { forgiveLongWords: true });
    if (!answer || state.used.includes(answer)) {
      return { ...state, rejected: { text, reason: answer ? "used" : "unknown", count: (state.rejected?.count ?? 0) + 1 } };
    }
    const next: State = {
      ...state,
      used: [...state.used, answer],
      given: new Map(state.given).set(playerId, (state.given.get(playerId) ?? 0) + 1),
      last: { playerId, answer, kind: "passed" },
    };
    return next.used.length >= answers.length ? endRound(next, null, nowMs) : giveTo(next, queue(next)[0]);
  },

  tick(state, now, connectedIds) {
    if (state.stage === "results") return state;
    if (state.stage === "boom") {
      if (now < state.deadline) return state;
      return state.index + 1 >= state.prompts.length ? { ...state, stage: "results" } : startRound(state, state.index + 1, connectedIds, now);
    }

    const back = state.order.filter((id) => connectedIds.has(id) && !state.present.has(id));
    if (back.length > 0) state = { ...state, present: new Set([...state.present, ...back]) };
    if (state.stage === "ready") return now < state.deadline ? state : lightFuse(state, now);
    if (now >= state.deadline) return endRound(state, state.holderId, now);

    if (connectedIds.has(state.holderId)) {
      if (state.awaySince !== null) state = { ...state, awaySince: null };
    } else if (state.awaySince === null) {
      state = { ...state, awaySince: now };
    } else if (now - state.awaySince >= OFFLINE_MS) {
      const next = standIn(state, connectedIds);
      if (next) state = giveTo({ ...state, last: { playerId: state.holderId, answer: "", kind: "skipped" } }, next);
    }
    const heat = now >= state.heatAt[1] ? 3 : now >= state.heatAt[0] ? 2 : 1;
    return heat === state.heat ? state : { ...state, heat };
  },

  isComplete: (state) => state.stage === "results",

  getResults: (state) =>
    Array.from(state.scores, ([playerId, score]) => ({ playerId, score })).sort((a, b) => b.score - a.score),

  fullScore: (state) => state.prompts.length * GOOD_ROUND,

  currentQuestion: (state) => potatoKey(state.prompts[state.index]),

  // Everybody, not only the holder: the potato comes back.
  isThinking: (state, playerId) => (state.stage === "ready" || state.stage === "hold") && state.order.includes(playerId),

  // The fuse stays here: no time left, no deadline, nothing it could be worked out from.
  getView(state) {
    const inPlay = state.stage === "ready" || state.stage === "hold";
    return {
      modeId: "hot-potato",
      stage: state.stage,
      round: state.index + 1,
      totalRounds: state.prompts.length,
      prompt: state.prompts[state.index].prompt,
      turn: state.turn,
      holderId: state.holderId || null,
      nextId: inPlay ? (queue(state)[0] ?? null) : null,
      heat: state.heat,
      last: state.last,
      rejected: state.rejected,
      used: [...state.used],
      lostId: state.lostId,
      gained: Array.from(state.gained, ([playerId, points]) => ({ playerId, points })),
      scores: this.getResults(state),
    };
  },
};
