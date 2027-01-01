// Turns free text into a canonical answer, so "usa", "America" and "United States" count as one.

import { foldArabic, withoutAl } from "./arabic";

export function normalize(text: string): string {
  return foldArabic(text.normalize("NFD"))
    .replace(/[̀-ͯ]/g, "") // accents
    .toLowerCase()
    .replace(/[^a-z0-9\u0621-\u064a ]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map(withoutAl)
    .join(" ")
    .replace(/^(the|a|an) /, "");
}

/** The same key for a word and its plain plural. Other alphabets are kept as they are. */
export function looseKey(answer: string): string {
  const n = normalize(answer) || answer.trim().toLowerCase();
  return n.length > 3 && n.endsWith("s") && !n.endsWith("ss") ? n.slice(0, -1) : n;
}

/** True if the two strings differ by at most one insert, delete or substitution. */
export function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Number of single-letter inserts, deletes and substitutions between two strings. */
function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

const FUZZY_MIN_LENGTH = 5;
const TWO_TYPOS_MIN_LENGTH = 8;

/** Similar lengths only, so that "Australia" is never read as a misspelt "Austria". */
function withinTwoTypos(a: string, b: string): boolean {
  return (
    Math.min(a.length, b.length) >= TWO_TYPOS_MIN_LENGTH &&
    Math.abs(a.length - b.length) <= 1 &&
    editDistance(a, b) <= 2
  );
}

/**
 * @param entries each is "Canonical|alias|alias".
 * @param options.forgiveLongWords allows two typos in words of 8 or more letters.
 * @returns the canonical answer, or null if the text is not on the list.
 */
export function matchAnswer(
  text: string,
  entries: readonly string[],
  options: { forgiveLongWords?: boolean } = {},
): string | null {
  const wanted = normalize(text);
  if (!wanted) return null;
  const list = entries.map((entry) => {
    const names = entry.split("|");
    return { canonical: names[0], names: names.map(normalize) };
  });

  // Signs get lost in what follows, and then C, C++ and C# would all be the same.
  const typed = text.trim().toLowerCase();
  const same = entries.find((entry) => entry.toLowerCase().split("|").includes(typed));
  if (same) return same.split("|")[0];

  const exact = list.find((e) => e.names.includes(wanted));
  if (exact) return exact.canonical;

  if (wanted.length < FUZZY_MIN_LENGTH) return null;
  const close = list.filter((e) =>
    e.names.some((n) => n.length >= FUZZY_MIN_LENGTH && withinOneEdit(n, wanted)),
  );
  // A typo that could mean two different answers is not guessed.
  if (close.length > 0) return close.length === 1 ? close[0].canonical : null;
  if (!options.forgiveLongWords) return null;
  const loose = list.filter((e) => e.names.some((n) => withinTwoTypos(n, wanted)));
  return loose.length === 1 ? loose[0].canonical : null;
}
