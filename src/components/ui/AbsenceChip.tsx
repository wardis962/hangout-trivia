"use client";

import { useT } from "@/lib/i18n";
import type { PlayerPublic } from "@/shared/types";
import { worstAbsence } from "./attention";

/** In the bar at the top during a game: who is offline, away or maybe cheating. It fills an empty spot, so nothing moves. */
export default function AbsenceChip({ players, playerId }: { players: PlayerPublic[]; playerId: string | null }) {
  const t = useT();
  const absence = worstAbsence(players);
  if (!absence) return null;
  const { icon, text, who } = absence;
  const [first] = who;
  const caught = first.attention === "cheating";
  return (
    <span
      key={`${icon}-${first.playerId}`}
      role="status"
      className={`anim-pop flex h-11 min-w-0 items-center gap-1.5 rounded-2xl px-2.5 leading-tight font-extrabold ${caught ? "bg-rug text-cream" : "bg-night-2/90 text-muted"}`}
    >
      <span className="shrink-0 text-xl" aria-hidden>{icon}</span>
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 gap-1 text-sm">
          <bdi className="min-w-0 truncate">{first.playerId === playerId ? t("You") : first.nickname}</bdi>
          {who.length > 1 && <span dir="ltr" className="shrink-0">+{who.length - 1}</span>}
        </span>
        <span className="truncate text-xs">{t(text)}</span>
      </span>
    </span>
  );
}
