// Names and places as text, shared by the captions and the card.
import { msg, useT, type Translate } from "@/lib/i18n";
import type { PodiumPlayer, TeamId } from "@/shared/teamMatch";
import type { Cast } from "./cast";

/** These go through t() where they are shown. */
export const TEAM_NAME: Record<TeamId, string> = { A: msg("Team A"), B: msg("Team B") };
export const TEAM_TEXT: Record<TeamId, string> = { A: "text-team-a", B: "text-team-b" };
export const TEAM_BG: Record<TeamId, string> = { A: "bg-team-a", B: "bg-team-b" };

export function ordinal(place: number): string {
  const last = place % 10;
  const teen = place % 100 > 10 && place % 100 < 14;
  return `${place}${!teen && last === 1 ? "st" : !teen && last === 2 ? "nd" : !teen && last === 3 ? "rd" : "th"}`;
}

export function points(t: Translate, score: number): string {
  const n = score.toLocaleString("en-US");
  return score === 1 ? t("{n} point", { n }) : t("{n} points", { n });
}

/** "Sara", "Sara and Omar", or "4 players": more names than that do not fit on a phone. */
export function Names({ players }: { players: PodiumPlayer[] }) {
  const t = useT();
  if (players.length > 3) return t("{n} players", { n: players.length });
  const [a, b, c] = players.map((p) => <bdi key={p.playerId}>{p.nickname}</bdi>);
  if (c) return t.rich("{a}, {b} and {c}", { a, b, c });
  return b ? t.rich("{a} and {b}", { a, b }) : a;
}

export const winnersOf = (cast: Cast): PodiumPlayer[] => cast.actors.filter((a) => a.role === "first").map((a) => a.player);
