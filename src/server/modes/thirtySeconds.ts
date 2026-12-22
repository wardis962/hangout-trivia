import { randomInt } from "node:crypto";
import { ANSWER_MAX_LENGTH, type TeamAction, type TeamId, type TurnEvent } from "../../shared/types";
import { PROMPTS, type ListPrompt } from "../data/thirtySecondsPrompts";
import { matchAnswer } from "./answerMatching";
import type { GameModeHandler } from "./types";

const TURN_MS = Number(process.env.TS_TURN_MS ?? 12_000);
const INTRO_MS = Number(process.env.TS_INTRO_MS ?? 4_000);
const ROUND_END_MS = Number(process.env.TS_ROUND_END_MS ?? 5_000);
const PAUSE_MS = Number(process.env.TS_PAUSE_MS ?? 30_000);
/** An answer sent in the last instant still counts after the trip over the network. */
const GRACE_MS = 300;
const MAX_STRIKES = 3;
const ROUNDS_TO_WIN = 3;
const ROUND_POINTS = 100;

type PerTeam<T> = Readonly<Record<TeamId, T>>;

interface State {
  playerIds: string[];
  /** May shuffle teams and start. Moves on if this player goes offline while teams are picked. */
  leaderId: string;
  stage: "teams" | "intro" | "turn" | "paused" | "roundEnd" | "results";
  deadline: number;
  teams: PerTeam<readonly string[]>;
  prompts: ListPrompt[];
  round: number;
  /** Goes up with every turn, so clients can tell two turns apart. */
  turn: number;
  activeTeam: TeamId;
  /** Whose go it is within each team. Carries over between rounds so everyone gets equal turns. */
  cursor: PerTeam<number>;
  /** Canonical answers already given this round. */
  used: ReadonlySet<string>;
  strikes: PerTeam<number>;
  wins: PerTeam<number>;
  /** How the previous turn ended. */
  last: TurnEvent | null;
  /** The active player's latest answer that was not on the list. */
  rejected: { text: string; count: number } | null;
  /** Null while a round is running, and after a tied round. */
  roundWinner: TeamId | null;
}

const other = (team: TeamId): TeamId => (team === "A" ? "B" : "A");

function shuffled<T>(items: readonly T[]): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (pool.length > 0) out.push(...pool.splice(randomInt(pool.length), 1));
  return out;
}

const promptOf = (state: State): ListPrompt => state.prompts[(state.round - 1) % state.prompts.length];

function memberAt(state: State, team: TeamId): string {
  const members = state.teams[team];
  return members[state.cursor[team] % members.length] ?? "";
}

function parseTeamAction(action: unknown): TeamAction | null {
  if (typeof action !== "object" || action === null) return null;
  const a = action as Record<string, unknown>;
  if (a.kind === "randomize" || a.kind === "start") return { kind: a.kind };
  if (a.kind === "join" && (a.team === "A" || a.team === "B")) return { kind: "join", team: a.team };
  return null;
}

/** Puts everyone who did not pick a side on the smaller team. */
function fillTeams(state: State): PerTeam<readonly string[]> {
  const A = [...state.teams.A];
  const B = [...state.teams.B];
  for (const id of state.playerIds) {
    if (!A.includes(id) && !B.includes(id)) (A.length <= B.length ? A : B).push(id);
  }
  return { A, B };
}

function canStart(state: State): boolean {
  const { A, B } = fillTeams(state);
  return A.length > 0 && B.length > 0;
}

function startRound(state: State, round: number, team: TeamId, nowMs: number): State {
  return {
    ...state,
    stage: "intro",
    deadline: nowMs + INTRO_MS,
    round,
    activeTeam: team,
    used: new Set(),
    strikes: { A: 0, B: 0 },
    last: null,
    rejected: null,
    roundWinner: null,
  };
}

