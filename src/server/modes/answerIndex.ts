// Finds out which listed answer somebody meant: other spellings, plurals, typos, Arabic, and "did you mean".
// Stricter than answerMatching.ts, because here a wrong guess would hand out points.
import { TIER_ORDER, type RareTier } from "../../shared/throughTheRoof";
import type { RarePrompt } from "../data/rare/types";

export interface RareAnswer {
  name: string;
  tier: RareTier;
  /** Everything people may call it, its name first. */
  names: readonly string[];
}

export type Found =
  /** `corrected` when it was not typed exactly like that. */
  | { kind: "hit"; answer: RareAnswer; corrected: boolean }
  /** Close to these, but not close enough to be sure. The most likely one first. */
  | { kind: "maybe"; options: RareAnswer[] }
  | { kind: "none" };

const FILLER = new Set(["the", "a", "an", "and", "of", "de", "el", "al", "و"]);
const NONE: Found = { kind: "none" };
const MAX_OPTIONS = 3;

/** Lower case words without accents or signs. "Hershey's" stays one word, and Arabic letters with several forms become one. */
export function wordsOf(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "")
    .toLowerCase()
    .replace(/['’‘`´ʼʿʾ.]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ß/g, "ss")
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/æ/g, "ae")
    .replace(/ı/g, "i")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .split(/[^a-z0-9\u0621-\u064a]+/)
    .map((w) => (/^ال[\u0621-\u064a]{3,}$/.test(w) ? w.slice(2) : w))
    .filter(Boolean);
}

/** One key for a name however it is spaced: "KitKat", "Kit Kat" and "kit-kat". */
function keyOf(words: readonly string[]): string {
  const kept = words.filter((w) => !FILLER.has(w));
  return (kept.length > 0 ? kept : words).join("");
}

function singular(key: string): string {
  if (key.length <= 3 || key.endsWith("ss")) return key;
  if (key.endsWith("ies") && key.length > 4) return `${key.slice(0, -3)}y`;
  if (/(x|z|ch|sh|s|o)es$/.test(key)) return key.slice(0, -2);
  return key.endsWith("s") ? key.slice(0, -1) : key;
}

/** How a word sounds, without vowels: knafeh, kunafa and konafa are all "knf". */
function soundOf(key: string): string {
  return key
    .replace(/ph/g, "f")
    .replace(/ck|q|c(?![eiyh])/g, "k")
    .replace(/kh|gh/g, "h")
    .replace(/[aeiouyw]/g, "")
    .replace(/(?<=.)h/g, "")
    .replace(/z/g, "s")
    .replace(/(.)\1+/g, "$1");
}

/** Letters to add, drop, change or swap with their neighbor. Stops counting beyond `limit`. */
export function typos(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, before[j - 2] + 1);
      next[j] = cost;
      best = Math.min(best, cost);
    }
    if (best > limit) return limit + 1;
    before = row;
    row = next;
  }
  return row[b.length];
}

/** Typos in a word this long that still leave no doubt. */
const sure = (length: number): number => (length < 5 ? 0 : length < 8 ? 1 : 2);
/** Typos worth asking about. */
const askable = (length: number): number => (length < 4 ? 0 : length < 6 ? 1 : length < 10 ? 2 : 3);

export interface AnswerIndex {
  answers: readonly RareAnswer[];
  find(text: string): Found;
}

export const listNames = (text: string): string[][] =>
  text
    .split(",")
    .map((entry) => entry.split("|").map((n) => n.trim()).filter(Boolean))
    .filter((names) => names.length > 0);

export function answersOf(prompt: RarePrompt): RareAnswer[] {
  return TIER_ORDER.flatMap((tier) =>
    listNames(tier === "golden" ? prompt.golden : prompt.tiers[tier]).map((names) => ({ name: names[0], tier, names })),
  );
}

