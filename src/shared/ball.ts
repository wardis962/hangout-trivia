// The football in the lounge. It rolls the same way everywhere, so only kicks are sent, never its path.
import { AVATAR_RADIUS, FURNITURE, ROOM_HALF_HEIGHT, ROOM_HALF_WIDTH, type Rect } from "./lobby";

export const BALL_RADIUS = 0.24;
/** Next to where people arrive, so everybody finds it. */
export const BALL_START: Ball = { x: 1.9, y: 4.7, vx: 0, vy: 0 };
/** Somebody this close touches it. */
export const KICK_REACH = AVATAR_RADIUS + BALL_RADIUS;
/** The server is this much kinder: a runner and a rolling ball are both a little further than it knows. */
export const KICK_GRACE = 1.3;
export const KICK_COOLDOWN_MS = 200;
/** Running into it, and it rolling against someone who stands still. */
export const KICK_SPEED = 7.5;
export const TOUCH_SPEED = 2.6;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Kick extends Ball {
  playerId: string;
}

const STEP = 1 / 60;
const DRAG = 1.15;
const BOUNCE = 0.7;
const STOP = 0.12;

const hits = (x: number, y: number, radius: number, f: Rect): boolean => Math.abs(x - f.x) < f.halfW + radius && Math.abs(y - f.y) < f.halfH + radius;

/** No room here for something round and this big. */
const full = (x: number, y: number, radius: number): boolean =>
  Math.abs(x) > ROOM_HALF_WIDTH - radius || Math.abs(y) > ROOM_HALF_HEIGHT - radius || FURNITURE.some((f) => hits(x, y, radius, f));

/** Places around the ball from where somebody could kick it. */
const AROUND = Array.from({ length: 16 }, (_, i) => ({ x: Math.sin((i * Math.PI) / 8) * (KICK_REACH - 0.06), y: Math.cos((i * Math.PI) / 8) * (KICK_REACH - 0.06) }));

/** Gaps too narrow for people are closed for the ball too, or it would be lost behind the TV. */
function blocked(x: number, y: number): boolean {
  return full(x, y, BALL_RADIUS) || (full(x, y, AVATAR_RADIUS) && AROUND.every((a) => full(x + a.x, y + a.y, AVATAR_RADIUS)));
}

export const isRolling = (ball: Ball): boolean => ball.vx !== 0 || ball.vy !== 0;

/** One step of `STEP` seconds: rolls, slows down and bounces off walls and furniture. */
function step({ x, y, vx, vy }: Ball): Ball {
  const nextX = x + vx * STEP;
  if (blocked(nextX, y)) vx *= -BOUNCE;
  else x = nextX;
  const nextY = y + vy * STEP;
  if (blocked(x, nextY)) vy *= -BOUNCE;
  else y = nextY;
  const slower = Math.exp(-DRAG * STEP);
  vx *= slower;
  vy *= slower;
  return Math.hypot(vx, vy) < STOP ? { x, y, vx: 0, vy: 0 } : { x, y, vx, vy };
}

/** Where it is after `seconds`. `rest` is the time left over that was too short for a step. */
export function roll(ball: Ball, seconds: number): { ball: Ball; rest: number } {
  let rest = seconds;
  let now = ball;
  while (rest >= STEP && isRolling(now)) {
    now = step(now);
    rest -= STEP;
  }
  return { ball: now, rest: isRolling(now) ? rest : 0 };
}

/** `angle`: 0 is toward the viewer, like the turn of a character. */
export function kicked(ball: Ball, angle: number, soft: boolean): Ball {
  const speed = soft ? TOUCH_SPEED : KICK_SPEED;
  return { x: ball.x, y: ball.y, vx: Math.sin(angle) * speed, vy: Math.cos(angle) * speed };
}
