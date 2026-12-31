// Collects answers that Through the Roof! did not know, so good ones can be added to the lists.
// Only the question and the words are kept, never who typed them. Nothing is saved until keepMissed has been called.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const SAVE_AFTER_MS = 5_000;
/** Enough to learn from, and a limit for people who type nonsense. */
const MAX_PER_QUESTION = 300;

const missed = new Map<string, Map<string, number>>();
let file: string | null = null;
let timer: NodeJS.Timeout | null = null;

export function keepMissed(path: string): void {
  file = path;
  missed.clear();
  try {
    const saved: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (typeof saved !== "object" || saved === null) return;
    for (const [prompt, words] of Object.entries(saved)) {
      missed.set(prompt, new Map(Object.entries(words ?? {}).filter((e): e is [string, number] => typeof e[1] === "number")));
    }
  } catch {
    // Nothing saved yet.
  }
}

export function noteMissed(prompt: string, text: string): void {
  if (!file) return;
  const words = missed.get(prompt) ?? new Map<string, number>();
  missed.set(prompt, words);
  const word = text.trim().toLowerCase();
  if (!words.has(word) && words.size >= MAX_PER_QUESTION) return;
  words.set(word, (words.get(word) ?? 0) + 1);
  timer ??= setTimeout(save, SAVE_AFTER_MS).unref();
}

function save(): void {
  timer = null;
  if (!file) return;
  try {
    mkdirSync(dirname(file), { recursive: true });
    // Most wanted first.
    const sorted = Array.from(missed, ([prompt, words]) => [prompt, Object.fromEntries([...words].sort((a, b) => b[1] - a[1]))]);
    writeFileSync(file, JSON.stringify(Object.fromEntries(sorted), null, 2));
  } catch (err) {
    console.warn("[server] could not save the missed answers:", err);
  }
}
