// How long until a group sees a question again, and which questions are (nearly) the same. Run: npm run check:fresh
// Look-alikes are only a hint: read them, then link real ones in src/server/data/sameTopic.ts, or ignore them. Add "all" to see linked ones too.
import type { Lang } from "../src/shared/lang";
import { BLUFFS } from "../src/server/data/bluffQuestions";
import { NUMBER_QUESTIONS } from "../src/server/data/howMuchQuestions";
import { inLang } from "../src/server/data/inLang";
import { PROMPTS } from "../src/server/data/listPrompts";
import { QUESTIONS } from "../src/server/data/noDuplicatesQuestions";
import { PLACES } from "../src/server/data/places";
import { RARE_PROMPTS } from "../src/server/data/rare";
import { FACT_QUESTIONS, TRICKY_QUESTIONS } from "../src/server/data/runForItQuestions";
import { SAME_TOPIC, topicOf } from "../src/server/data/sameTopic";
import { matchAnswer, normalize } from "../src/server/modes/answerMatching";
import { bluffKey, isTruth, tidy } from "../src/server/modes/bluff";
import { potatoKey } from "../src/server/modes/hotPotato";
import { questionKey } from "../src/server/modes/howMuch";
import { openKey } from "../src/server/modes/noDuplicates";
import { getMode, listModeInfo } from "../src/server/modes/registry";
import { choiceKey } from "../src/server/modes/runForIt";
import { rareKey } from "../src/server/modes/throughTheRoof";
import { placeKey } from "../src/server/modes/whereInJordan";
import { pointsFor } from "../src/shared/howMuch";
import { ANSWER_MAX_LENGTH, type PlayerPublic } from "../src/shared/types";

let problems = 0;
const bad = (text: string): void => {
  problems++;
  console.log(`PROBLEM ${text}`);
};

const POOLS: [string, number, (lang: Lang) => number][] = [
  ["Hot Potato", 6, (l) => inLang(PROMPTS, l).length],
  ["Through the Roof", 7, (l) => inLang(RARE_PROMPTS, l).length],
  ["How Much, nearby", 3, (l) => inLang(NUMBER_QUESTIONS, l).filter((q) => q.nearby).length],
  ["How Much, world", 5, (l) => inLang(NUMBER_QUESTIONS, l).filter((q) => !q.nearby).length],
  ["Bluff", 6, (l) => inLang(BLUFFS, l).length],
  ["Run For It, facts", 7, (l) => inLang(FACT_QUESTIONS, l).length],
  ["Run For It, tricky", 8, (l) => inLang(TRICKY_QUESTIONS, l).length],
  ["No Duplicates", 8, (l) => inLang(QUESTIONS, l).length],
  ["Where in Jordan, country", 4, (l) => inLang(PLACES, l).filter((p) => p.map === "jordan").length],
  ["Where in Jordan, Amman", 4, (l) => inLang(PLACES, l).filter((p) => p.map === "amman").length],
];
console.log("Questions, and full games until one comes back (English / Arabic)");
for (const [name, round, count] of POOLS) {
  const [en, ar] = [count("en"), count("ar")];
  console.log(`  ${name.padEnd(26)} ${String(en).padStart(4)} / ${String(ar).padEnd(4)} ${String(Math.floor(en / round)).padStart(4)} / ${Math.floor(ar / round)} games`);
}

/** The questions one full match really asks somebody who has seen these. */
function play(id: string, seen: ReadonlyMap<string, number>, lang: Lang): string[] {
  const mode = getMode(id);
  const state = mode?.init([{ playerId: "p", name: "p", isLeader: true } as unknown as PlayerPublic], { lang }, 0, [seen]);
  if (!mode?.currentQuestion || typeof state !== "object" || state === null) throw new Error(`cannot play ${id}`);
  const asked = Object.values(state).find((v): v is unknown[] => Array.isArray(v) && typeof v[0] === "object" && v[0] !== null) ?? [];
  return asked.map((_, index) => mode.currentQuestion!({ ...state, index }));
}

/** Real matches one after another, until something comes back. "Something" is a topic: the same fact in another game counts. */
function matchesUntilRepeat(ids: readonly string[], lang: Lang): { matches: number; again: string } {
  const seen = new Map<string, number>();
  const topics = new Set<string>();
  for (let match = 0; match < 2000; match++) {
    for (const key of play(ids[match % ids.length], seen, lang)) {
      if (topics.has(topicOf(key))) return { matches: match, again: key };
      topics.add(topicOf(key));
      seen.set(key, match + 1);
    }
  }
  throw new Error("nothing ever came back");
}
const worst = (ids: readonly string[], lang: Lang): { matches: number; again: string } =>
  Array.from({ length: 5 }, () => matchesUntilRepeat(ids, lang)).sort((a, b) => a.matches - b.matches)[0];
console.log("\nReal matches played before the first repeat, worst of 5 tries (English / Arabic). Run For It always goes the full 15 rounds here.");
const allModes = listModeInfo().map((m) => m.id);
for (const ids of [...allModes.map((id) => [id]), allModes]) {
  const [en, ar] = [worst(ids, "en"), worst(ids, "ar")];
  console.log(`  ${(ids.length > 1 ? "all games in turn" : ids[0]).padEnd(26)} ${String(en.matches).padStart(4)} / ${String(ar.matches).padEnd(4)} then: ${en.again}`);
}

