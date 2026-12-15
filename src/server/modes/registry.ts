import type { GameModeInfo } from "../../shared/types";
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

// Placeholder so MODE_SELECT has something to show. Real modes arrive in Milestone 3.
registerMode({
  info: {
    id: "stub",
    name: "Coming soon",
    description: "Placeholder mode. Real game modes arrive in Milestone 3.",
    supportsTeams: false,
  },
  init: () => null,
  handleAction: (state) => state,
  tick: (state) => state,
  isComplete: () => true,
  getResults: () => [],
});
