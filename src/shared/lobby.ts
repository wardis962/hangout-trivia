// Lobby geometry shared by client (movement, drawing) and server (validation).
// The lobby is a 2D plane; x grows right, y grows toward the viewer.

export const ROOM_HALF_WIDTH = 10;
export const ROOM_HALF_HEIGHT = 7;
export const AVATAR_RADIUS = 0.4;

/** Units per second. The server allows a little extra to absorb network jitter. */
export const MOVE_SPEED = 4;
export const MAX_SERVER_SPEED = MOVE_SPEED * 1.5;

/** Client sends its position and server broadcasts positions at this rate. */
export const SYNC_HZ = 12;
export const SYNC_INTERVAL_MS = Math.round(1000 / SYNC_HZ);

export interface Rect {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}

export type FurnitureKind =
  | "wardrobe"
  | "tv"
  | "bookshelf"
  | "fireplace"
  | "armchair"
  | "lamp"
  | "table"
  | "sofa"
  | "plant";

export interface Furniture extends Rect {
  kind: FurnitureKind;
}

/** Solid furniture: avatars cannot walk through these. */
export const FURNITURE: readonly Furniture[] = [
  { kind: "wardrobe", x: -7, y: -6.3, halfW: 1.3, halfH: 0.55 },
  { kind: "tv", x: 7, y: -6.3, halfW: 1.5, halfH: 0.55 },
  { kind: "fireplace", x: 0, y: -6.45, halfW: 1.5, halfH: 0.55 },
  { kind: "bookshelf", x: -3.6, y: -6.6, halfW: 1.1, halfH: 0.4 },
  { kind: "bookshelf", x: 3.6, y: -6.6, halfW: 1.1, halfH: 0.4 },
  { kind: "armchair", x: -2.8, y: -4, halfW: 0.6, halfH: 0.6 },
  { kind: "armchair", x: 2.8, y: -4, halfW: 0.6, halfH: 0.6 },
  { kind: "lamp", x: -6, y: -1.3, halfW: 0.25, halfH: 0.25 },
  { kind: "lamp", x: 6, y: -1.3, halfW: 0.25, halfH: 0.25 },
  { kind: "table", x: 0, y: 0, halfW: 1.6, halfH: 1 },
  { kind: "sofa", x: -6, y: 1.5, halfW: 0.7, halfH: 1.8 },
  { kind: "sofa", x: 6, y: 1.5, halfW: 0.7, halfH: 1.8 },
  { kind: "plant", x: -9.2, y: -6.2, halfW: 0.45, halfH: 0.45 },
  { kind: "plant", x: 9.2, y: -6.2, halfW: 0.45, halfH: 0.45 },
  { kind: "plant", x: -9.2, y: 6.2, halfW: 0.45, halfH: 0.45 },
  { kind: "plant", x: 9.2, y: 6.2, halfW: 0.45, halfH: 0.45 },
];

/** Stations: stand on one to get the "Use" button. */
export const WARDROBE_ZONE: Rect = { x: -7, y: -4.6, halfW: 1.3, halfH: 0.9 };
/** A ring around the center table, where the big ready button sits. */
export const READY_ZONE: Rect = { x: 0, y: 0, halfW: 2.7, halfH: 2.1 };
export const SPAWN_POINT = { x: 0, y: 3.5 };

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampToRoom(x: number, y: number): { x: number; y: number } {
  return {
    x: clamp(x, -ROOM_HALF_WIDTH + AVATAR_RADIUS, ROOM_HALF_WIDTH - AVATAR_RADIUS),
    y: clamp(y, -ROOM_HALF_HEIGHT + AVATAR_RADIUS, ROOM_HALF_HEIGHT - AVATAR_RADIUS),
  };
}

export function inRect(x: number, y: number, rect: Rect): boolean {
  return Math.abs(x - rect.x) <= rect.halfW && Math.abs(y - rect.y) <= rect.halfH;
}

function isBlocked(x: number, y: number): boolean {
  return FURNITURE.some(
    (f) => Math.abs(x - f.x) < f.halfW + AVATAR_RADIUS && Math.abs(y - f.y) < f.halfH + AVATAR_RADIUS,
  );
}

const SUBSTEP = 0.2;

/**
 * Walks from one point toward another in small steps, sliding along furniture and walls.
 * Small steps stop long moves from tunnelling through an obstacle.
 */
export function moveWithCollision(
  from: { x: number; y: number },
  to: { x: number; y: number },
): { x: number; y: number } {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / SUBSTEP));
  const dx = (to.x - from.x) / steps;
  const dy = (to.y - from.y) / steps;
  let { x, y } = from;
  for (let i = 0; i < steps; i++) {
    const nextX = clampToRoom(x + dx, y).x;
    if (!isBlocked(nextX, y)) x = nextX;
    const nextY = clampToRoom(x, y + dy).y;
    if (!isBlocked(x, nextY)) y = nextY;
  }
  return { x, y };
}
