// Server-only, like every file in this folder: never import it from client code, or players could read the answers.
import type { RareTier } from "../../../shared/throughTheRoof";

/**
 * A question with many right answers. Nobody can overrule a rejected answer, so the list has to be (nearly) complete.
 * Tiers are about what a group of friends in Jordan would say: common is what comes to mind first.
 *
 * Answers are separated by commas, each as "Name|other spelling|short name|الاسم". Names have no commas in them.
 */
export interface RarePrompt {
  /** What it is remembered by, in a translation: the English prompt. */
  key?: string;
  prompt: string;
  /** How hard it is to say something rare. Decides if it is a 200, 400 or 600 on the team board. */
  level: 1 | 2 | 3;
  tiers: Record<Exclude<RareTier, "golden">, string>;
  /** The one golden answer: hard to think of, fun to find, and undoubtedly right. Not in any other tier. */
  golden: string;
  /** One short, true sentence about the golden answer. */
  goldenFact: string;
}
