// Checks that everything exists in Arabic, and that no translation changed a question. Run: npm run check:ar
// Give it a part to see only that: npx tsx scripts/check-ar.ts bluff run much places potato open rare ui:board ui:games ui:lobby ui:podium ui:shared
import { readFileSync, readdirSync } from "node:fs";
import { AR } from "../src/i18n/ar";
import { GAME_NAMES } from "../src/shared/board";
import { CHARACTERS, COLORS, FACES, HATS, LEVEL_NAMES } from "../src/shared/cosmetics";
import { TIERS } from "../src/shared/throughTheRoof";
import { ANSWER_MAX_LENGTH } from "../src/shared/types";
import { BLUFF_AR } from "../src/server/data/ar/bluff";
import { NUMBERS_AR } from "../src/server/data/ar/howMuch";
import { LISTS_AR } from "../src/server/data/ar/listPrompts";
import { NAMES_AR } from "../src/server/data/ar/names";
import { OPEN_AR } from "../src/server/data/ar/noDuplicates";
import { PLACES_AR } from "../src/server/data/ar/places";
import { FOOD_AR } from "../src/server/data/ar/rare/food";
import { FUN_AR } from "../src/server/data/ar/rare/fun";
import { JORDAN_AR } from "../src/server/data/ar/rare/jordan";
import { MORE_AR } from "../src/server/data/ar/rare/more";
import { PEOPLE_AR } from "../src/server/data/ar/rare/people";
import { WORLD_AR } from "../src/server/data/ar/rare/world";
import { CHOICES_AR } from "../src/server/data/ar/runForIt";
import type { ArNames } from "../src/server/data/ar/types";
import { BLUFFS, type BluffQuestion } from "../src/server/data/bluffQuestions";
import { NUMBER_QUESTIONS } from "../src/server/data/howMuchQuestions";
import { inLang } from "../src/server/data/inLang";
import { PROMPTS } from "../src/server/data/listPrompts";
import { QUESTIONS } from "../src/server/data/noDuplicatesQuestions";
import { PLACES } from "../src/server/data/places";
import { RARE_PROMPTS } from "../src/server/data/rare";
import { FACT_QUESTIONS, TRICKY_QUESTIONS } from "../src/server/data/runForItQuestions";
import { listNames } from "../src/server/modes/answerIndex";
import { matchAnswer, normalize } from "../src/server/modes/answerMatching";
import { isTruth, tidy } from "../src/server/modes/bluff";
import { listModeInfo, getMode } from "../src/server/modes/registry";
import { indexOf } from "../src/server/modes/throughTheRoof";

const only = process.argv.slice(2);
const ARABIC = /[\u0621-\u064a]/;
const MOST_SHOWN = 40;
let problems = 0;

function part(name: string, run: (bad: (text: string) => void) => string): void {
  if (only.length > 0 && !only.includes(name)) return;
  const found: string[] = [];
  const note = run((text) => found.push(text));
  problems += found.length;
  console.log(`${found.length === 0 ? "ok  " : "FAIL"} ${name}: ${note}${found.length > 0 ? `, ${found.length} problems` : ""}`);
  for (const text of found.slice(0, MOST_SHOWN)) console.log(`       ${text}`);
  if (found.length > MOST_SHOWN) console.log(`       ... and ${found.length - MOST_SHOWN} more`);
}

/** Every key has to be a question that exists. Not every question needs a translation, but most do. */
function covered(keys: readonly string[], translated: object, share: number, bad: (text: string) => void): string {
  const have = Object.keys(translated);
  for (const key of have) if (!keys.includes(key)) bad(`no such question: ${key}`);
  const missing = keys.filter((k) => !have.includes(k));
  if (missing.length > keys.length * (1 - share)) for (const key of missing) bad(`not translated: ${key}`);
  return `${keys.length - missing.length} of ${keys.length} questions`;
}

const inArabic = (text: string): boolean => ARABIC.test(text);

part("bluff", (bad) => {
  for (const [key, ar] of Object.entries(BLUFF_AR)) {
    const q: BluffQuestion = { ...ar, key };
    const shown = q.truth.split("|")[0];
    if (q.prompt.split("____").length !== 2) bad(`needs exactly one gap: ${q.prompt}`);
    if (q.decoys.length < 5) bad(`needs 5 prepared lies: ${q.prompt}`);
    for (const d of q.decoys) if (isTruth(d, q)) bad(`the lie "${d}" is the truth: ${q.prompt}`);
    if (new Set([shown, ...q.decoys].map((t) => normalize(tidy(t)))).size !== q.decoys.length + 1) bad(`two lines are the same: ${q.prompt}`);
    if ([shown, ...q.decoys].some((t) => t.length > ANSWER_MAX_LENGTH)) bad(`a line is too long: ${q.prompt}`);
    if (q.fact.length > 120) bad(`the fact is too long: ${q.fact}`);
    if (![q.prompt, q.fact].every(inArabic)) bad(`not Arabic: ${q.prompt}`);
  }
  return covered(BLUFFS.map((q) => q.prompt), BLUFF_AR, 0.85, bad);
});

