"use client";

import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import type { PlayerPublic } from "@/shared/types";

/** How many of those who play are online. Whoever only watches has nothing to press. */
export const onlineOf = (scores: readonly { playerId: string }[], players: readonly PlayerPublic[]): number =>
  players.filter((p) => p.connected && scores.some((s) => s.playerId === p.playerId)).length;

/** Skips the rest of a reveal once everyone has pressed it. */
export default function NextButton({ nextIds, playerId, total, onNext, className = "" }: {
  nextIds: string[];
  playerId: string;
  /** See `onlineOf`. */
  total: number;
  onNext: () => void;
  className?: string;
}) {
  const t = useT();
  const pressed = nextIds.includes(playerId);
  return (
    <button type="button" className={`btn w-full shrink-0 ${className}`} disabled={pressed} onClick={() => { play("tap"); onNext(); }}>
      {pressed ? t("Waiting for the others ({n} of {total})", { n: nextIds.length, total }) : t("Next")}
    </button>
  );
}
