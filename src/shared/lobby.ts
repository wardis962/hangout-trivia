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
  | "plant"
  | "bench"
  | "aquarium"
  | "sidetable"
  | "majlis"
  | "coffee"
  | "brazier"
  | "lantern"
  | "chess"
  | "stool"
  | "beanbag";

/** Where the front of a seat points: up is away from the viewer. */
export type Facing = "up" | "down" | "left" | "right";

export interface Furniture extends Rect {
  kind: FurnitureKind;
  facing?: Facing;
  /** Which plant it is. */
  plant?: "monstera" | "snake" | "tree" | "olive";
}

/**
 * Solid furniture: avatars cannot walk through these. The corners are different on purpose: wardrobe and
 * fireplace, a reading spot, the TV, a Jordanian majlis and a chess table. Boxes cannot be rotated, so a
 * sofa that faces another way needs its half sizes swapped. Gaps people should fit through are wider than 1.
 */
export const FURNITURE: readonly Furniture[] = [
  // Back wall, left to right.
  { kind: "plant", plant: "olive", x: -9.35, y: -6.2, halfW: 0.45, halfH: 0.45 },
  { kind: "wardrobe", x: -7.4, y: -6.3, halfW: 1.3, halfH: 0.55 },
  { kind: "fireplace", x: -3.1, y: -6.45, halfW: 1.5, halfH: 0.55 },
  { kind: "bench", x: 0.1, y: -6.55, halfW: 1.15, halfH: 0.4 },
  { kind: "bookshelf", x: 2.95, y: -6.6, halfW: 1.1, halfH: 0.4 },
  { kind: "aquarium", x: 5.2, y: -6.5, halfW: 0.95, halfH: 0.45 },
  { kind: "tv", x: 7.85, y: -6.3, halfW: 1.5, halfH: 0.55 },
  // Reading spot.
  { kind: "armchair", facing: "left", x: 3.05, y: -4.3, halfW: 0.6, halfH: 0.6 },
  { kind: "lamp", x: 4, y: -4.75, halfW: 0.25, halfH: 0.25 },
  { kind: "sidetable", x: 4, y: -4.05, halfW: 0.28, halfH: 0.28 },
  // TV corner.
  { kind: "sofa", facing: "up", x: 7.5, y: -2.75, halfW: 1.8, halfH: 0.7 },
  { kind: "plant", plant: "snake", x: 9.4, y: -0.6, halfW: 0.42, halfH: 0.42 },
  // Middle.
  { kind: "table", x: 0, y: 0, halfW: 1.6, halfH: 1 },
  // Majlis.
  { kind: "lantern", x: -9.4, y: -0.1, halfW: 0.35, halfH: 0.35 },
  { kind: "majlis", facing: "down", x: -7.35, y: 0.1, halfW: 1.55, halfH: 0.5 },
  { kind: "majlis", facing: "right", x: -9.4, y: 2.45, halfW: 0.5, halfH: 1.95 },
  { kind: "coffee", x: -7.05, y: 2.45, halfW: 0.62, halfH: 0.62 },
  { kind: "brazier", x: -9.4, y: 4.95, halfW: 0.38, halfH: 0.38 },
  // Chess.
  { kind: "chess", x: 7.1, y: 2.3, halfW: 0.72, halfH: 0.55 },
  { kind: "stool", x: 5.85, y: 2.5, halfW: 0.34, halfH: 0.34 },
  { kind: "stool", x: 8.35, y: 2.05, halfW: 0.34, halfH: 0.34 },
  // Front corners.
  { kind: "plant", plant: "monstera", x: -9.4, y: 6.3, halfW: 0.45, halfH: 0.45 },
  { kind: "beanbag", x: 7.7, y: 5.6, halfW: 0.6, halfH: 0.55 },
  { kind: "plant", plant: "tree", x: 9.4, y: 6.3, halfW: 0.45, halfH: 0.45 },
];

/** Stations: stand on one to get the "Use" button. */
export const WARDROBE_ZONE: Rect = { x: -7.4, y: -4.6, halfW: 1.3, halfH: 0.9 };
/** Around the low table in the majlis, where Tower is played. */
export const TOWER_ZONE: Rect = { x: -7.05, y: 2.45, halfW: 1.9, halfH: 1.85 };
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
