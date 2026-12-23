// Shared contracts imported by both the Next.js client and the Socket.io server.
// Never put server-only data (e.g. correctIndex, validAnswers) in these types.

import type { RUN_FOR_IT } from "./arena";
import type { Equipped } from "./cosmetics";

export type RoomPhase = "LOBBY" | "MODE_SELECT" | "MODE_ACTIVE" | "PODIUM";

/** 4 uppercase letters, e.g. "KQRT". */
export type RoomCode = string;

export const ROOM_CODE_LENGTH = 4;
export const NICKNAME_MAX_LENGTH = 16;
export const MAX_PLAYERS_PER_ROOM = 12;

export interface PlayerPublic {
  playerId: string;
  nickname: string;
  isLeader: boolean;
  ready: boolean;
  connected: boolean;
  x: number;
  y: number;
  equipped: Equipped;
}

export interface PlayerPosition {
  playerId: string;
  x: number;
  y: number;
}

export interface GameModeInfo {
  id: string;
  name: string;
  description: string;
  supportsTeams: boolean;
}

export interface RoomState {
  code: RoomCode;
  phase: RoomPhase;
  leaderId: string;
  players: PlayerPublic[];
  availableModes: GameModeInfo[];
  selectedModeId: string | null;
}

export type AnswerOutcome = "unique" | "duplicate" | "invalid" | "blank";

export interface RevealedAnswer {
  playerId: string;
  answer: string;
  outcome: AnswerOutcome;
  points: number;
}

export interface JudgeEntry {
  playerId: string;
  answer: string;
  rejected: boolean;
  /** True when the question has an answer list and this answer is not on it. */
  unlisted: boolean;
  /** How many other accepted answers this one matches. */
  sameCount: number;
}

/** Leader only. "toggle" rejects or restores one answer, "done" ends judging early. */
export type JudgeAction = { kind: "toggle"; playerId: string } | { kind: "done" };

/** What one player is allowed to see. Built per player on the server. */
export interface NoDuplicatesView {
  modeId: "no-duplicates";
  stage: "answering" | "judging" | "reveal" | "results";
  round: number;
  totalRounds: number;
  prompt: string;
  /** Time left in the current stage when this view was sent. */
  msLeft: number;
  submittedIds: string[];
  myAnswer: string | null;
  /** Only filled while judging: every answer, so the leader can reject the ones that do not fit. */
  judge: JudgeEntry[];
  /** Empty until the reveal. */
  reveal: RevealedAnswer[];
  scores: { playerId: string; score: number }[];
}

export type TeamId = "A" | "B";

/** Anyone can join a side. Only the leader can randomize or start. */
export type TeamAction = { kind: "join"; team: TeamId } | { kind: "randomize" } | { kind: "start" };

/** How a turn ended. "repeat" and "timeout" are strikes. */
export interface TurnEvent {
  kind: "accepted" | "repeat" | "timeout";
  playerId: string;
  /** Corrected spelling of the answer, empty for a timeout. */
  answer: string;
}

export interface ThirtySecondsView {
  modeId: "thirty-seconds";
  stage: "teams" | "intro" | "turn" | "paused" | "roundEnd" | "results";
  round: number;
  /** Changes with every turn. */
  turn: number;
  /** Empty while teams are being picked. */
  prompt: string;
  msLeft: number;
  teams: Record<TeamId, string[]>;
  strikes: Record<TeamId, number>;
  maxStrikes: number;
  wins: Record<TeamId, number>;
  roundsToWin: number;
  activeTeam: TeamId;
  activeId: string | null;
  nextId: string | null;
  last: TurnEvent | null;
  /** The active player's latest answer that was not on the list. */
  rejected: { text: string; count: number } | null;
  /** Null after a tied round. */
  roundWinner: TeamId | null;
  matchWinner: TeamId | null;
  canManage: boolean;
  canStart: boolean;
  scores: { playerId: string; score: number }[];
}

export interface RunForItView {
  modeId: typeof RUN_FOR_IT;
  /** ready: read the question. run: answers are out. lock: nobody moves. drop: wrong floors fall. */
  stage: "ready" | "run" | "lock" | "drop" | "results";
  round: number;
  prompt: string;
  /** One per zone, in zone order. Empty until the run starts. */
  answers: string[];
  msLeft: number;
  /** The right zone. Null until the floor drops. */
  correct: number | null;
  /** By player id. 0 is out. */
  lives: Record<string, number>;
  maxLives: number;
  fell: string[];
  /** Everyone left was wrong, so nobody lost a life. */
  spared: boolean;
  /** Players who were just put somewhere new. */
  respawns: PlayerPosition[];
  scores: { playerId: string; score: number }[];
}

export type GameView = NoDuplicatesView | ThirtySecondsView | RunForItView;

export const ANSWER_MAX_LENGTH = 40;

export type RoomError =
  | "ROOM_NOT_FOUND"
  | "ROOM_FULL"
  | "NICKNAME_INVALID"
  | "INVALID_REQUEST"
  | "NOT_IN_ROOM"
  | "NOT_LEADER"
  | "BAD_PHASE"
  | "PLAYERS_NOT_READY"
  | "UNKNOWN_MODE";

export type Ack<T> = { ok: true; data: T } | { ok: false; error: RoomError };

export interface CreateRoomPayload {
  playerId: string;
  nickname: string;
}

export interface JoinRoomPayload {
  code: RoomCode;
  playerId: string;
  nickname: string;
}

export interface ClientToServerEvents {
  "room:create": (
    payload: CreateRoomPayload,
    ack: (result: Ack<{ code: RoomCode }>) => void,
  ) => void;
  /** Also used to re-attach after a refresh or reconnect (same playerId). */
  "room:join": (
    payload: JoinRoomPayload,
    ack: (result: Ack<{ code: RoomCode }>) => void,
  ) => void;
  "room:leave": () => void;
  "player:ready": (payload: { ready: boolean }) => void;
  /** In the lobby, or in a mode played on foot. The server clamps to the room and limits speed. */
  "player:move": (payload: { x: number; y: number }) => void;
  "player:equip": (payload: Equipped) => void;
  /** LOBBY -> MODE_SELECT. Leader only; all other connected players must be ready. */
  "leader:openModeSelect": (ack: (result: Ack<null>) => void) => void;
  /** Placeholder in Milestone 1: records the choice; starting the mode comes in Milestone 3. */
  "leader:selectMode": (
    payload: { modeId: string },
    ack: (result: Ack<null>) => void,
  ) => void;
  /** MODE_SELECT -> MODE_ACTIVE with the selected mode. */
  "leader:startMode": (ack: (result: Ack<null>) => void) => void;
  /** Ends or leaves a game and returns everyone to the lobby. */
  "leader:backToLobby": (ack: (result: Ack<null>) => void) => void;
  "mode:answer": (payload: { text: string }, ack: (result: Ack<null>) => void) => void;
  "mode:judge": (payload: JudgeAction, ack: (result: Ack<null>) => void) => void;
  "mode:team": (payload: TeamAction, ack: (result: Ack<null>) => void) => void;
}

export interface ServerToClientEvents {
  /** Full snapshot, sent to everyone in the room on every change. */
  "room:state": (state: RoomState) => void;
  "mode:state": (view: GameView) => void;
  /** Lightweight position updates at ~12 Hz while someone is moving. */
  "lobby:positions": (positions: PlayerPosition[]) => void;
}

export type InterServerEvents = Record<string, never>;

export interface SocketData {
  playerId: string | null;
  roomCode: RoomCode | null;
}
