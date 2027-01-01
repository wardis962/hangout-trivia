"use client";

import { useLang } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { LANG_NAMES, type Lang } from "@/shared/lang";

const SHORT: Record<Lang, string> = { en: "EN", ar: "ع" };

/** Shows the language you would get, in that language, so nobody has to be able to read the other one. */
export default function LangToggle({ onPick, small = false }: { onPick: (lang: Lang) => void; small?: boolean }) {
  const other: Lang = useLang() === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      lang={other}
      className={`btn btn-ghost h-11 text-sm ${small ? "w-11 !p-0" : "!px-3"}`}
      aria-label={LANG_NAMES[other]}
      onClick={() => {
        play("tap");
        onPick(other);
      }}
    >
      {small ? SHORT[other] : LANG_NAMES[other]}
    </button>
  );
}
