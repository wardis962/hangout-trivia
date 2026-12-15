import type { GameModeInfo, PlayerPublic } from "../../shared/types";

export interface ModeResult {
  playerId: string;
  score: number;
}

/**
 * Pluggable game mode. Method syntax (not arrow properties) so that concretely
 * typed handlers can be stored in a `GameModeHandler` registry without `any`.
 * Server-only: may hold secrets such as correct answers.
 */
export interface GameModeHandler<S = unknown, A = unknown> {
  readonly info: GameModeInfo;
  init(players: PlayerPublic[], options: Record<string, unknown>): S;
  handleAction(state: S, playerId: string, action: A, nowMs: number): S;
  tick(state: S, nowMs: number): S;
  isComplete(state: S): boolean;
  getResults(state: S): ModeResult[];
}
