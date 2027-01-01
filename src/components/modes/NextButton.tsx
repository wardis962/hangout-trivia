"use client";

import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";

/** Skips the rest of a reveal once everyone has pressed it. */
export default function NextButton({ nextIds, playerId, total, onNext, className = "" }: {
  nextIds: string[];
  playerId: string;
  /** How many players are online. */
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
