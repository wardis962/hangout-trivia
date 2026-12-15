// Lobby geometry shared by client (movement, drawing) and server (clamping).
// The lobby is a 2D plane; x grows right, y grows toward the viewer.

export const ROOM_HALF_WIDTH = 6;
export const ROOM_HALF_HEIGHT = 4;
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

export const WARDROBE_ZONE: Rect = { x: -3.8, y: -2.4, halfW: 1.4, halfH: 1.1 };
export const READY_PAD_ZONE: Rect = { x: 3.8, y: -2.4, halfW: 1.4, halfH: 1.1 };
export const SPAWN_POINT = { x: 0, y: 2 };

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
