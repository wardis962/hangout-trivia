import type { Lang } from "../../shared/lang";
import type { GameModeInfo, GameView, PlayerPosition, PlayerPublic } from "../../shared/types";
import type { Teams } from "../../shared/teamMatch";
import type { Seen } from "../questionHistory";

export interface ModeResult {
  playerId: string;
  score: number;
}

export interface ModeOptions {
  /** Set in a Team Match. Without it everyone plays for themselves. */
  teams?: Teams;
  /** Fewer rounds, for a game that is one of several. */
  short?: boolean;
  /** Of the questions. English when it is missing. */
  lang?: Lang;
}

/** What `mode:next` hands to `handleAction`: this player has seen enough of the reveal. */
export const NEXT = Symbol("next");

/** True once everyone who plays and is online wants to move on. */
export function allWantNext(nextIds: ReadonlySet<string>, playerIds: readonly string[], connectedIds: ReadonlySet<string>): boolean {
  const here = playerIds.filter((id) => connectedIds.has(id));
  return here.length > 0 && here.every((id) => nextIds.has(id));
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
  init(players: PlayerPublic[], options: ModeOptions, nowMs: number, history?: readonly Seen[]): S;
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
  /** The score of a very good game. Coins and MVPs are measured against it, so it has to fit the rounds played. */
  fullScore(state: S): number;
  /** What the best player of this game may call themselves. */
  readonly title: string;
  /** The only thing clients ever see. Must not leak answers before the reveal. */
  getView(state: S, playerId: string, nowMs: number): GameView;
  /** The question on screen now. Modes that have this get it remembered for everyone playing. */
  currentQuestion?(state: S): string;
  /** Is there a question open that this player has not answered yet? Whoever leaves now could be looking it up. */
  isThinking(state: S, playerId: string): boolean;
  /** Only for modes where players walk around in the arena. */
  readonly arena?: ArenaRules<S>;
}

export interface ArenaRules<S = unknown> {
  canMove(state: S, nowMs: number): boolean;
  /** Players to put somewhere else, applied once whenever the state changes. */
  placements(state: S): readonly PlayerPosition[];
}
