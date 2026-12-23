// Geometry of the Run For It! arena, shared by client (movement, drawing) and server (validation, verdicts).
// Same plane as the lobby: x grows right, y grows toward the viewer.

import { AVATAR_RADIUS, clamp } from "./lobby";

export const RUN_FOR_IT = "run-for-it";
export const ARENA_HALF_WIDTH = 4.4;
export const ARENA_HALF_HEIGHT = 4.9;
export const ZONE_COUNT = 4;

/** Middle of each zone, in reading order: top left, top right, bottom left, bottom right. */
export function zoneCenter(zone: number): { x: number; y: number } {
  return {
    x: (zone % 2 === 0 ? -1 : 1) * (ARENA_HALF_WIDTH / 2),
    y: (zone < 2 ? -1 : 1) * (ARENA_HALF_HEIGHT / 2),
  };
}

/** Every spot belongs to exactly one zone, so there is no safe line to hide on. */
export function zoneOf(x: number, y: number): number {
  return (y < 0 ? 0 : 2) + (x < 0 ? 0 : 1);
}

export function clampToArena(x: number, y: number): { x: number; y: number } {
  return {
    x: clamp(x, -ARENA_HALF_WIDTH + AVATAR_RADIUS, ARENA_HALF_WIDTH - AVATAR_RADIUS),
    y: clamp(y, -ARENA_HALF_HEIGHT + AVATAR_RADIUS, ARENA_HALF_HEIGHT - AVATAR_RADIUS),
  };
}

/** Starting places: a ring around the middle, so everyone is equally far from every zone. */
export function ringSpot(index: number, count: number): { x: number; y: number } {
  const angle = (index / Math.max(1, count)) * Math.PI * 2 + 0.4;
  const radius = count > 6 ? 1.6 : 1.1;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}