/** The tick skips this player if they turn out to be offline. */
function startTurn(state: State, team: TeamId, nowMs: number): State {
  return {
    ...state,
    stage: "turn",
    activeTeam: team,
    turn: state.turn + 1,
    deadline: nowMs + TURN_MS,
    rejected: null,
  };
}

function endRound(state: State, winner: TeamId | null, nowMs: number): State {
  const wins = winner ? { ...state.wins, [winner]: state.wins[winner] + 1 } : state.wins;
  return { ...state, stage: "roundEnd", deadline: nowMs + ROUND_END_MS, wins, roundWinner: winner, rejected: null };
}

/** Records how the active player's turn ended, then ends the round or hands over to the other team. */
function endTurn(state: State, kind: TurnEvent["kind"], answer: string, nowMs: number): State {
  const team = state.activeTeam;
  const strikes = kind === "accepted" ? state.strikes : { ...state.strikes, [team]: state.strikes[team] + 1 };
  const used = kind === "accepted" ? new Set(state.used).add(answer) : state.used;
  const next: State = {
    ...state,
    strikes,
    used,
    last: { kind, playerId: memberAt(state, team), answer },
    cursor: { ...state.cursor, [team]: state.cursor[team] + 1 },
  };
  if (strikes[team] >= MAX_STRIKES) return endRound(next, other(team), nowMs);
  if (used.size >= promptOf(state).answers.length) {
    // Every answer is gone: fewer strikes wins, a tie is replayed.
    return endRound(next, strikes.A === strikes.B ? null : strikes.A < strikes.B ? "A" : "B", nowMs);
  }
  return startTurn(next, other(team), nowMs);
}

function matchWinner(state: State): TeamId | null {
  return state.wins.A >= ROUNDS_TO_WIN ? "A" : state.wins.B >= ROUNDS_TO_WIN ? "B" : null;
}

