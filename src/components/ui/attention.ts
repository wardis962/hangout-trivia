import { msg } from "@/lib/i18n";
import type { PlayerPublic } from "@/shared/types";

export interface Absence {
  icon: string;
  text: string;
}

const CHEATING: Absence = { icon: "👀", text: msg("Cheating?") };
const OFFLINE: Absence = { icon: "📵", text: msg("Offline") };
const AWAY: Absence = { icon: "💤", text: msg("Away") };
/** What matters most comes first. */
const ORDER = [CHEATING, OFFLINE, AWAY];

/** Null for whoever is here and plays fair. */
export function absenceOf({ attention, connected }: PlayerPublic): Absence | null {
  if (attention === "cheating") return CHEATING;
  if (!connected) return OFFLINE;
  return attention === "away" ? AWAY : null;
}

/** The worst that is going on right now, and everybody it is true for. */
export function worstAbsence(players: readonly PlayerPublic[]): (Absence & { who: PlayerPublic[] }) | null {
  for (const absence of ORDER) {
    const who = players.filter((p) => absenceOf(p) === absence);
    if (who.length > 0) return { ...absence, who };
  }
  return null;
}
