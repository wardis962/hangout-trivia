// Which question a tile gets. Every game has its own idea of what makes a 600 harder than a 200.
import type { BoardGameId, TileValue } from "../../shared/board";
import type { Lang } from "../../shared/lang";
import { NUMBER_QUESTIONS, type NumberQuestion } from "../data/howMuchQuestions";
import { PROMPTS, type ListPrompt } from "../data/listPrompts";
import { PLACES, type Place } from "../data/places";
import { RARE_PROMPTS } from "../data/rare";
import type { RarePrompt } from "../data/rare/types";
import { FACT_QUESTIONS, TRICKY_QUESTIONS, type ChoiceQuestion } from "../data/runForItQuestions";
import { inLang } from "../data/inLang";
import { freshestFirst, type Seen } from "../questionHistory";
import { shuffled } from "../shuffle";

/** Tricky questions can be reasoned out together, facts you know or you don't. The 600s are facts with less time. */
export const choicesFor = (value: TileValue): readonly ChoiceQuestion[] => (value === 200 ? TRICKY_QUESTIONS : FACT_QUESTIONS);

// places.ts starts with the sights of the country, then those of Amman, and then come everyday corners.
const FIRST_AMMAN = PLACES.findIndex((p) => p.map === "amman");
const KNOWN_AMMAN = 40;
const placeLevel = (index: number): TileValue => (index < FIRST_AMMAN ? 200 : index < FIRST_AMMAN + KNOWN_AMMAN ? 400 : 600);
export const placesFor = (value: TileValue): readonly Place[] => PLACES.filter((_, i) => placeLevel(i) === value);

/** Close to home is easiest to guess, thousands are hardest. Years are not "thousands". */
const numberLevel = (q: NumberQuestion): TileValue => (q.unit !== "" && q.answer >= 1000 ? 600 : q.nearby ? 200 : 400);
export const numbersFor = (value: TileValue): readonly NumberQuestion[] => NUMBER_QUESTIONS.filter((q) => numberLevel(q) === value);

/** Set by hand: there are hundreds of rivers, but nobody knows ten. Lists that are in neither are a 400. */
export const EASY_LISTS: ReadonlySet<string> = new Set([
  "Name a country",
  "Name an animal",
  "Name a capital city",
  "Name a language",
  "Name a body part",
  "Name a sport",
  "Name a hot or cold drink",
  "Name a color",
  "Name something you wear",
  "Name a feeling",
  "Name a car brand",
  "Name a technology company",
  "Name a piece of furniture",
  "Name something you find in a bathroom",
  "Name a way to get around: any vehicle or ride",
  "Name a city or town in Jordan",
  "Name a vegetable",
  "Name a fruit",
  "Name a family member, like 'uncle'",
  "Name a country in Europe",
]);
export const HARD_LISTS: ReadonlySet<string> = new Set([
  "Name an island",
  "Name a river",
  "Name a sea, gulf or ocean",
  "Name something in space: a planet, a star, anything up there",
  "Name a gemstone or something used in jewelry",
  "Name a chemical element",
  "Name a unit of measurement",
  "Name a country that has played at a football World Cup",
  "Name a capital city in Asia",
  "Name a US state",
  "Name an island country",
  "Name a country with no sea at all",
  "Name a US president",
  "Name a country in North or South America",
  "Name an NBA team",
  "Name a country that has hosted the Olympics or the football World Cup",
  "Name a country in the European Union",
  "Name a country on the Mediterranean Sea",
  "Name a country where Spanish is an official language",
  "Name a kind of bread or baked dough",
]);
const listLevel = ({ prompt }: ListPrompt): TileValue => (EASY_LISTS.has(prompt) ? 200 : HARD_LISTS.has(prompt) ? 600 : 400);
export const listsFor = (value: TileValue): readonly ListPrompt[] => PROMPTS.filter((p) => listLevel(p) === value);

export const raresFor = (value: TileValue): readonly RarePrompt[] => {
  const level = RARE_PROMPTS.filter((p) => p.level * 200 === value);
  return level.length > 0 ? level : RARE_PROMPTS;
};

/** False while a game has no questions at all, so it stays off the board. */
export const hasQuestions = (game: BoardGameId): boolean => game !== "through-the-roof" || RARE_PROMPTS.length > 0;

/** One of the questions this screen has not had yet, or had longest ago. */
export function draw<T extends object>(list: readonly T[], keyOf: (question: T) => string, history: Seen, lang?: Lang): T {
  return freshestFirst(shuffled(inLang(list, lang)), keyOf, [history])[0];
}