// The same rules check:ar has for the Arabic ones.
for (const q of BLUFFS) {
  const shown = q.truth.split("|")[0];
  if (q.prompt.split("____").length !== 2) bad(`needs exactly one gap: ${q.prompt}`);
  if (q.decoys.length < 5) bad(`needs 5 prepared lies: ${q.prompt}`);
  for (const d of q.decoys) if (isTruth(d, q)) bad(`the lie "${d}" is the truth: ${q.prompt}`);
  if (new Set([shown, ...q.decoys].map((t) => normalize(tidy(t)))).size !== q.decoys.length + 1) bad(`two lines are the same: ${q.prompt}`);
  if ([shown, ...q.decoys].some((t) => t.length > ANSWER_MAX_LENGTH)) bad(`a line is too long: ${q.prompt}`);
  if (q.fact.length > 120) bad(`the fact is too long: ${q.fact}`);
}
for (const q of [...FACT_QUESTIONS, ...TRICKY_QUESTIONS]) {
  if (new Set(q.answers.map((a) => a.trim().toLowerCase())).size !== 4) bad(`answers are not 4 different ones: ${q.prompt}`);
  if (q.answers.some((a) => a.length > 20)) bad(`an answer is too long: ${q.prompt}`);
  if (q.prompt.length > 72) bad(`the question is too long: ${q.prompt}`);
}
for (const q of NUMBER_QUESTIONS) {
  if (!(q.answer >= 0) || !(q.fade > 0)) bad(`a number is missing: ${q.prompt}`);
  if (q.answer > 0 && pointsFor(q.answer, q.fade) > 5) bad(`typing 0 gives points: ${q.prompt}`);
  if (!q.source.startsWith("https://")) bad(`no source: ${q.prompt}`);
}
for (const [list, forgiveLongWords] of [[PROMPTS, true], [QUESTIONS, false]] as const) {
  for (const q of list) {
    for (const entry of q.answers ?? []) {
      const [name, ...others] = entry.split("|");
      for (const text of [name, ...others]) {
        const found = matchAnswer(text, q.answers ?? [], { forgiveLongWords });
        if (found !== name) bad(`"${text}" of ${name} leads to ${found} (${q.prompt})`);
      }
    }
  }
}

interface Item {
  key: string;
  text: string;
  truth: string;
  list: boolean;
}
const ITEMS: Item[] = [
  ...BLUFFS.map((q) => ({ key: bluffKey(q), text: q.prompt, truth: q.truth.split("|")[0], list: false })),
  ...[...FACT_QUESTIONS, ...TRICKY_QUESTIONS].map((q) => ({ key: choiceKey(q), text: q.prompt, truth: q.answers[0], list: false })),
  ...NUMBER_QUESTIONS.map((q) => ({ key: questionKey(q), text: q.prompt, truth: "", list: false })),
  ...PROMPTS.map((q) => ({ key: potatoKey(q), text: q.prompt, truth: "", list: true })),
  ...QUESTIONS.map((q) => ({ key: openKey(q), text: q.prompt, truth: "", list: true })),
  ...RARE_PROMPTS.map((q) => ({ key: rareKey(q), text: q.prompt, truth: "", list: true })),
];
const places = PLACES.map(placeKey);
if (new Set(places).size !== places.length) bad("a photo is there twice");

const keys = new Set<string>();
for (const { key } of ITEMS) {
  if (keys.has(key)) bad(`this question is there twice: ${key}`);
  keys.add(key);
}
for (const group of SAME_TOPIC) {
  for (const key of group) if (!keys.has(key)) bad(`linked, but no such question: ${key}`);
  if (new Set(group.map(topicOf)).size > 1) bad(`this group is torn apart by another one, join them: ${group[0]}`);
}

const STOP = new Set("the a an of in on to is was are were do does did it its his her and or for from with by at as that this which what who how many much long old big tall high name something you your can has have had their they there when where year one two first most world be not than more make made people find kind type".split(" "));
const wordsOf = (text: string): Set<string> => new Set(normalize(text).split(" ").map((w) => w.replace(/(?:ing|ed|es|s)$/, "")).filter((w) => w.length > 2 && !STOP.has(w)));
const ready = ITEMS.map((item) => ({ ...item, words: wordsOf(item.text), answer: wordsOf(item.truth) }));
const showLinked = process.argv.includes("all");
let alike = 0;
for (let i = 0; i < ready.length; i++) {
  for (let j = i + 1; j < ready.length; j++) {
    const [a, b] = [ready[i], ready[j]];
    if (a.list !== b.list) continue;
    if (!showLinked && topicOf(a.key) === topicOf(b.key)) continue;
    const shared = [...a.words].filter((w) => b.words.has(w)).length;
    const overlap = shared / Math.max(1, Math.min(a.words.size, b.words.size));
    const sameAnswer = a.answer.size > 0 && [...a.answer].every((w) => b.answer.has(w) || b.words.has(w));
    const sameBack = b.answer.size > 0 && [...b.answer].every((w) => a.answer.has(w) || a.words.has(w));
    if ((shared >= 2 && overlap >= 0.6) || (a.list && overlap === 1 && a.words.size === b.words.size) || ((sameAnswer || sameBack) && shared >= 1)) {
      alike++;
      console.log(`alike: ${a.key} (${a.truth})\n       ${b.key} (${b.truth})`);
    }
  }
}
console.log(`\n${ITEMS.length + PLACES.length} questions, ${problems} problems, ${alike} that look alike and are not linked`);
process.exit(problems > 0 ? 1 : 0);
