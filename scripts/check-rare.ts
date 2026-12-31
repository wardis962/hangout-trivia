// Checks the answer lists of Through the Roof! Run: npm run check:rare, or give it file names: npx tsx scripts/check-rare.ts food.ts
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { TIER_ORDER } from "../src/shared/throughTheRoof";
import { RARE_PROMPTS } from "../src/server/data/rare";
import type { RarePrompt } from "../src/server/data/rare/types";
import { buildIndex, typos } from "../src/server/modes/answerIndex";

const FOLDER = "src/server/data/rare";
const MIN_ANSWERS = 45;
const isPrompt = (p: unknown): p is RarePrompt => typeof p === "object" && p !== null && "tiers" in p && "golden" in p;

const picked = process.argv.slice(2);
const files = picked.length > 0 ? picked : readdirSync(FOLDER).filter((f) => f.endsWith(".ts") && f !== "types.ts" && f !== "index.ts");
let problems = 0;
const bad = (text: string): void => {
  problems++;
  console.log(`  PROBLEM ${text}`);
};
const prompts = new Set<string>();
let total = 0;

async function checkAll(): Promise<void> {
 for (const file of files) {
  const loaded = (await import(pathToFileURL(join(FOLDER, file)).href)) as Record<string, unknown>;
  for (const prompt of Object.values(loaded).flat().filter(isPrompt)) {
    const index = buildIndex(prompt);
    const count = TIER_ORDER.map((t) => index.answers.filter((a) => a.tier === t).length);
    total += index.answers.length;
    console.log(`${file}: ${prompt.prompt} [level ${prompt.level}] ${index.answers.length} answers (${count.join("/")})`);
    if (prompts.has(prompt.prompt)) bad("this question is there twice");
    prompts.add(prompt.prompt);
    if (index.answers.length < MIN_ANSWERS) bad(`only ${index.answers.length} answers`);
    if (count[0] < 4 || count[1] < 6 || count[2] < 8 || count[3] < 6) bad("a tier is too thin");
    if (count[4] !== 1) bad("needs exactly one golden answer");
    if (!prompt.goldenFact.trim().endsWith(".")) bad("goldenFact is not a sentence");
    let risky = 0;
    for (const answer of index.answers) {
      for (const name of answer.names) {
        const found = index.find(name);
        if (found.kind !== "hit" || found.answer !== answer) {
          const to = found.kind === "none" ? "nothing" : found.kind === "hit" ? found.answer.name : found.options.map((o) => o.name).join(" / ");
          bad(`"${name}" of ${answer.name} leads to ${to}`);
        }
      }
      // Every single dropped letter and swap of a name: it may ask, but it must never become another answer.
      const n = answer.name.toLowerCase();
      if (n.length < 5) continue;
      for (let i = 1; i < n.length; i++) {
        for (const typo of [n.slice(0, i) + n.slice(i + 1), i + 1 < n.length ? n.slice(0, i) + n[i + 1] + n[i] + n.slice(i + 2) : n]) {
          const found = index.find(typo);
          // A typo that is exactly another name is nobody's fault.
          if (found.kind === "hit" && found.answer !== answer && !found.answer.names.some((x) => typos(x.toLowerCase(), typo, 1) === 0)) {
            if (risky++ < 3) console.log(`  note: typo "${typo}" of ${answer.name} becomes ${found.answer.name}`);
          }
        }
      }
    }
  }
 }
}

/** Every file in its own process: thousands of typos take minutes one after another. */
function checkFile(file: string): Promise<boolean> {
  return new Promise((done) => {
    const child = spawn(process.execPath, ["--import", "tsx", "scripts/check-rare.ts", file]);
    let text = "";
    child.stdout.on("data", (part: Buffer) => (text += part.toString()));
    child.stderr.on("data", (part: Buffer) => (text += part.toString()));
    child.on("close", (code) => {
      console.log(text);
      done(code === 0);
    });
  });
}

async function main(): Promise<boolean> {
  if (files.length > 1) {
    const twice = RARE_PROMPTS.filter((p, i) => RARE_PROMPTS.findIndex((q) => q.prompt === p.prompt) !== i);
    for (const p of twice) bad(`"${p.prompt}" is there twice`);
    const fine = await Promise.all(files.map(checkFile));
    return fine.every(Boolean) && problems === 0;
  }
  await checkAll();
  console.log(`\n${prompts.size} questions, ${total} answers, ${problems} problems`);
  return problems === 0;
}

void main().then((fine) => {
  if (files.length > 1) console.log(fine ? "ALL LISTS ARE FINE" : "THERE ARE PROBLEMS");
  process.exit(fine ? 0 : 1);
});