part("run", (bad) => {
  for (const [key, [prompt, ...answers]] of Object.entries(CHOICES_AR)) {
    if (new Set(answers.map((a) => a.trim())).size !== 4) bad(`answers are not 4 different ones: ${key}`);
    if (!inArabic(prompt)) bad(`not Arabic: ${prompt}`);
    if (answers.some((a) => a.length > 32)) bad(`an answer is too long: ${prompt}`);
  }
  return covered([...FACT_QUESTIONS, ...TRICKY_QUESTIONS].map((q) => q.prompt), CHOICES_AR, 0.85, bad);
});

part("much", (bad) => {
  for (const q of NUMBER_QUESTIONS) {
    const ar = NUMBERS_AR[q.prompt];
    if (!ar) continue;
    if ((ar.unit === "") !== (q.unit === "")) bad(`a unit too many or too few: ${q.prompt}`);
    if (![ar.prompt, ar.fact].every(inArabic)) bad(`not Arabic: ${ar.prompt}`);
  }
  return covered(NUMBER_QUESTIONS.map((q) => q.prompt), NUMBERS_AR, 0.95, bad);
});

part("places", (bad) => {
  for (const ar of Object.values(PLACES_AR)) if (![ar.name, ar.fact].every(inArabic)) bad(`not Arabic: ${ar.name}`);
  return covered(PLACES.map((p) => p.photo), PLACES_AR, 1, bad);
});

/** Everything people may type has to lead to its own answer, and most answers need an Arabic name. */
function checkLists(list: readonly { key?: string; prompt: string; answers?: readonly string[] }[], forgiving: boolean, bad: (text: string) => void): string {
  let names = 0;
  let latin = 0;
  for (const q of list) {
    if (!inArabic(q.prompt)) bad(`not Arabic: ${q.prompt}`);
    for (const entry of q.answers ?? []) {
      const all = entry.split("|");
      names++;
      if (!inArabic(all[0])) {
        latin++;
        bad(`no Arabic name: ${all[0]} (${q.key})`);
      }
      for (const name of all.filter(inArabic)) {
        const found = matchAnswer(name, q.answers ?? [], { forgiveLongWords: forgiving });
        if (found !== all[0]) bad(`"${name}" of ${all[0]} leads to ${found} (${q.key})`);
      }
    }
  }
  return `${names} answers, ${latin} without an Arabic name`;
}

const noStrangers = (names: ArNames | undefined, answers: readonly string[], where: string, bad: (text: string) => void): void => {
  const known = new Set(answers.map((a) => a.split("|")[0]));
  for (const name of Object.keys(names ?? {})) if (!known.has(name)) bad(`no such answer: ${name} (${where})`);
};

part("potato", (bad) => {
  for (const p of PROMPTS) noStrangers(LISTS_AR[p.prompt]?.names, p.answers, p.prompt, bad);
  const note = checkLists(inLang(PROMPTS, "ar"), true, bad);
  return `${covered(PROMPTS.map((p) => p.prompt), LISTS_AR, 0.85, bad)}, ${note}`;
});

part("open", (bad) => {
  for (const q of QUESTIONS) noStrangers(OPEN_AR[q.prompt]?.names, q.answers ?? [], q.prompt, bad);
  const note = checkLists(inLang(QUESTIONS, "ar"), false, bad);
  return `${covered(QUESTIONS.map((q) => q.prompt), OPEN_AR, 0.9, bad)}, ${note}`;
});

part("names", (bad) => {
  const used = new Set([...PROMPTS, ...QUESTIONS].flatMap((q) => q.answers ?? []).map((a) => a.split("|")[0]));
  for (const name of Object.keys(NAMES_AR)) if (!used.has(name)) bad(`in no list: ${name}`);
  return `${Object.keys(NAMES_AR).length} shared names`;
});

