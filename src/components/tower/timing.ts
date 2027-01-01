// Where everything in Tower is at any moment. Nothing here remembers anything, so a late phone catches up by itself.
import { ENTER, FALL, FLOOR, GAP, GROUND, REACH, swingAt, type TowerView } from "@/shared/tower";

/** Seconds since this stage began. */
export type Clock = () => number;

/** The camera looks from the front right, and a little from above. */
export const YAW = 0.42;
export const PITCH = 0.15;
/** The top of the stone the tower stands on. */
export const BASE_Y = 0.75;
/** Below the top of the tower nobody sees more floors than this. */
export const SHOWN = 15;

/** The bottom of a floor, counted from 0. */
export const yOf = (index: number): number => BASE_Y + index * FLOOR;

export const clamp01 = (k: number): number => Math.min(1, Math.max(0, k));
export const smooth = (k: number): number => {
  const c = clamp01(k);
  return c * c * (3 - 2 * c);
};
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Something heavy settling: 0 at the start, a dip, then ever smaller ones. */
export const settle = (since: number, speed = 17, calm = 6): number => (since < 0 ? 0 : Math.sin(since * speed) * Math.exp(-since * calm));

/** High towers move in the wind, and everything on top moves with them. */
export const swayAt = (y: number, time: number): number => Math.sin(time * 0.75) * 0.2 * Math.min(1, y / 26) ** 1.5;

/** The side it falls to. */
export const sideOf = (view: TowerView): number => {
  const top = view.blocks[view.blocks.length - 1] ?? GROUND;
  return (view.drop?.x ?? 1) >= top.x ? 1 : -1;
};

export interface Hanging {
  x: number;
  /** Its bottom. */
  y: number;
  tilt: number;
  /** How far the ropes are on their way up again. */
  ropes: number;
  /** Seconds since it touched down, or below 0. */
  landed: number;
}

const FALL_G = (2 * GAP) / FALL ** 2;

/** The floor that swings, falls or has just landed. `seen`: where it was on this screen when it was let go. */
export function hangingAt(view: TowerView, s: number, seen: number, out: Hanging): Hanging {
  const count = view.blocks.length;
  out.tilt = 0;
  out.ropes = 0;
  out.landed = -1;
  if (view.stage === "swing") {
    const t = s - ENTER;
    const side = Math.sign(swingAt(count, view.turn, 0));
    const away = t < 0 ? (1 - clamp01(s / ENTER)) ** 2.2 : 0;
    out.x = swingAt(count, view.turn, t) + side * away * 5;
    out.y = yOf(count) + GAP + away * 2.4;
    // It leans the way it is pulled.
    out.tilt = t < 0 ? side * away * 0.1 : (swingAt(count, view.turn, t + 0.05) - swingAt(count, view.turn, t - 0.05)) * -0.07;
    return out;
  }
  const from = view.drop?.x ?? 0;
  out.ropes = s;
  const near = mix(seen, from, clamp01(s / 0.09));
  if (view.stage === "landed") {
    const block = view.blocks[count - 1];
    const k = clamp01(s / FALL);
    out.landed = s - FALL;
    out.x = block.perfect ? mix(near, block.x, smooth(k)) : near;
    out.y = yOf(count - 1) + GAP * (1 - k * k);
    return out;
  }
  // A miss: it scrapes the edge and turns over on its way down.
  const side = sideOf(view);
  const after = Math.max(0, s - FALL);
  out.x = near + side * after * 1.5;
  out.y = yOf(count) + GAP - 0.5 * (s < FALL ? FALL_G : 15) * s * s - (s < FALL ? 0 : GAP - 7.5 * FALL * FALL);
  out.tilt = -side * after * 1.7;
  return out;
}

/** The little platform is under the rider this long after the drop, and brings them home. */
const CAUGHT = 1;
const HOME = 2.5;

/** The way of somebody who missed. `post` is where their platform waits. */
export function fallAt(view: TowerView, s: number, post: { x: number; y: number; z: number }, out: { x: number; y: number; z: number }): void {
  const side = sideOf(view);
  const t = Math.min(s, CAUGHT);
  const start = yOf(view.blocks.length) + GAP + FLOOR;
  const x = (view.drop?.x ?? 0) + side * (0.25 + t * 1.2);
  // Soft at the end: the platform gives way a little.
  const y = Math.max(0.5, start - 7.2 * t * t + Math.max(0, t - 0.8) * 5);
  const k = smooth((s - CAUGHT) / (HOME - CAUGHT));
  const dip = s > CAUGHT ? Math.exp(-(s - CAUGHT) * 5) * Math.sin((s - CAUGHT) * 9) * 0.5 : 0;
  // Never off the side of a phone.
  out.x = mix(Math.max(-2.7, Math.min(2.7, x)), post.x, k);
  out.y = mix(y, post.y, k) - dip;
  out.z = mix(0.9 * clamp01(t * 2), post.z, k);
}

/** When the platform sets off, and how far along it is. */
export const rescueAt = (s: number): number => smooth((s - 0.3) / (CAUGHT - 0.3));

/** When the tower gives in, and how long until the last floor of it lets go. */
export const LEAN = 0.75;
export const BREAK = 1.5;

/** How high the middle of everything is, for the camera and the platforms. */
export function topOf(view: TowerView, s: number): number {
  const count = view.blocks.length;
  if (view.stage === "swing") return yOf(count);
  if (view.stage === "landed") return yOf(s > FALL ? count : count - 1);
  if (view.stage === "fell") {
    // From high up it takes longer. The camera stays with what falls.
    const free = Math.max(0, s - BREAK);
    return Math.max(BASE_Y, mix(yOf(count), BASE_Y, smooth((free - 0.1) / 1.75)), yOf(count) - 7.5 * free * free);
  }
  return BASE_Y;
}

/** Posts next to the tower: beside each other on wide screens, above each other on phones. `low`: never further down than this. */
export function postAt(index: number, count: number, wide: boolean): { x: number; down: number; low: number; z: number } {
  const side = index % 2 === 0 ? -1 : 1;
  const row = Math.floor(index / 2);
  if (wide) return { x: side * (3.05 + row * 1.7), down: 1.75 + row * 0.5, low: 0.5, z: side * -0.5 - row * 0.5 };
  // Behind the swinging floor, which passes in front of the upper ones at the start.
  const under = Math.ceil((count - (index % 2)) / 2) - 1 - row;
  return { x: side * 2.55, down: 1.9 + row * 2.45, low: 0.5 + under * 2.45, z: under > 0 ? -1.9 : -0.9 };
}

export const HALF_WIDTH = REACH + 0.85;
