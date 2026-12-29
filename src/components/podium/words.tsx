// Names and places as text, shared by the captions and the card.
import type { PodiumPlayer, TeamId } from "@/shared/teamMatch";
import type { Cast } from "./cast";

export const TEAM_TEXT: Record<TeamId, string> = { A: "text-team-a", B: "text-team-b" };
export const TEAM_BG: Record<TeamId, string> = { A: "bg-team-a", B: "bg-team-b" };

export function ordinal(place: number): string {
  const last = place % 10;
  const teen = place % 100 > 10 && place % 100 < 14;
  return `${place}${!teen && last === 1 ? "st" : !teen && last === 2 ? "nd" : !teen && last === 3 ? "rd" : "th"}`;
}

export const points = (score: number): string => `${score.toLocaleString("en-US")} ${score === 1 ? "point" : "points"}`;

/** "Sara", "Sara and Omar", or "4 players": more names than that do not fit on a phone. */
export function Names({ players }: { players: PodiumPlayer[] }) {
  if (players.length > 3) return <>{players.length} players</>;
  return (
    <>
      {players.map((p, i) => (
        <span key={p.playerId}>
          {i > 0 && (i === players.length - 1 ? " and " : ", ")}
          <bdi>{p.nickname}</bdi>
        </span>
      ))}
    </>
  );
}

export const winnersOf = (cast: Cast): PodiumPlayer[] => cast.actors.filter((a) => a.role === "first").map((a) => a.player);
