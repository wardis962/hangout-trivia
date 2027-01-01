// Server-only, like everything in this folder. The Arabic questions, by what they translate: the English
// prompt is the key everywhere, so a player who saw a question in one language has seen it in the other.
// A question without a translation is simply never asked in an Arabic room.

/** Arabic names of answers, by their English name: "الأردن|المملكة الأردنية". The first one is shown. */
export type ArNames = Readonly<Record<string, string>>;

export interface ArList {
  prompt: string;
  /** Answers that are not here, and not in names.ts either, keep their English name. */
  names?: ArNames;
}

export interface ArRare {
  prompt: string;
  goldenFact: string;
  /** Only for answers without an Arabic name in the list itself, or where another one should be shown. */
  names?: ArNames;
}

export interface ArBluff {
  /** With the gap as "____". */
  prompt: string;
  /** "Shown|other|accepted|words". */
  truth: string;
  decoys: readonly string[];
  fact: string;
}

/** Prompt, then the right answer, then three wrong ones. */
export type ArChoice = readonly [string, string, string, string, string];

export interface ArNumber {
  prompt: string;
  /** Written after the number. Empty for years. */
  unit: string;
  fact: string;
}

export interface ArPlace {
  name: string;
  fact: string;
}