const RARE_AR = { food: FOOD_AR, fun: FUN_AR, jordan: JORDAN_AR, world: WORLD_AR, more: MORE_AR, people: PEOPLE_AR };
for (const [file, translated] of Object.entries(RARE_AR)) {
  if (only.length > 0 && !only.includes("rare") && !only.includes(`rare:${file}`)) continue;
  part(only.includes("rare") ? "rare" : only.length > 0 ? `rare:${file}` : `rare:${file}`, (bad) => {
    let latin = 0;
    let total = 0;
    for (const p of RARE_PROMPTS) {
      const ar = translated[p.prompt];
      if (!ar) continue;
      const own = [...Object.values(p.tiers), p.golden].flatMap(listNames).map((n) => n[0]);
      noStrangers(ar.names, own, p.prompt, bad);
      if (![ar.prompt, ar.goldenFact].every(inArabic)) bad(`not Arabic: ${ar.prompt}`);
    }
    for (const p of inLang(RARE_PROMPTS, "ar")) {
      if (!p.key || !(p.key in translated)) continue;
      const index = indexOf(p);
      for (const answer of index.answers) {
        total++;
        if (!inArabic(answer.name)) {
          latin++;
          bad(`no Arabic name: ${answer.name} (${p.key})`);
        }
        for (const name of answer.names.filter((n, i) => i === 0 || inArabic(n))) {
          const found = index.find(name);
          if (found.kind !== "hit" || found.answer !== answer) {
            bad(`"${name}" of ${answer.name} leads to ${found.kind === "none" ? "nothing" : found.kind === "hit" ? found.answer.name : found.options.map((o) => o.name).join(" / ")} (${p.key})`);
          }
        }
      }
    }
    const keys = RARE_PROMPTS.map((p) => p.prompt);
    for (const key of Object.keys(translated)) if (!keys.includes(key)) bad(`no such question: ${key}`);
    return `${Object.keys(translated).length} questions, ${total} answers, ${latin} without an Arabic name`;
  });
}
part("rare", (bad) => covered(RARE_PROMPTS.map((p) => p.prompt), { ...FOOD_AR, ...FUN_AR, ...JORDAN_AR, ...WORLD_AR, ...MORE_AR, ...PEOPLE_AR }, 1, bad));

// Every text in the code that goes through t() or msg().
const AREAS: Record<string, RegExp> = {
  "ui:board": /^src\/(app\/teams|components\/board)\//,
  "ui:games": /^src\/components\/modes\//,
  "ui:podium": /^src\/components\/(podium|match)\//,
};
const CALL = /\b(?:t|msg|t\.rich|translate\(\))\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`$]*`)/g;
const gaps = (text: string): string => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
const texts = new Map<string, Set<string>>();
for (const file of readdirSync("src", { recursive: true, encoding: "utf8" })) {
  const path = `src/${file.replaceAll("\\", "/")}`;
  if (!/\.tsx?$/.test(path) || path.startsWith("src/server") || path.startsWith("src/i18n") || path === "src/lib/i18n.ts") continue;
  const area = Object.keys(AREAS).find((a) => AREAS[a].test(path)) ?? "ui:lobby";
  for (const [, quoted] of readFileSync(path, "utf8").matchAll(CALL)) {
    const text = quoted.startsWith('"') ? (JSON.parse(quoted) as string) : quoted.slice(1, -1).replace(/\\(.)/g, "$1");
    texts.set(area, (texts.get(area) ?? new Set()).add(text));
  }
}
texts.set("ui:shared", new Set([
  ...listModeInfo().flatMap((m) => [m.name, m.description, getMode(m.id)?.title ?? ""]),
  ...Object.values(GAME_NAMES),
  ...Object.values(TIERS).flatMap((t) => [t.name, t.place]),
]));
texts.set("ui:lobby", new Set([
  ...(texts.get("ui:lobby") ?? []),
  ...Object.values(LEVEL_NAMES),
  ...CHARACTERS.flatMap((c) => [c.name, c.tagline, ...c.perks]),
  ...[...COLORS, ...HATS, ...FACES].flatMap((i) => [i.name, i.tagline ?? ""]),
].filter(Boolean)));
for (const [area, all] of texts) {
  part(area, (bad) => {
    for (const text of all) {
      const ar = AR[text];
      if (ar === undefined) bad(`no Arabic: ${JSON.stringify(text)}`);
      else if (gaps(ar) !== gaps(text)) bad(`other gaps than in English: ${JSON.stringify(ar)}`);
    }
    return `${all.size} texts`;
  });
}

console.log(problems === 0 ? "\nEverything is there in Arabic" : `\n${problems} problems`);
process.exit(problems === 0 ? 0 : 1);
