// Which question a tile gets. Every game has its own idea of what makes a 600 harder than a 200.
import type { BoardGameId, TileValue } from "../../shared/board";
import { NUMBER_QUESTIONS, type NumberQuestion } from "../data/howMuchQuestions";
import { PROMPTS, type ListPrompt } from "../data/listPrompts";
import { PLACES, type Place } from "../data/places";
import { RARE_PROMPTS } from "../data/rare";
import type { RarePrompt } from "../data/rare/types";
import { FACT_QUESTIONS, TRICKY_QUESTIONS, type ChoiceQuestion } from "../data/runForItQuestions";
import { freshestFirst, type Seen } from "../questionHistory";
import { shuffled } from "../shuffle";

export const choiceKey = (q: ChoiceQuestion): string => q.prompt;

/** Tricky questions can be reasoned out together, facts you know or you don't. The 600s are facts with less time. */
export const choicesFor = (value: TileValue): readonly ChoiceQuestion[] => (value === 200 ? TRICKY_QUESTIONS : FACT_QUESTIONS);

// places.ts starts with the sights of the country, then those of Amman, and then come everyday corners.
const FIRST_AMMAN = PLACES.findIndex((p) => p.map === "amman");
const KNOWN_AMMAN = 28;
const placeLevel = (index: number): TileValue => (index < FIRST_AMMAN ? 200 : index < FIRST_AMMAN + KNOWN_AMMAN ? 400 : 600);
export const placesFor = (value: TileValue): readonly Place[] => PLACES.filter((_, i) => placeLevel(i) === value);

/** Close to home is easiest to guess, thousands are hardest. Years are not "thousands". */
const numberLevel = (q: NumberQuestion): TileValue => (q.unit !== "" && q.answer >= 1000 ? 600 : q.nearby ? 200 : 400);
export const numbersFor = (value: TileValue): readonly NumberQuestion[] => NUMBER_QUESTIONS.filter((q) => numberLevel(q) === value);

/** The longer the list, the longer it takes until nobody knows another one. */
const BY_LENGTH = [...PROMPTS].sort((a, b) => b.answers.length - a.answers.length);
export const listsFor = (value: TileValue): readonly ListPrompt[] => {
  const third = Math.ceil(BY_LENGTH.length / 3);
  const from = (value / 200 - 1) * third;
  return BY_LENGTH.slice(from, from + third);
};

export const raresFor = (value: TileValue): readonly RarePrompt[] => {
  const level = RARE_PROMPTS.filter((p) => p.level * 200 === value);
  return level.length > 0 ? level : RARE_PROMPTS;
};

/** False while a game has no questions at all, so it stays off the board. */
export const hasQuestions = (game: BoardGameId): boolean => game !== "through-the-roof" || RARE_PROMPTS.length > 0;

/** One of the questions this screen has not had yet, or had longest ago. */
export function draw<T>(list: readonly T[], keyOf: (question: T) => string, history: Seen): T {
  return freshestFirst(shuffled(list), keyOf, [history])[0];
}
