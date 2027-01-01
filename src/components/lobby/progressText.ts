import type { Translate } from "@/lib/i18n";
import type { CosmeticItem, Feats } from "@/shared/cosmetics";

/** "7/10 wins" */
export function progressText(t: Translate, goal: NonNullable<CosmeticItem["goal"]>, feats: Feats): string {
  const values = { n: Math.min(feats[goal.feat], goal.count), total: goal.count };
  return goal.feat === "wins" ? t("{n}/{total} wins", values) : t("{n}/{total} MVPs", values);
}