export function buildIndex(prompt: RarePrompt): AnswerIndex {
  const answers = answersOf(prompt);
  const rank = (a: RareAnswer): number => TIER_ORDER.indexOf(a.tier);
  /** "Cheddar cheese" and "Cheddar" are the same when the question is about cheese. */
  const topic = new Set(wordsOf(prompt.prompt).flatMap((w) => [w, singular(w), `${w}s`]));
  const offTopic = (words: readonly string[]): string => {
    const rest = words.filter((w) => !topic.has(w));
    return rest.length > 0 && rest.length < words.length ? keyOf(rest) : "";
  };

  // Later maps are only asked when the earlier ones know nothing.
  const exact = new Map<string, Set<RareAnswer>>();
  const loose = new Map<string, Set<RareAnswer>>();
  const words = new Map<string, Set<RareAnswer>>();
  const put = (map: Map<string, Set<RareAnswer>>, key: string, answer: RareAnswer): void => {
    if (key) map.set(key, (map.get(key) ?? new Set()).add(answer));
  };
  for (const answer of answers) {
    for (const name of answer.names) {
      const parts = wordsOf(name);
      put(exact, keyOf(parts), answer);
      put(loose, singular(keyOf(parts)), answer);
      const short = offTopic(parts);
      if (short.length >= 3) put(loose, singular(short), answer);
      if (parts.length > 1) for (const w of parts) if (w.length >= 4 && !topic.has(w)) put(words, singular(w), answer);
    }
  }
  // Both forms: without its s, "Mars" is too short to forgive a typo.
  const keys = [...loose, ...exact].flatMap(([key, owners]) => [...owners].map((answer) => ({ key, sound: soundOf(key), answer })));

  const settle = (owners: Iterable<RareAnswer>, corrected: boolean): Found => {
    const options = [...owners].sort((a, b) => rank(a) - rank(b));
    return options.length === 1 ? { kind: "hit", answer: options[0], corrected } : { kind: "maybe", options: options.slice(0, MAX_OPTIONS) };
  };

  return {
    answers,
    find(text) {
      const parts = wordsOf(text);
      const typed = keyOf(parts);
      if (!typed) return NONE;
      const same = exact.get(typed) ?? loose.get(singular(typed));
      if (same) return settle(same, false);
      const short = singular(offTopic(parts));
      const trimmed = short.length >= 3 ? loose.get(short) : undefined;
      if (trimmed) return settle(trimmed, false);

      // Typos. The same answer can be close under several names, so only its closest one counts.
      const wanted = [...new Set([typed, singular(typed), short].filter((k) => k.length >= 4))];
      const near = new Map<RareAnswer, { off: number; sure: boolean }>();
      for (const w of wanted) {
        const sound = soundOf(w);
        for (const { key, sound: other, answer } of keys) {
          const length = Math.max(w.length, key.length) - (w.length === key.length ? 0 : 1);
          const limit = askable(length);
          let off = typos(w, key, limit);
          // Almost nobody gets the first letter wrong, so then it is probably another word.
          let certain = off <= sure(length) && w[0] === key[0];
          if (!certain && length >= 5 && sound.length >= 3 && sound === other) {
            const letters = typos(w, key, 3);
            // Few consonants prove little: "sister" sounds like setter, and "cooking" like canoeing.
            certain = letters <= 2 && sound.length >= 4 && w[0] === key[0];
            if (letters <= 3) off = Math.min(off, 1.5);
          }
          if (off > limit) continue;
          const best = near.get(answer);
          if (!best || off < best.off) near.set(answer, { off, sure: certain });
        }
      }
      const close = [...near].sort(([a, x], [b, y]) => x.off - y.off || rank(a) - rank(b));
      if (close.length > 0) {
        const [[answer, first], second] = close;
        // A runner-up right behind means there is doubt.
        if (first.sure && (!second || second[1].off > first.off)) return { kind: "hit", answer, corrected: true };
        return { kind: "maybe", options: close.slice(0, MAX_OPTIONS).map(([a]) => a) };
      }

      // One word of a longer name, if it can only be that one.
      const partOf = parts.length === 1 ? words.get(singular(typed)) : undefined;
      if (partOf?.size === 1) return { kind: "maybe", options: [...partOf] };

      // A listed name with something extra around it: "Burger King Jordan". The longest name counts.
      for (let count = parts.length - 1; count > 0; count--) {
        for (const some of [parts.slice(0, count), parts.slice(-count)]) {
          const key = keyOf(some);
          const owners = key.length >= 4 && !some.every((w) => topic.has(w)) ? exact.get(key) : undefined;
          if (owners) return { kind: "maybe", options: [...owners].sort((a, b) => rank(a) - rank(b)).slice(0, MAX_OPTIONS) };
        }
      }
      return NONE;
    },
  };
}

/**
 * The answer to use when nobody picked one of the options in time: the most common one, because doubt never pays extra.
 * Null when only top answers are left. Those need a yes, or "milk" would score as Milkis.
 */
export function safest(options: readonly RareAnswer[]): RareAnswer | null {
  const [first] = [...options].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
  return !first || first.tier === "ultra" || first.tier === "golden" ? null : first;
}
