// What the screens of a Team Match share: team colors, buddies, stars and the drawings.
import { msg, useT } from "@/lib/i18n";
import { findColor } from "@/shared/cosmetics";
import type { PlayerPublic } from "@/shared/types";
import { WINS_NEEDED, type TeamId } from "@/shared/teamMatch";
import { ItemIcon } from "@/components/lobby/WardrobeArt";
import { CREAM, Cushion, EMBER, INK, LEAF, LILAC, TEAM_A, TEAM_B } from "@/components/modes/artKit";

/** Whole class names, so Tailwind can find them. The name goes through t() where it is shown. */
export const TEAM_LOOK: Record<TeamId, { name: string; text: string; solid: string; soft: string }> = {
  A: { name: msg("Team A"), text: "text-team-a", solid: "bg-team-a text-night", soft: "bg-team-a/15 ring-team-a/55" },
  B: { name: msg("Team B"), text: "text-team-b", solid: "bg-team-b text-night", soft: "bg-team-b/15 ring-team-b/55" },
};

/** Dimmed while the player is offline. */
export function Buddy({ player, className }: { player: PlayerPublic; className: string }) {
  return (
    <ItemIcon
      kind="character"
      id={player.equipped.character}
      color={findColor(player.equipped.color)?.hex ?? "#ff8a2b"}
      className={`shrink-0 drop-shadow-[0_3px_2px_rgb(0_0_0/0.35)] ${player.connected ? "" : "opacity-40 grayscale"} ${className}`}
    />
  );
}

/** One star per game won, out of the ones a team needs. `fresh`: the last one was won just now. */
export function Stars({ wins, fresh = false, className }: { wins: number; fresh?: boolean; className: string }) {
  const t = useT();
  return (
    <span className="flex shrink-0 gap-0.5" role="img" aria-label={t("{n} of {total} games won", { n: wins, total: WINS_NEEDED })}>
      {Array.from({ length: WINS_NEEDED }, (_, i) => {
        const won = i < wins;
        return (
          <svg key={`${i}-${won}`} viewBox="0 0 24 24" className={`${className} ${won && fresh && i === wins - 1 ? "anim-slam" : ""}`} aria-hidden>
            <path
              d="m12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.400l-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.9Z"
              fill={won ? "#ffc62e" : "rgb(26 18 22 / 0.45)"}
              stroke={won ? INK : "rgb(255 241 220 / 0.45)"}
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </span>
  );
}

/** Two teams of cushions, nose to nose. Keeps to the right, so the words on the button have room. */
export function TeamMatchArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 6 320 78" preserveAspectRatio="xMaxYMid meet" className={className} aria-hidden>
      <rect width={320} height={90} fill={TEAM_A} />
      <path d="M252 0h68v90h-92Z" fill={TEAM_B} />
      <Cushion x={175} y={54} color="#8fe0ec" size={0.85} tilt={-6} />
      <Cushion x={209} y={49} color={EMBER} size={1.1} tilt={7} />
      <Cushion x={301} y={54} color={LILAC} size={0.85} tilt={6} />
      <Cushion x={268} y={49} color="#ffd0dc" size={1.1} tilt={-7} />
      <path d="m247 4-17 31h10l-8 25 23-33h-11l12-23Z" fill="#ffc62e" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
    </svg>
  );
}

/** What the next game hides behind until it is drawn. */
export function MysteryPoster({ className }: { className?: string }) {
  const mark = useT()("?");
  return (
    <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect width={320} height={150} fill="#4a2f3b" />
      <path d="M160 75 40-60h70Zm0 0L230-60h70Zm0 0L400 10v70Zm0 0 190 85h-90Zm0 0L190 220h-70Zm0 0L-40 190v-70Zm0 0L-60 60V0Z" fill={EMBER} opacity={0.16} />
      {[[52, 52, TEAM_B, -14], [264, 104, TEAM_A, 12], [58, 116, LEAF, 10], [262, 42, LILAC, -8]].map(([x, y, color, tilt]) => (
        <text key={`${x}`} x={x} y={y} fill={`${color}`} fontSize={36} fontWeight={800} textAnchor="middle" transform={`rotate(${tilt} ${x} ${y})`}>{mark}</text>
      ))}
      <rect x={118} y={26} width={84} height={98} rx={16} fill={EMBER} stroke={INK} strokeWidth={5} />
      <text x={160} y={101} fill={INK} stroke={CREAM} strokeWidth={1} fontSize={76} fontWeight={800} textAnchor="middle">{mark}</text>
    </svg>
  );
}
