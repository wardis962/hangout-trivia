import type { Translate } from "@/lib/i18n";

/** How far a pin was from the real spot. */
export const howFar = (t: Translate, km: number): string =>
  km < 1 ? t("{n} m", { n: Math.round(km * 1000) }) : t("{n} km", { n: km < 10 ? km.toFixed(1) : Math.round(km) });
