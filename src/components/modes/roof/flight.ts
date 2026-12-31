// Where everybody is at every moment of a launch. Pure math, no three.js.
import { floorOf, type Flight, type RareTier } from "@/shared/throughTheRoof";
import type { Pose } from "@/components/lobby/characters/motion";

/** What you stand on: the lounge, the neighbor's flat, the roof, the clouds, and nothing at all. */
export const FLOOR_Y = [0, 4.4, 8.8, 15.4, 23];
export const SLAB = 0.4;
/** The top of the sofa cushion at rest. */
export const SEAT_Y = 0.95;
export const COLUMN = 1.25;
export const PER_ROW = 6;
export const ROW_DEPTH = 1.3;
const ROW_RISE = 0.6;
/** Roughly how tall a character is, hat not included. */
const TALL = 1.4;
/** Heads touch the slab when the body is this far below the floor. */
const UNDER = 1.1;

export interface Seat {
  x: number;
  z: number;
  /** Sofas in the back stand a bit higher. */
  rise: number;
  column: number;
}

export function seatsFor(count: number): { seats: Seat[]; columns: number; rows: number; halfWidth: number } {
  const columns = Math.min(PER_ROW, Math.max(1, count));
  const rows = Math.max(1, Math.ceil(count / PER_ROW));
  const seats = Array.from({ length: count }, (_, i): Seat => {
    const row = Math.floor(i / PER_ROW);
    const column = i % PER_ROW;
    return { x: (column - (columns - 1) / 2) * COLUMN, z: -row * ROW_DEPTH, rise: row * ROW_RISE, column };
  });
  return { seats, columns, rows, halfWidth: Math.max(2.7, (columns * COLUMN) / 2 + 0.8) };
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
export const smooth = (n: number): number => {
  const k = clamp01(n);
  return k * k * (3 - 2 * k);
};

/** How far the cushion is from where it rests. Down before the launch, then it wobbles out. */
export function springAt(t: number, launchAt: number): number {
  if (t < 0) return 0;
  if (t < launchAt) return -0.42 * smooth(t / (launchAt * 0.75));
  const since = t - launchAt;
  return Math.cos(since * 21) * Math.exp(-since * 4.2) * (since < 0.07 ? -0.42 + since * 12 : 0.42);
}

export interface Moment {
  y: number;
  stretch: number;
  turn: number;
  tilt: number;
  pose: Pose;
}

const BONK = 0.24;
const FALL = 0.42;

/** `t` is seconds since the launch began, below 0 while people still think. `i` keeps them out of step. */
export function momentOf(flight: Flight, tier: RareTier | null, seat: Seat, t: number, i: number, waiting: Pose, into: Moment): Moment {
  const launchAt = flight.stops[0].burstAt;
  const rest = SEAT_Y + seat.rise;
  const onSeat = rest + springAt(t, launchAt);
  Object.assign(into, { y: onSeat, stretch: 1, turn: 0, tilt: 0, pose: waiting });
  if (t < 0) return into;
  if (t < launchAt) {
    into.stretch = 1 - 0.26 * smooth(t / (launchAt * 0.75));
    into.pose = "idle";
    return into;
  }
  if (tier === null) {
    // Pffft.
    into.pose = "slump";
    return into;
  }
  const floor = floorOf(tier);
  if (floor === 0) {
    const s = t - launchAt;
    const ceiling = FLOOR_Y[1] - SLAB - TALL;
    if (s < BONK) {
      into.y = onSeat + (ceiling - onSeat) * (1 - (1 - s / BONK) ** 2);
      into.pose = "panic";
      into.stretch = 1.15;
    } else if (s < BONK + 0.1) {
      into.y = ceiling + 0.25;
      into.stretch = 0.62;
      into.pose = "panic";
    } else {
      const k = clamp01((s - BONK - 0.1) / FALL);
      into.y = ceiling + (onSeat - ceiling) * k * k;
      into.pose = "slump";
      into.tilt = k < 1 ? Math.sin(s * 20 + i) * 0.2 : 0;
      if (k >= 1) into.stretch = 1 - 0.25 * Math.exp(-(s - BONK - 0.1 - FALL) * 9);
    }
    return into;
  }

  const burst = flight.stops[floor].burstAt;
  if (t < burst) {
    // Fast right after every floor, so whoever goes on is out of the picture before the camera follows.
    let j = 0;
    while (flight.stops[j + 1].burstAt <= t) j++;
    const from = j === 0 ? rest : FLOOR_Y[j] - UNDER;
    const u = (t - flight.stops[j].burstAt) / (flight.stops[j + 1].burstAt - flight.stops[j].burstAt);
    into.y = from + (FLOOR_Y[j + 1] - UNDER - from) * u ** 0.55;
    into.pose = "panic";
    into.stretch = 1.18;
    into.turn = Math.sin(t * 9 + i * 2) * 0.5;
    return into;
  }
  const s = t - burst;
  const base = FLOOR_Y[floor];
  if (floor === 4) {
    // No gravity up here.
    const k = 1 - (1 - clamp01(s / 1.1)) ** 3;
    into.y = base - UNDER + (UNDER + 0.7) * k + Math.sin(s * 1.5 + i) * 0.16 * k;
    into.turn = Math.sin(s * 0.8 + i) * 0.7;
    into.tilt = Math.sin(s * 0.9 + i) * 0.3 * k;
    into.pose = s < 0.5 ? "panic" : "cheer";
    return into;
  }
  const air = 0.65;
  const k = s / air;
  if (k < 1) {
    into.y = base - UNDER * (1 - k) + 9.2 * k * (1 - k);
    into.turn = k * Math.PI * 2;
    into.stretch = 1 + 0.18 * Math.abs(1 - 2 * k);
    into.pose = "panic";
  } else {
    const after = s - air;
    const soft = floor === 3 ? 0.5 : 0.22;
    into.y = base - (floor === 3 ? Math.exp(-after * 3) * Math.cos(after * 9) * soft * 0.6 : 0);
    into.stretch = 1 - soft * Math.exp(-after * 9);
    into.pose = floor === 1 ? "idle" : "cheer";
  }
  return into;
}

/** The floor in the picture, as a height, and the shake of the building. */
export function cameraOf(flight: Flight, tiers: readonly (RareTier | null)[], t: number): { y: number; shake: number } {
  const { stops } = flight;
  let y = FLOOR_Y[0];
  let shake = 0;
  stops.forEach(({ burstAt, leaveAt }, floor) => {
    if (floor > 0) y += (FLOOR_Y[floor] - FLOOR_Y[floor - 1]) * smooth((t - stops[floor - 1].leaveAt) / (burstAt - stops[floor - 1].leaveAt));
    // Something breaks on the way in, or heads hit the ceiling.
    const hit = floor === 0 ? (tiers.includes("common") ? burstAt + BONK : Infinity) : floor < 3 ? burstAt : Infinity;
    if (t > hit && t < leaveAt + 0.3) shake += Math.exp(-(t - hit) * 7) * 0.16;
  });
  return { y, shake };
}

export const BONK_AFTER = BONK;
