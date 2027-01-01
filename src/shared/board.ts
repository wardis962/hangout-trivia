// Team Match: two teams around one laptop or TV. What the server sends, and what the screen may ask for.
// Never put anything here that gives an answer away before the reveal.

import { RUN_FOR_IT } from "./arena";
import type { Lang } from "./lang";
import { HOW_MUCH } from "./howMuch";
import type { TeamId } from "./teamMatch";
import { THROUGH_THE_ROOF, type RareTier } from "./throughTheRoof";
import { WHERE_IN_JORDAN, type MapId, type Pin } from "./whereInJordan";

export const HOT_POTATO = "hot-potato";

/** The games that work without secret phones, in the order of the board. */
export const BOARD_GAMES = [RUN_FOR_IT, WHERE_IN_JORDAN, HOW_MUCH, THROUGH_THE_ROOF, HOT_POTATO] as const;
export type BoardGameId = (typeof BOARD_GAMES)[number];

export const GAME_NAMES: Record<BoardGameId, string> = {
  [RUN_FOR_IT]: "Run For It!",
  [WHERE_IN_JORDAN]: "Where in Jordan?",
  [HOW_MUCH]: "How Much?",
  [THROUGH_THE_ROOF]: "Through the Roof!",
  [HOT_POTATO]: "Hot Potato",
};

export const TILE_VALUES = [200, 400, 600] as const;
export type TileValue = (typeof TILE_VALUES)[number];
/** Columns of a short game. The server draws them. */
export const SHORT_COLUMNS = 3;

export type ByTeam<T> = Record<TeamId, T>;

/** Each team has one of both, to use on one tile. double: it counts twice for you. pit: win it, and the others lose its value. */
export type Helper = "double" | "pit";
export const HELPERS: readonly Helper[] = ["double", "pit"];

export interface BoardTeam {
  name: string;
  /** Id of a character. */
  character: string;
}

export interface BoardSetup {
  /** Whose question history to use, so this screen gets fresh questions. */
  playerId: string;
  teams: ByTeam<BoardTeam>;
  length: "short" | "full";
  /** Of the questions. English when it is missing. */
  lang?: Lang;
}

export interface TileResult {
  /** Null: nobody got it. */
  winner: TeamId | "tie" | null;
  /** What it did to both scores. The Pit makes one of them negative. */
  points: ByTeam<number>;
}

export interface BoardTile {
  game: BoardGameId;
  value: TileValue;
  /** Null while it can still be picked. */
  result: TileResult | null;
}

interface RoundBase {
  value: TileValue;
  picker: TeamId;
  helper: Helper | null;
  /** Whose turn it is right now. */
  team: TeamId;
  msLeft: number;
  /** Only at the reveal. The scores change when it closes. */
  result: TileResult | null;
}

export interface RunRoundView extends RoundBase {
  game: typeof RUN_FOR_IT;
  /** ready: get set. lock: no way back. drop: the first team was wrong. steal: the others may try. */
  stage: "ready" | "answer" | "lock" | "drop" | "steal" | "reveal";
  prompt: string;
  choices: string[];
  /** Being checked right now. */
  chosen: number | null;
  /** Floors that are gone, and who fell with them. */
  fallen: { choice: number; team: TeamId }[];
  correct: number | null;
}

/** Both teams guess in turn. `handover`: the first one is done, and the second is taking the seat. */
type SecretStage = "ready" | "guess" | "handover" | "reveal";

export interface MapRoundView extends RoundBase {
  game: typeof WHERE_IN_JORDAN;
  stage: SecretStage;
  map: MapId;
  photo: string;
  /** Of the team whose turn it is. */
  pin: Pin | null;
  /** Who has locked in. */
  done: TeamId[];
  answer: (Pin & { name: string; fact: string; credit: string; source: string }) | null;
  /** Empty until the reveal. */
  guesses: { team: TeamId; pin: Pin; km: number }[];
}

export interface NumberRoundView extends RoundBase {
  game: typeof HOW_MUCH;
  stage: SecretStage;
  prompt: string;
  unit: string;
  done: TeamId[];
  answer: { value: number; fact: string; source: string } | null;
  /** Empty until the reveal. */
  guesses: { team: TeamId; value: number; off: number }[];
}

export interface RoofRoundView extends RoundBase {
  game: typeof THROUGH_THE_ROOF;
  stage: "ready" | "answer" | "reveal";
  prompt: string;
  /** Said out loud, so everybody may see them. How rare they are is for the reveal. */
  said: ByTeam<string | null>;
  /** "Did you mean": names close to what the team typed. */
  maybe: string[];
  /** `count` goes up with every try that did not count. */
  rejected: { text: string; reason: "unknown" | "taken"; count: number } | null;
  tiers: ByTeam<RareTier | null> | null;
  /** About the golden answer, if somebody found it. The best answers nobody gave stay secret. */
  goldenFact: string | null;
}

export interface PotatoRoundView extends RoundBase {
  game: typeof HOT_POTATO;
  stage: "ready" | "hold" | "reveal";
  prompt: string;
  /** Goes up with every pass. */
  turn: number;
  /** How dangerous it looks. Never how long is left. */
  heat: 1 | 2 | 3;
  used: string[];
  rejected: { text: string; reason: "unknown" | "used"; count: number } | null;
  /** Who held it at the boom. Null when the teams ran out of answers first. */
  lost: TeamId | null;
}

export type RoundView = RunRoundView | MapRoundView | NumberRoundView | RoofRoundView | PotatoRoundView;

export interface BoardView {
  id: string;
  stage: "board" | "round" | "over";
  teams: ByTeam<BoardTeam>;
  scores: ByTeam<number>;
  /** Who picks next. */
  turn: TeamId;
  columns: BoardGameId[];
  /** Column by column. A tile is picked by its place in this list. */
  tiles: BoardTile[];
  helpers: ByTeam<Helper[]>;
  /** The tile being played, or else the one that was played last. */
  tile: number | null;
  round: RoundView | null;
  paused: boolean;
  /** The last tile can be taken back. */
  canUndo: boolean;
  /** Only when it is over. */
  winner: TeamId | "tie" | null;
}

export type BoardAction =
  | { kind: "pick"; tile: number; helper: Helper | null }
  /** Run For It!: a floor. */
  | { kind: "choose"; choice: number }
  | { kind: "pin"; lat: number; lon: number; lock: boolean }
  /** A number, or an answer in words. */
  | { kind: "say"; text: string }
  /** One of the `maybe` names. */
  | { kind: "mean"; option: number }
  /** Goes on to the next step without waiting: a title card, a handover or a reveal. */
  | { kind: "next" }
  /** Closes the tile without points. A helper used on it comes back. */
  | { kind: "skip" }
  /** Takes back the last tile, with its points. */
  | { kind: "undo" }
  | { kind: "pause"; on: boolean }
  /** Same teams, new board. */
  | { kind: "rematch" };
