import type { ArRare } from "../types";
import { CLUBS_AR } from "./fun1";
import { PLAYERS_AR } from "./fun2";
import { ANIMATED_AR } from "./fun3";
import { GAMES_AR } from "./fun4";
import { HEROES_AR } from "./fun5";
import { SERIES_AR } from "./fun6";

/** By English prompt. */
export const FUN_AR: Readonly<Record<string, ArRare>> = {
  ...CLUBS_AR,
  ...PLAYERS_AR,
  ...ANIMATED_AR,
  ...GAMES_AR,
  ...HEROES_AR,
  ...SERIES_AR,
};
