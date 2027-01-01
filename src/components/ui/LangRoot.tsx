"use client";

import { useEffect } from "react";
import { useLang } from "@/lib/i18n";

/** Turns the whole page around for Arabic. */
export default function LangRoot() {
  const lang = useLang();
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  return null;
}
