import { FOOD } from "./food";
import { FUN } from "./fun";
import { JORDAN } from "./jordan";
import { MORE } from "./more";
import { PEOPLE } from "./people";
import type { RarePrompt } from "./types";
import { WORLD } from "./world";

export const RARE_PROMPTS: readonly RarePrompt[] = [...FOOD, ...JORDAN, ...FUN, ...WORLD, ...MORE, ...PEOPLE];
