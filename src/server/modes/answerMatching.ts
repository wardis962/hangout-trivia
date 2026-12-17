// Turns free text into a canonical answer, so "usa", "America" and "United States" count as one.

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // accents
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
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

const FUZZY_MIN_LENGTH = 5;

/**
 * @param entries each is "Canonical|alias|alias".
 * @returns the canonical answer, or null if the text is not on the list.
 */
export function matchAnswer(text: string, entries: readonly string[]): string | null {
  const wanted = normalize(text);
  if (!wanted) return null;
  const list = entries.map((entry) => {
    const names = entry.split("|");
    return { canonical: names[0], names: names.map(normalize) };
  });

  const exact = list.find((e) => e.names.includes(wanted));
  if (exact) return exact.canonical;

  if (wanted.length < FUZZY_MIN_LENGTH) return null;
  const close = list.filter((e) =>
    e.names.some((n) => n.length >= FUZZY_MIN_LENGTH && withinOneEdit(n, wanted)),
  );
  // A typo that could mean two different answers is not guessed.
  return close.length === 1 ? close[0].canonical : null;
}
