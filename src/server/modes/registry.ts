import type { GameModeInfo } from "../../shared/types";
import { bluff } from "./bluff";
import { hotPotato } from "./hotPotato";
import { howMuch } from "./howMuch";
import { noDuplicates } from "./noDuplicates";
import { runForIt } from "./runForIt";
import { throughTheRoof } from "./throughTheRoof";
import type { GameModeHandler } from "./types";
import { whereInJordan } from "./whereInJordan";

const modes = new Map<string, GameModeHandler>();

export function registerMode(handler: GameModeHandler): void {
  if (modes.has(handler.info.id)) {
    throw new Error(`Mode already registered: ${handler.info.id}`);
  }
  modes.set(handler.info.id, handler);
}

export function getMode(id: string): GameModeHandler | undefined {
  return modes.get(id);
}

export function listModeInfo(): GameModeInfo[] {
  return Array.from(modes.values(), (m) => m.info);
}

registerMode(noDuplicates);
registerMode(hotPotato);
registerMode(runForIt);
registerMode(whereInJordan);
registerMode(bluff);
registerMode(howMuch);
registerMode(throughTheRoof);
