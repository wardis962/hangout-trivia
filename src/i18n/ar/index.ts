// Everything on the screen in Arabic, by its English text. Every part of the app has its own file.
import { BOARD } from "./board";
import { GAMES } from "./games";
import { LOBBY } from "./lobby";
import { PODIUM } from "./podium";
import { SHARED } from "./shared";

export const AR: Readonly<Record<string, string>> = { ...SHARED, ...LOBBY, ...GAMES, ...BOARD, ...PODIUM };
