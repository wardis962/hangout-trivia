/** The leader picks one for the whole room, so everybody gets the same question in the same words. */
export type Lang = "en" | "ar";

export const LANGS: readonly Lang[] = ["en", "ar"];
export const LANG_NAMES: Record<Lang, string> = { en: "English", ar: "عربي" };

/** Whatever came over the network or out of storage. */
export const langOf = (raw: unknown): Lang => (raw === "ar" ? "ar" : "en");