export const thirtySeconds: GameModeHandler<State, unknown> = {
  info: {
    id: "thirty-seconds",
    name: "30 Second Challenge",
    description: "Two teams take turns naming things. Repeat an answer or run out of time and it's a strike.",
    supportsTeams: true,
  },

  init(players, _options, nowMs) {
    const playerIds = players.map((p) => p.playerId);
    return {
      playerIds,
      leaderId: players.find((p) => p.isLeader)?.playerId ?? playerIds[0] ?? "",
      stage: "teams",
      deadline: nowMs,
      teams: { A: [], B: [] },
      prompts: shuffled(PROMPTS),
      round: 1,
      turn: 0,
      activeTeam: "A",
      cursor: { A: 0, B: 0 },
      used: new Set(),
      strikes: { A: 0, B: 0 },
      wins: { A: 0, B: 0 },
      last: null,
      rejected: null,
      roundWinner: null,
    };
  },

  handleAction(state, playerId, action, nowMs) {
    if (!state.playerIds.includes(playerId)) return state;

    if (state.stage === "teams") {
      const a = parseTeamAction(action);
      if (!a) return state;
      if (a.kind === "join") {
        if (state.teams[a.team].includes(playerId)) return state;
        const from = other(a.team);
        const teams: PerTeam<readonly string[]> = {
          ...state.teams,
          [a.team]: [...state.teams[a.team], playerId],
          [from]: state.teams[from].filter((id) => id !== playerId),
        };
        return { ...state, teams };
      }
      if (playerId !== state.leaderId) return state;
      if (a.kind === "randomize") {
        const order = shuffled(state.playerIds);
        return {
          ...state,
          teams: { A: order.filter((_, i) => i % 2 === 0), B: order.filter((_, i) => i % 2 === 1) },
        };
      }
      if (!canStart(state)) return state;
      return startRound({ ...state, teams: fillTeams(state) }, 1, randomInt(2) === 0 ? "A" : "B", nowMs);
    }

    if (state.stage !== "turn" || typeof action !== "string") return state;
    if (playerId !== memberAt(state, state.activeTeam) || nowMs > state.deadline + GRACE_MS) return state;
    const text = action.trim().slice(0, ANSWER_MAX_LENGTH);
    if (!text) return state;
    const canonical = matchAnswer(text, promptOf(state).answers, { forgiveLongWords: true });
    // Not on the list: no strike, but the clock keeps running.
    if (!canonical) return { ...state, rejected: { text, count: (state.rejected?.count ?? 0) + 1 } };
    return endTurn(state, state.used.has(canonical) ? "repeat" : "accepted", canonical, nowMs);
  },

  tick(state, nowMs, connectedIds) {
    if (state.stage === "teams") {
      if (connectedIds.has(state.leaderId)) return state;
      // Same choice the room makes when its leader drops: the first connected player.
      const leaderId = state.playerIds.find((id) => connectedIds.has(id));
      return leaderId ? { ...state, leaderId } : state;
    }

    if (state.stage === "intro") {
      return nowMs < state.deadline ? state : startTurn(state, state.activeTeam, nowMs);
    }

    if (state.stage === "turn" || state.stage === "paused") {
      const team = state.activeTeam;
      const activeOnline = connectedIds.has(memberAt(state, team));
      if (state.stage === "turn" && activeOnline) {
        return nowMs < state.deadline + GRACE_MS ? state : endTurn(state, "timeout", "", nowMs);
      }
      // Give the turn to the next teammate who is here.
      const size = state.teams[team].length;
      for (let step = 0; step < size; step++) {
        const at = state.cursor[team] + step;
        if (connectedIds.has(state.teams[team][at % size])) {
          return startTurn({ ...state, cursor: { ...state.cursor, [team]: at } }, team, nowMs);
        }
      }
      if (state.stage === "turn") return { ...state, stage: "paused", deadline: nowMs + PAUSE_MS, rejected: null };
      if (nowMs < state.deadline) return state;
      // The whole team stayed away: they forfeit the match.
      const winner = other(team);
      return { ...state, stage: "results", wins: { A: 0, B: 0, [winner]: ROUNDS_TO_WIN }, roundWinner: winner };
    }

    if (state.stage === "roundEnd" && nowMs >= state.deadline) {
      if (matchWinner(state)) return { ...state, stage: "results" };
      // The losing team starts the next round. After a tie the turn order simply continues.
      const starter = state.roundWinner ? other(state.roundWinner) : other(state.activeTeam);
      return startRound(state, state.round + 1, starter, nowMs);
    }
    return state;
  },

  isComplete: (state) => state.stage === "results",

  getResults: (state) =>
    (["A", "B"] as const)
      .flatMap((team) =>
        state.teams[team].map((playerId) => ({ playerId, score: state.wins[team] * ROUND_POINTS })),
      )
      .sort((a, b) => b.score - a.score),

  getView(state, playerId, nowMs) {
    const playing = state.stage === "turn" || state.stage === "intro" || state.stage === "paused";
    const timed = state.stage !== "teams" && state.stage !== "results";
    return {
      modeId: "thirty-seconds",
      stage: state.stage,
      round: state.round,
      turn: state.turn,
      prompt: state.stage === "teams" ? "" : promptOf(state).prompt,
      msLeft: timed ? Math.max(0, state.deadline - nowMs) : 0,
      teams: { A: [...state.teams.A], B: [...state.teams.B] },
      strikes: state.strikes,
      maxStrikes: MAX_STRIKES,
      wins: state.wins,
      roundsToWin: ROUNDS_TO_WIN,
      activeTeam: state.activeTeam,
      activeId: playing ? memberAt(state, state.activeTeam) : null,
      nextId: playing ? memberAt(state, other(state.activeTeam)) : null,
      last: state.last,
      rejected: state.rejected,
      roundWinner: state.roundWinner,
      matchWinner: state.stage === "results" ? matchWinner(state) : null,
      canManage: state.stage === "teams" && playerId === state.leaderId,
      canStart: state.stage === "teams" && canStart(state),
      scores: this.getResults(state),
    };
  },
};
