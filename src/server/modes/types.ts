import type { GameModeInfo, GameView, PlayerPosition, PlayerPublic } from "../../shared/types";
import type { Seen } from "../questionHistory";

export interface ModeResult {
  playerId: string;
  score: number;
}

/**
 * Pluggable game mode. Method syntax (not arrow properties) so that concretely
 * typed handlers can be stored in a `GameModeHandler` registry without `any`.
 * Server-only: may hold secrets such as correct answers.
 *
 * `handleAction` and `tick` return the same state object when nothing changed,
 * so the room knows when to send new views.
 */
export interface GameModeHandler<S = unknown, A = unknown> {
  readonly info: GameModeInfo;
  /** `history` holds the questions each of these players was shown in earlier matches. */
  init(players: PlayerPublic[], options: Record<string, unknown>, nowMs: number, history?: readonly Seen[]): S;
  handleAction(state: S, playerId: string, action: A, nowMs: number): S;
  /** `positions` is where everyone stands right now, for modes played on foot. */
  tick(
    state: S,
    nowMs: number,
    connectedIds: ReadonlySet<string>,
    positions: ReadonlyMap<string, { x: number; y: number }>,
  ): S;
  isComplete(state: S): boolean;
  getResults(state: S): ModeResult[];
  /** The only thing clients ever see. Must not leak answers before the reveal. */
  getView(state: S, playerId: string, nowMs: number): GameView;
  /** The question on screen now. Modes that have this get it remembered for everyone playing. */
  currentQuestion?(state: S): string;
  /** Only for modes where players walk around in the arena. */
  readonly arena?: ArenaRules<S>;
}

export interface ArenaRules<S = unknown> {
  canMove(state: S, nowMs: number): boolean;
  /** Players to put somewhere else, applied once whenever the state changes. */
  placements(state: S): readonly PlayerPosition[];
}
