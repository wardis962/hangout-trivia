import type { GameModeInfo } from "../../shared/types";
import { noDuplicates } from "./noDuplicates";
import { runForIt } from "./runForIt";
import { thirtySeconds } from "./thirtySeconds";
import type { GameModeHandler } from "./types";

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
registerMode(thirtySeconds);
registerMode(runForIt);
