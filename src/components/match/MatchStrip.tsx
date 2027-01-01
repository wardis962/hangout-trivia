"use client";

import { useT } from "@/lib/i18n";
import { TEAM_IDS, teamOf, type MatchView } from "@/shared/teamMatch";
import { Stars, TEAM_LOOK } from "./matchArt";

/**
 * The score of the match, above the game that is on. My own team is the filled one.
 * Wide screens have room for it in the bar at the top, so there it takes nothing from the game.
 */
export default function MatchStrip({ match, playerId }: { match: MatchView; playerId: string }) {
  const t = useT();
  const mine = teamOf(match.teams, playerId);
  const [a, b] = TEAM_IDS.map((team) => (
    <span
      key={team}
      className={`flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-full px-2.5 whitespace-nowrap ${team === "B" ? "flex-row-reverse" : ""} ${
        mine === team ? TEAM_LOOK[team].solid : TEAM_LOOK[team].text
      }`}
    >
      {t(TEAM_LOOK[team].name)}
      {mine === team && <span className="rounded-md bg-night/80 px-1.5 text-[0.65rem] leading-4 text-cream">{t("You")}</span>}
      <span className={team === "A" ? "ms-auto" : "me-auto"}><Stars wins={match.wins[team]} className="h-[1.1rem] w-[1.1rem]" /></span>
    </span>
  ));
  return (
    <div className="pointer-events-none z-30 mx-3 mb-1.5 flex h-7 shrink-0 items-center rounded-full bg-night-2/90 text-xs font-extrabold sm:absolute sm:top-[max(1rem,calc(env(safe-area-inset-top)+0.25rem))] sm:left-1/2 sm:mx-0 sm:mb-0 sm:h-9 sm:w-[23rem] sm:-translate-x-1/2 sm:text-sm">
      {a}
      <span className="shrink-0 px-2 text-cream">{t("Game {n}", { n: match.games.length + 1 })}</span>
      {b}
    </div>
  );
}
