// The words on the screen. English is written in the code and is also the key; Arabic is in src/i18n/ar.
// `npm run check:ar` finds every t("...") and msg("...") that has no Arabic yet.
import { Fragment, createElement, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { AR } from "@/i18n/ar";
import { langOf, type Lang } from "@/shared/lang";

const KEY = "hangout-trivia:lang";

/** What this phone likes. A room can have another one, and then the room decides. */
let device: Lang | null = null;
let room: Lang | null = null;
const listeners = new Set<() => void>();

function deviceLang(): Lang {
  if (device) return device;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Private windows may refuse. Then the phone's own language decides.
  }
  device = saved ? langOf(saved) : navigator.language.startsWith("ar") ? "ar" : "en";
  return device;
}

export const getLang = (): Lang => room ?? deviceLang();

function changed(before: Lang): void {
  if (getLang() !== before) listeners.forEach((l) => l());
}

export function setDeviceLang(lang: Lang): void {
  const before = getLang();
  device = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // It still counts until the page is closed.
  }
  changed(before);
}

/** Null when no room is open. */
export function setRoomLang(lang: Lang | null): void {
  const before = getLang();
  room = lang;
  changed(before);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useLang = (): Lang => useSyncExternalStore(subscribe, getLang, () => "en");

type Values = Readonly<Record<string, string | number>>;

export interface Translate {
  /** t("Question {n} of {total}", { n: 1, total: 8 }) */
  (text: string, values?: Values): string;
  /** The same with elements inside: t.rich("{name} wins", { name: <bdi>Sara</bdi> }) */
  rich(text: string, values: Readonly<Record<string, ReactNode>>): ReactNode;
  lang: Lang;
}

const GAP = /\{(\w+)\}/g;

function translator(lang: Lang): Translate {
  const words = (text: string): string => (lang === "ar" ? (AR[text] ?? text) : text);
  const t = (text: string, values?: Values): string =>
    values ? words(text).replace(GAP, (gap, name: string) => String(values[name] ?? gap)) : words(text);
  const rich = (text: string, values: Readonly<Record<string, ReactNode>>): ReactNode =>
    // Every second part is the name of a gap.
    words(text).split(GAP).map((part, i) => createElement(Fragment, { key: i }, i % 2 ? values[part] : part));
  return Object.assign(t, { rich, lang });
}

const TRANSLATORS: Record<Lang, Translate> = { en: translator("en"), ar: translator("ar") };

/** Outside of React: event handlers, timers. Inside, useT also notices a change. */
export const translate = (): Translate => TRANSLATORS[getLang()];

export function useT(): Translate {
  const lang = useLang();
  return useMemo(() => TRANSLATORS[lang], [lang]);
}

/** Marks a text that is translated later with t(), like one in a table at the top of a file. */
export const msg = (text: string): string => text;
