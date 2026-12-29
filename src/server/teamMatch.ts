// The rules around the games of a Team Match: who is on which team, what is played next, and who has won.
import { TEAM_IDS, WINS_NEEDED, otherTeam, type CoinBreakdown, type MatchGame, type TeamId, type Teams } from "../shared/teamMatch";
import { shuffled } from "./shuffle";

/** Time to read the scores and see what is next. */
export const INTERMISSION_MS = Number(process.env.TM_INTERMISSION_MS ?? 9_000);
/** Level games can stretch a match. After this many, whoever is ahead takes it. */
const MAX_GAMES = 5;
/** Tests can fix the games and their order. */
const FIXED_MODES = process.env.TM_MODES?.split(",");

export interface Match {
  teams: Teams;
  wins: Record<TeamId, number>;
  games: MatchGame[];
  /** On now, or up next. */
  modeId: string | null;
  startsAt: number;
  /** Per player, added up over the games: each is worth 0 to 1. */
  performance: Map<string, number>;
  coins: Map<string, CoinBreakdown>;
}

export function newMatch(teams: Teams): Match {
  return { teams, wins: { A: 0, B: 0 }, games: [], modeId: null, startsAt: 0, performance: new Map(), coins: new Map() };
}

export function shuffledTeams(playerIds: readonly string[]): Teams {
  const order = shuffled(playerIds);
  return { A: order.filter((_, i) => i % 2 === 0), B: order.filter((_, i) => i % 2 === 1) };
}

/** Last time's teams, without the people who left. New people go to the smaller team. */
export function refreshedTeams(before: Teams | null, playerIds: readonly string[]): Teams {
  if (!before) return shuffledTeams(playerIds);
  const teams: Teams = { A: before.A.filter((id) => playerIds.includes(id)), B: before.B.filter((id) => playerIds.includes(id)) };
  for (const id of playerIds) {
    if (!teams.A.includes(id) && !teams.B.includes(id)) (teams.A.length <= teams.B.length ? teams.A : teams.B).push(id);
  }
  return teams;
}

/** Moves (or removes, with null) one player. */
export function withTeam(teams: Teams, playerId: string, team: TeamId | null): Teams {
  const next: Teams = { A: teams.A.filter((id) => id !== playerId), B: teams.B.filter((id) => id !== playerId) };
  if (team) next[team].push(playerId);
  return next;
}

/** A game nobody has played yet this match. If all are used up, anything but the last one. */
export function pickNextMode(modeIds: readonly string[], games: readonly MatchGame[]): string {
  if (FIXED_MODES) return FIXED_MODES[games.length % FIXED_MODES.length];
  const played = games.map((g) => g.modeId);
  const fresh = modeIds.filter((id) => !played.includes(id));
  return shuffled(fresh.length > 0 ? fresh : modeIds.filter((id) => id !== played[played.length - 1]))[0];
}

/** Null while the match is still open. A draw has no winner. */
export function matchVerdict({ teams, wins, games }: Match): { winner: TeamId | null } | null {
  const gone = TEAM_IDS.find((team) => teams[team].length === 0);
  if (gone) return { winner: teams[otherTeam(gone)].length > 0 ? otherTeam(gone) : null };
  const champion = TEAM_IDS.find((team) => wins[team] >= WINS_NEEDED);
  if (champion) return { winner: champion };
  if (games.length < MAX_GAMES) return null;
  return { winner: wins.A === wins.B ? null : wins.A > wins.B ? "A" : "B" };
}
