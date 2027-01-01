// Shared contracts imported by both the Next.js client and the Socket.io server.
// Never put server-only data (e.g. correctIndex, validAnswers) in these types.

import type { AccountResult, AccountView, Login } from "./account";
import type { RUN_FOR_IT } from "./arena";
import type { BoardAction, BoardSetup, BoardView } from "./board";
import type { CosmeticKind, Equipped } from "./cosmetics";
import type { Lang } from "./lang";
import type { Ball, Kick } from "./ball";
import type { Slap } from "./slap";
import type { TowerDrop, TowerView } from "./tower";
import type { MatchView, PodiumView, TeamId } from "./teamMatch";
import type { RareTier, THROUGH_THE_ROOF } from "./throughTheRoof";
import type { MapId, Pin, WHERE_IN_JORDAN } from "./whereInJordan";

/**
 * One game: LOBBY -> MODE_SELECT -> MODE_ACTIVE -> PODIUM.
 * Team Match: LOBBY -> MODE_SELECT -> TEAMS -> (INTERMISSION -> MODE_ACTIVE, once per game) -> PODIUM.
 */
export type RoomPhase = "LOBBY" | "MODE_SELECT" | "TEAMS" | "INTERMISSION" | "MODE_ACTIVE" | "PODIUM";

/** 4 uppercase letters, e.g. "KQRT". */
export type RoomCode = string;

export const ROOM_CODE_LENGTH = 4;
export const NICKNAME_MAX_LENGTH = 16;
export const MAX_PLAYERS_PER_ROOM = 12;

/**
 * away: the game is not on their screen, but they are still connected.
 * cheating: they left in the middle of a question they had not answered yet. Stays until the next question.
 */
export type Attention = "here" | "away" | "cheating";

export interface PlayerPublic {
  playerId: string;
  nickname: string;
  isLeader: boolean;
  ready: boolean;
  connected: boolean;
  attention: Attention;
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
}

export interface RoomState {
  code: RoomCode;
  /** Everybody plays in the same one. The leader picks it. */
  lang: Lang;
  phase: RoomPhase;
  leaderId: string;
  players: PlayerPublic[];
  availableModes: GameModeInfo[];
  selectedModeId: string | null;
  /** Null outside a Team Match. */
  match: MatchView | null;
  /** Only in PODIUM. */
  podium: PodiumView | null;
  /** Coins of the latest games. The server has already put them on everybody's account. */
  payouts: Payout[];
}

