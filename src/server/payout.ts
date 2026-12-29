// Turns points into coins, and results into a podium. Pure: the room decides when.
import type { PlayerPublic } from "../shared/types";
import { TEAM_IDS, type CoinBreakdown, type MatchGame, type PodiumPlayer, type TeamId, type Teams } from "../shared/teamMatch";
import type { ModeResult } from "./modes/types";

// Kept low on purpose: something nice from the wardrobe should take a good few wins.
export const FINISH_COINS = 5;
export const MAX_PERFORMANCE_COINS = 20;
export const WIN_COINS = 10;
export const MATCH_WIN_COINS = 20;
export const MVP_COINS = 5;

export const noCoins = (): CoinBreakdown => ({ finished: 0, performance: 0, wins: 0, bonus: 0 });
export const totalCoins = (c: CoinBreakdown): number => c.finished + c.performance + c.wins + c.bonus;

/** How well someone played, 0 to 1. Games score very differently, so each says what a full score is. */
export function performanceOf(score: number, fullScore: number): number {
  return fullScore > 0 ? Math.min(1, Math.max(0, score / fullScore)) : 0;
}

/** Everyone on the best score, if there was anybody to beat and anything to win. */
export function soloWinners(results: readonly ModeResult[]): string[] {
  const best = Math.max(0, ...results.map((r) => r.score));
  return results.length > 1 && best > 0 ? results.filter((r) => r.score === best).map((r) => r.playerId) : [];
}

export function gameCoins(results: readonly ModeResult[], fullScore: number, winnerIds: readonly string[]): Map<string, CoinBreakdown> {
  return new Map(
    results.map(({ playerId, score }) => [
      playerId,
      {
        finished: FINISH_COINS,
        performance: Math.round(performanceOf(score, fullScore) * MAX_PERFORMANCE_COINS),
        wins: winnerIds.includes(playerId) ? WIN_COINS : 0,
        bonus: 0,
      },
    ]),
  );
}

/** Whole numbers, because that is what people see: 71 against 71 is a tie, whatever the decimals say. */
export function teamAverages(results: readonly ModeResult[], teams: Teams): Record<TeamId, number> {
  const average = (team: TeamId): number => {
    const scores = results.filter((r) => teams[team].includes(r.playerId)).map((r) => r.score);
    return scores.length === 0 ? 0 : Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
  };
  return { A: average("A"), B: average("B") };
}

export function judgeGame(modeId: string, title: string, results: readonly ModeResult[], teams: Teams): MatchGame {
  const average = teamAverages(results, teams);
  const top = [...results].sort((a, b) => b.score - a.score)[0];
  return {
    modeId,
    average,
    winner: average.A === average.B ? null : average.A > average.B ? "A" : "B",
    best: top && top.score > 0 ? { playerId: top.playerId, title } : null,
  };
}

/** The best of the winning team over the whole match. The first one listed wins a tie. */
export function pickMvp(winner: TeamId | null, teams: Teams, performance: ReadonlyMap<string, number>): string | null {
  if (!winner) return null;
  let mvp: string | null = null;
  for (const id of teams[winner]) {
    const mine = performance.get(id) ?? 0;
    if (mine > (mvp ? performance.get(mvp) ?? 0 : 0)) mvp = id;
  }
  return mvp;
}

type Person = Pick<PlayerPublic, "playerId" | "nickname" | "equipped">;

export function soloPodium(
  people: readonly Person[],
  results: readonly ModeResult[],
  title: string,
  coins: ReadonlyMap<string, CoinBreakdown>,
): PodiumPlayer[] {
  const best = soloWinners(results);
  return people
    .flatMap((p) => {
      const score = results.find((r) => r.playerId === p.playerId)?.score;
      if (score === undefined) return [];
      return [{
        playerId: p.playerId,
        nickname: p.nickname,
        equipped: p.equipped,
        place: 1 + results.filter((r) => r.score > score).length,
        score,
        team: null,
        mvp: false,
        titles: best.includes(p.playerId) ? [title] : [],
        coins: coins.get(p.playerId) ?? noCoins(),
      }];
    })
    .sort((a, b) => a.place - b.place);
}

export function matchPodium(
  people: readonly Person[],
  teams: Teams,
  winner: TeamId | null,
  mvpId: string | null,
  games: readonly MatchGame[],
  performance: ReadonlyMap<string, number>,
  coins: ReadonlyMap<string, CoinBreakdown>,
): PodiumPlayer[] {
  return TEAM_IDS.flatMap((team) =>
    people
      .filter((p) => teams[team].includes(p.playerId))
      .map((p) => ({
        playerId: p.playerId,
        nickname: p.nickname,
        equipped: p.equipped,
        place: winner === null || winner === team ? 1 : 2,
        score: Math.round(((performance.get(p.playerId) ?? 0) / Math.max(1, games.length)) * 100),
        team,
        mvp: p.playerId === mvpId,
        titles: games.flatMap((g) => (g.best?.playerId === p.playerId ? [g.best.title] : [])),
        coins: coins.get(p.playerId) ?? noCoins(),
      })),
  ).sort((a, b) => a.place - b.place || Number(b.mvp) - Number(a.mvp) || b.score - a.score);
}
