// Team Match: two teams, a different game every time, first to WINS_NEEDED games.
// Shared by the server (rules) and the client (screens).
import type { Equipped } from "./cosmetics";

export type TeamId = "A" | "B";
export const TEAM_IDS: readonly TeamId[] = ["A", "B"];
export type Teams = Record<TeamId, string[]>;

export const WINS_NEEDED = 2;

export const otherTeam = (team: TeamId): TeamId => (team === "A" ? "B" : "A");

export function teamOf(teams: Readonly<Record<TeamId, readonly string[]>>, playerId: string): TeamId | null {
  return TEAM_IDS.find((team) => teams[team].includes(playerId)) ?? null;
}

/** One finished game of a match. */
export interface MatchGame {
  modeId: string;
  /** Average points per player, so a bigger team has no advantage. */
  average: Record<TeamId, number>;
  /** Null when the averages were level: nobody gets the game. */
  winner: TeamId | null;
  /** The best player of either team, and the title that goes with it. */
  best: { playerId: string; title: string } | null;
}

export interface MatchView {
  teams: Teams;
  wins: Record<TeamId, number>;
  games: MatchGame[];
  /** The game that is on now, or about to start. Null while teams are picked. */
  modeId: string | null;
  /** INTERMISSION only: time until the next game starts, when this state was sent. */
  msLeft: number;
}

export interface CoinBreakdown {
  finished: number;
  performance: number;
  wins: number;
  /** Winning a match, and being its MVP. */
  bonus: number;
}

export interface PodiumPlayer {
  playerId: string;
  /** A copy, so somebody who leaves early still stands on the podium. */
  nickname: string;
  equipped: Equipped;
  /** 1 is first. The same score is the same place. In a match: 1 for the winning team, 2 for the other. */
  place: number;
  /** Points in a single game. In a match: average performance over its games, 0 to 100. */
  score: number;
  team: TeamId | null;
  mvp: boolean;
  /** Like "Human GPS". Often empty. */
  titles: string[];
  coins: CoinBreakdown;
}

/** Everything the final show needs. */
export interface PodiumView {
  /** Different for every show. */
  id: string;
  /** Null after a match. */
  modeId: string | null;
  /** Best first. */
  players: PodiumPlayer[];
  /** Null after a single game, and after a drawn match. */
  winner: TeamId | null;
  wins: Record<TeamId, number> | null;
}