export interface Payout {
  id: string;
  /** By player id. */
  coins: Record<string, number>;
  /** Who this counts as a win for, toward the rewards. Empty for a single game of a Team Match. */
  winners: string[];
  mvp: string | null;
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

/** An answer that did not count. The potato stays where it is. */
export interface PotatoReject {
  text: string;
  reason: "unknown" | "used";
  /** Goes up with every wrong try of this turn. */
  count: number;
}

export interface HotPotatoView {
  modeId: "hot-potato";
  /** ready: read the prompt. hold: the fuse burns. boom: it went off. */
  stage: "ready" | "hold" | "boom" | "results";
  round: number;
  totalRounds: number;
  prompt: string;
  /** Changes every time the potato does. */
  turn: number;
  holderId: string | null;
  nextId: string | null;
  /** How dangerous it looks. Never says how long is left: only the server knows. */
  heat: 1 | 2 | 3;
  /** How the potato got to its holder. "skipped": the one before went offline. */
  last: { playerId: string; answer: string; kind: "passed" | "skipped" } | null;
  rejected: PotatoReject | null;
  /** Answers already given this round, newest last. */
  used: string[];
  /** Who was holding it at the boom. */
  lostId: string | null;
  /** What everyone earned this round. Empty until the boom. */
  gained: { playerId: string; points: number }[];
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

export interface WhereInJordanView {
  modeId: typeof WHERE_IN_JORDAN;
  stage: "guess" | "reveal" | "results";
  round: number;
  totalRounds: number;
  map: MapId;
  photo: string;
  msLeft: number;
  /** Only your own: nobody sees where the others are until the reveal. */
  myPin: Pin | null;
  lockedIds: string[];
  /** Null until the reveal. */
  answer: (Pin & { name: string; fact: string; credit: string; source: string }) | null;
  /** Closest first. Empty until the reveal. */
  guesses: { playerId: string; pin: Pin; km: number; points: number; closest: boolean }[];
  /** Who has seen enough of the reveal. Once that is everyone, the game moves on. */
  nextIds: string[];
  scores: { playerId: string; score: number }[];
}

/** Moves your pin. With `lock` it stays there until the reveal. */
export interface PinAction extends Pin {
  lock: boolean;
}

/** One line on the voting list. Everything that shows who wrote or chose it stays empty until the reveal. */
export interface BluffOption {
  text: string;
  /** You wrote this one, so you cannot vote for it. */
  mine: boolean;
  authorIds: string[];
  voterIds: string[];
}

export interface BluffView {
  modeId: "bluff";
  stage: "write" | "vote" | "reveal" | "results";
  round: number;
  totalRounds: number;
  /** The gap is written as "____". */
  prompt: string;
  msLeft: number;
  myLie: string | null;
  /** You typed the real answer. Write something else, and tell nobody. */
  tooTrue: boolean;
  /** Who has written (write) or voted (vote). */
  doneIds: string[];
  /** Empty while writing. The order stays the same for the whole round. */
  options: BluffOption[];
  /** Index in `options`. */
  myVote: number | null;
  /** Index of the truth. Null until the reveal has opened all the lies, like everything below. */
  truth: number | null;
  fact: string | null;
  /** What everyone earned this round. Empty until the truth is out. */
  gained: { playerId: string; points: number }[];
  /** Who has seen enough of the reveal. Once that is everyone, the game moves on. */
  nextIds: string[];
  scores: { playerId: string; score: number }[];
}

export interface HowMuchView {
  modeId: "how-much";
  stage: "guess" | "reveal" | "results";
  round: number;
  totalRounds: number;
  prompt: string;
  /** Written after the number, like "meters". Empty for years. */
  unit: string;
  msLeft: number;
  /** Only your own: nobody sees what the others wrote until the reveal. */
  myGuess: number | null;
  doneIds: string[];
  /** Null until the reveal. */
  answer: { value: number; fade: number; fact: string; source: string } | null;
  /** Closest first. Empty until the reveal. */
  guesses: { playerId: string; value: number; points: number; closest: boolean; exact: boolean }[];
  /** Who has seen enough of the reveal. Once that is everyone, the game moves on. */
  nextIds: string[];
  scores: { playerId: string; score: number }[];
}

export interface ThroughTheRoofView {
  modeId: typeof THROUGH_THE_ROOF;
  /** launch: the sofa goes off, and everybody sees how rare their answer was. */
  stage: "answer" | "launch" | "results";
  round: number;
  totalRounds: number;
  prompt: string;
  msLeft: number;
  /** Only your own, and not how rare it is. `corrected`: we fixed the spelling. */
  myAnswer: { name: string; corrected: boolean } | null;
  /** Your last try that did not count. With `options` it means "did you mean", without it is not on the list. */
  myTry: { text: string; options: string[]; count: number } | null;
  doneIds: string[];
  /** Highest first. Empty until the launch, like everything below. */
  jumps: { playerId: string; answer: string; tier: RareTier | null; points: number }[];
  /** About the golden answer, if somebody found it. The best answers nobody gave stay secret. */
  goldenFact: string | null;
  /** Who has seen enough of the reveal. Once that is everyone, the game moves on. */
  nextIds: string[];
  scores: { playerId: string; score: number }[];
}

export type GameView = NoDuplicatesView | HotPotatoView | RunForItView | WhereInJordanView | BluffView | HowMuchView | ThroughTheRoofView;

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
  | "UNKNOWN_MODE"
  | "TEAM_EMPTY";

export type Ack<T> = { ok: true; data: T } | { ok: false; error: RoomError };

export interface CreateRoomPayload {
  playerId: string;
  nickname: string;
  /** English when it is missing. */
  lang?: Lang;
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
  /** The game went off the screen (another app or tab), or came back. */
  "player:away": (payload: { away: boolean }) => void;
  "player:ready": (payload: { ready: boolean }) => void;
  /** In the lobby, or in a mode played on foot. The server clamps to the room and limits speed. */
  "player:move": (payload: { x: number; y: number }) => void;
  /** Only what they own. */
  "player:equip": (payload: Equipped) => void;
  "account:buy": (payload: { kind: CosmeticKind; id: string }, ack: (result: AccountResult) => void) => void;
  /** Gives this account a username and a PIN, or a new PIN. */
  "account:save": (payload: Login, ack: (result: AccountResult) => void) => void;
  /** Moves this device to another account. The server then ends the connection, and the next one is as that player. */
  "account:login": (payload: Login, ack: (result: AccountResult) => void) => void;
  "account:logout": (ack: (result: AccountResult) => void) => void;
  /** Lounge only. Too soon after the last one, it is ignored. */
  "player:slap": (payload: { targetId: string }) => void;
  /** `soft`: it rolled against me. */
  "player:kick": (payload: { angle: number; soft: boolean }) => void;
  "ball:where": (ack: (ball: Ball) => void) => void;
  /** Tower: sit down at the table, or get up again. Only in the lounge. */
  "tower:join": () => void;
  "tower:leave": () => void;
  /** Anybody who sits there may start it. */
  "tower:start": () => void;
  /** False: it did not count. */
  "tower:drop": (payload: TowerDrop, ack: (counted: boolean) => void) => void;
  /** Any time but in the middle of a game. */
  "leader:setLang": (payload: { lang: Lang }, ack: (result: Ack<null>) => void) => void;
  /** LOBBY -> MODE_SELECT. Leader only; all other connected players must be ready. */
  "leader:openModeSelect": (ack: (result: Ack<null>) => void) => void;
  "leader:selectMode": (
    payload: { modeId: string },
    ack: (result: Ack<null>) => void,
  ) => void;
  /** MODE_SELECT -> MODE_ACTIVE with the selected mode. */
  "leader:startMode": (ack: (result: Ack<null>) => void) => void;
  /** MODE_SELECT -> TEAMS. Leader only, like everything about a Team Match. */
  "leader:openTeams": (ack: (result: Ack<null>) => void) => void;
  "leader:setTeam": (payload: { playerId: string; team: TeamId }, ack: (result: Ack<null>) => void) => void;
  "leader:shuffleTeams": (ack: (result: Ack<null>) => void) => void;
  /** TEAMS -> INTERMISSION. Both teams need somebody. */
  "leader:startMatch": (ack: (result: Ack<null>) => void) => void;
  /** Starts the next game of a match without waiting. */
  "leader:nextGame": (ack: (result: Ack<null>) => void) => void;
  /** Ends or leaves a game and returns everyone to the lobby. */
  "leader:backToLobby": (ack: (result: Ack<null>) => void) => void;
  "mode:answer": (payload: { text: string }, ack: (result: Ack<null>) => void) => void;
  "mode:judge": (payload: JudgeAction, ack: (result: Ack<null>) => void) => void;
  "mode:pin": (payload: PinAction, ack: (result: Ack<null>) => void) => void;
  /** Picks a line from the list, by its index. */
  "mode:vote": (payload: { option: number }, ack: (result: Ack<null>) => void) => void;
  /** "I have seen enough of this reveal." */
  "mode:next": (ack: (result: Ack<null>) => void) => void;
  /** Team Match on one screen. It has no room: the screen that started the board plays it. */
  "board:start": (payload: BoardSetup, ack: (result: Ack<BoardView>) => void) => void;
  /** Goes on with a board after a refresh or a lost connection. */
  "board:open": (payload: { boardId: string }, ack: (result: Ack<BoardView>) => void) => void;
  "board:act": (payload: BoardAction, ack: (result: Ack<null>) => void) => void;
}

export interface ServerToClientEvents {
  /** First thing on every connection. Null: no account, because there is no name yet or the database is away. */
  "account:hello": (account: AccountView | null) => void;
  /** Coins, items or names changed. Before the room:state that shows why. */
  "account:state": (account: AccountView) => void;
  /** Full snapshot, sent to everyone in the room on every change. */
  "room:state": (state: RoomState) => void;
  "mode:state": (view: GameView) => void;
  /** Lightweight position updates at ~12 Hz while someone is moving. */
  "lobby:positions": (positions: PlayerPosition[]) => void;
  "lobby:slap": (slap: Slap) => void;
  "lobby:ball": (kick: Kick) => void;
  /** Null when nobody sits there. */
  "tower:state": (view: TowerView | null) => void;
  "board:state": (view: BoardView) => void;
}

export type InterServerEvents = Record<string, never>;

export interface SocketData {
  /** Hash of the device's secret. */
  device: string | null;
  /** Who they really are. `playerId` below is only set inside a room. */
  accountId: string | null;
  playerId: string | null;
  roomCode: RoomCode | null;
}
