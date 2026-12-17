import type { GameModeInfo, GameView, PlayerPublic } from "../../shared/types";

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
  init(players: PlayerPublic[], options: Record<string, unknown>, nowMs: number): S;
  handleAction(state: S, playerId: string, action: A, nowMs: number): S;
  tick(state: S, nowMs: number, connectedIds: ReadonlySet<string>): S;
  isComplete(state: S): boolean;
  getResults(state: S): ModeResult[];
  /** The only thing clients ever see. Must not leak answers before the reveal. */
  getView(state: S, playerId: string, nowMs: number): GameView;
}
