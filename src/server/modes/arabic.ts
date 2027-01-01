// Arabic is written in many ways. This gives a word one form, so nobody misses out because of a hamza.

/** Without vowel signs and tatweel; أ إ آ are ا, ة is ه, ى is ي, ؤ is و, ئ is ي, a loose ء is gone, and ٣ is 3. */
export function foldArabic(text: string): string {
  return text
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ء/g, "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
}

/** "الكلب" is "كلب". Short words keep it: in "الم" it belongs to the word. */
export const withoutAl = (word: string): string => (/^ال[\u0621-\u064a]{3,}$/.test(word) ? word.slice(2) : word);
