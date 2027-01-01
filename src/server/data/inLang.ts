// The same questions in the language of the room. Rules, numbers, coordinates and tiers only exist once,
// in the English data: a translation can change words, and nothing else.
import type { Lang } from "../../shared/lang";
import { BLUFF_AR } from "./ar/bluff";
import { NUMBERS_AR } from "./ar/howMuch";
import { LISTS_AR } from "./ar/listPrompts";
import { NAMES_AR } from "./ar/names";
import { OPEN_AR } from "./ar/noDuplicates";
import { PLACES_AR } from "./ar/places";
import { FOOD_AR } from "./ar/rare/food";
import { FUN_AR } from "./ar/rare/fun";
import { JORDAN_AR } from "./ar/rare/jordan";
import { MORE_AR } from "./ar/rare/more";
import { PEOPLE_AR } from "./ar/rare/people";
import { WORLD_AR } from "./ar/rare/world";
import { CHOICES_AR } from "./ar/runForIt";
import type { ArNames } from "./ar/types";
import { BLUFFS } from "./bluffQuestions";
import { NUMBER_QUESTIONS } from "./howMuchQuestions";
import { PROMPTS } from "./listPrompts";
import { QUESTIONS } from "./noDuplicatesQuestions";
import { PLACES } from "./places";
import { RARE_PROMPTS } from "./rare";
import { FACT_QUESTIONS, TRICKY_QUESTIONS } from "./runForItQuestions";

const ARABIC = /[\u0621-\u064a]/;

/** "Jordan|JO" becomes "الأردن|Jordan|JO": shown in Arabic, and still found in English. */
function arabicFirst(entry: string, names: ArNames = {}, shared: ArNames = {}): string {
  const all = entry.split("|").map((n) => n.trim()).filter(Boolean);
  const own = (names[all[0]] ?? shared[all[0]] ?? "").split("|").map((n) => n.trim()).filter(Boolean);
  return [...new Set([...own, ...all.filter((n) => ARABIC.test(n)), ...all])].join("|");
}

/** Without the shared names: in these lists a word may already belong to another answer. */
const arabicTier = (tier: string, names: ArNames): string =>
  tier
    .split(",")
    .filter((entry) => entry.trim())
    .map((entry) => arabicFirst(entry, names))
    .join(",");

const arabic = new Map<object, object>();
function translate<T extends object>(list: readonly T[], make: (question: T) => T | null): void {
  for (const question of list) {
    const other = make(question);
    if (other) arabic.set(question, other);
  }
}

translate(BLUFFS, (q) => (BLUFF_AR[q.prompt] ? { ...BLUFF_AR[q.prompt], key: q.prompt } : null));
translate([...FACT_QUESTIONS, ...TRICKY_QUESTIONS], (q) => {
  const ar = CHOICES_AR[q.prompt];
  return ar ? { key: q.prompt, prompt: ar[0], answers: [ar[1], ar[2], ar[3], ar[4]] as const } : null;
});
translate(NUMBER_QUESTIONS, (q) => (NUMBERS_AR[q.prompt] ? { ...q, ...NUMBERS_AR[q.prompt], key: q.prompt } : null));
translate(PLACES, (p) => (PLACES_AR[p.photo] ? { ...p, ...PLACES_AR[p.photo] } : null));
translate(PROMPTS, (p) => {
  const ar = LISTS_AR[p.prompt];
  return ar ? { key: p.prompt, prompt: ar.prompt, answers: p.answers.map((a) => arabicFirst(a, ar.names, NAMES_AR)) } : null;
});
translate(QUESTIONS, (q) => {
  const ar = OPEN_AR[q.prompt];
  return ar ? { key: q.prompt, prompt: ar.prompt, answers: q.answers?.map((a) => arabicFirst(a, ar.names, NAMES_AR)) } : null;
});
const RARE_AR = { ...FOOD_AR, ...FUN_AR, ...JORDAN_AR, ...WORLD_AR, ...MORE_AR, ...PEOPLE_AR };
translate(RARE_PROMPTS, (p) => {
  const ar = RARE_AR[p.prompt];
  if (!ar) return null;
  const names = ar.names ?? {};
  const { common, good, rare, ultra } = p.tiers;
  return {
    ...p,
    key: p.prompt,
    prompt: ar.prompt,
    goldenFact: ar.goldenFact,
    golden: arabicTier(p.golden, names),
    tiers: { common: arabicTier(common, names), good: arabicTier(good, names), rare: arabicTier(rare, names), ultra: arabicTier(ultra, names) },
  };
});

/** These questions in another language, without the ones that have no translation. */
export function inLang<T extends object>(list: readonly T[], lang: Lang = "en"): readonly T[] {
  if (lang === "en") return list;
  const found = list.flatMap((q) => (arabic.get(q) as T | undefined) ?? []);
  // A game in the wrong language is better than none at all. `npm run check:ar` makes sure this never happens.
  return found.length > 0 ? found : list;
}
