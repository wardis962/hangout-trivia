// Where everybody is at every moment of a launch. Pure math, no three.js.
import { AIR, floorOf, type Flight, type RareTier } from "@/shared/throughTheRoof";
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

/** How deep the cushion goes before it lets go. */
const DIP = 0.42;

/** How far the cushion is from where it rests. Down before the launch, then it wobbles out. */
export function springAt(t: number, launchAt: number): number {
  if (t < 0) return 0;
  if (t < launchAt) return -DIP * smooth(t / (launchAt * 0.75));
  const since = t - launchAt;
  return Math.cos(since * 21) * Math.exp(-since * 4.2) * (since < 0.07 ? -DIP + since * 12 : DIP);
}

export interface Moment {
  y: number;
  /** A cartwheel around the belly, on top of `tilt`. */
  flip: number;
  stretch: number;
  turn: number;
  tilt: number;
  pose: Pose;
}

/** How high above their floor people fly before they land on it. */
const PEAK = [0, 0, 3.3, 2.7, 1.9];
/** Clouds and space: how much of the time goes up. The rest is a slow way down. */
const UP = [0, 0, 0, 0.45, 0.5];
/** Where people float who will never land. */
const FLOAT = 0.7;
/** Up fast, and slower toward the top. */
const EASE = 2.2;

/** How far above their floor somebody is, `s` seconds after bursting through it. Smooth all the way. */
function riseOf(floor: number, s: number): number {
  const air = AIR[floor];
  if (floor === 1) {
    const k = clamp01(s / air);
    return -UNDER * (1 - k) + 9.2 * k * (1 - k);
  }
  if (floor === 2) {
    // Time nearly stands still at the top.
    const t = clamp01(s / air);
    const k = t + (0.55 * Math.sin(t * Math.PI * 2)) / (Math.PI * 2);
    return -UNDER * (1 - k) + 4 * PEAK[2] * k * (1 - k);
  }
  const up = UP[floor];
  if (s < up) return -UNDER + (UNDER + PEAK[floor]) * (1 - (1 - s / up) ** EASE);
  const low = floor === 4 ? FLOAT : 0;
  return low + (PEAK[floor] - low) * (1 - smooth((s - up) / (floor === 4 ? 1.5 : air - up)));
}

/** The speed people come through a floor with, so the way up and the show above it are one movement. */
const speedAt = (floor: number): number => riseOf(floor, 0.01) / 0.01 + UNDER / 0.01;

/** Where they wait is just below the next floor, or everybody would see them hang around. */
const RUN_UP = 0.15;

/** From one floor to the next in `time` seconds. */
function climb(from: number, to: number, time: number, s: number, speed: number): number {
  const way = to - from;
  if (time < 0.7) {
    // The camera comes along, so no waiting.
    const u = s / time;
    const slope = Math.min(2.8, (speed * time) / way);
    return from + way * (u + (slope - 1) * (2 * u ** 3 - 3 * u ** 2 + u));
  }
  // Somebody stays here: out of the picture at once, and a new run-up just before the next floor.
  const last = 0.2;
  const runUp = Math.min((speed * last) / 2, RUN_UP);
  const first = time - last;
  return s < first ? from + (way - runUp) * (1 - (1 - s / first) ** 6) : from + way - runUp + runUp * ((s - first) / last) ** 2;
}

const BONK = 0.24;
const FALL = 0.42;

/** `t` is seconds since the launch began, below 0 while people still think. `i` keeps them out of step. */
export function momentOf(flight: Flight, tier: RareTier | null, seat: Seat, t: number, i: number, waiting: Pose, into: Moment): Moment {
  const launchAt = flight.stops[0].burstAt;
  const rest = SEAT_Y + seat.rise;
  const onSeat = rest + springAt(t, launchAt);
  Object.assign(into, { y: onSeat, flip: 0, stretch: 1, turn: 0, tilt: 0, pose: waiting });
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
    let j = 0;
    while (flight.stops[j + 1].burstAt <= t) j++;
    const from = j === 0 ? rest - DIP : FLOOR_Y[j] - UNDER;
    const at = flight.stops[j].burstAt;
    into.y = climb(from, FLOOR_Y[j + 1] - UNDER, flight.stops[j + 1].burstAt - at, t - at, speedAt(j + 1));
    into.pose = "panic";
    into.stretch = 1.18;
    into.turn = Math.sin(t * 9 + i * 2) * 0.5;
    return into;
  }
  const s = t - burst;
  const base = FLOOR_Y[floor];
  into.y = base + riseOf(floor, s);
  if (floor === 4) {
    // No gravity up here.
    const k = smooth(s / 1.6);
    into.y += Math.sin(s * 1.5 + i) * 0.16 * k;
    into.turn = Math.sin(s * 0.8 + i) * 0.7 * k + (1 - k) * Math.PI * 2;
    into.tilt = Math.sin(s * 0.9 + i) * 0.3 * k;
    into.stretch = 1 + 0.18 * (1 - smooth(s / 0.5));
    into.pose = s < 0.5 ? "panic" : "cheer";
    return into;
  }
  const air = AIR[floor];
  const k = s / air;
  if (k < 1) {
    into.pose = "panic";
    if (floor === 1) {
      into.turn = k * Math.PI * 2;
      into.stretch = 1 + 0.18 * Math.abs(1 - 2 * k);
    } else if (floor === 2) {
      // One big cartwheel, and the arms go up as soon as the roof is below.
      into.flip = smooth((k - 0.12) / 0.7) * Math.PI * 2 * (i % 2 ? 1 : -1);
      into.stretch = 1 + 0.16 * (Math.abs(1 - 2 * k)) ** 2;
      if (k > 0.3) into.pose = "cheer";
    } else {
      // Two slow turns on the way down, like a leaf.
      into.turn = smooth(k) * Math.PI * 4;
      into.tilt = Math.sin(k * Math.PI * 3) * 0.26 * smooth(k * 3) * (1 - k);
      into.stretch = 1 + 0.18 * (1 - smooth(k * 3));
      if (k > 0.25) into.pose = "cheer";
    }
  } else {
    const after = s - air;
    const soft = floor === 3 ? 0.2 : 0.3;
    into.y = base - (floor === 3 ? Math.exp(-after * 2.6) * Math.sin(after * 7) * 0.34 : 0);
    into.stretch = 1 - soft * Math.exp(-after * 7) * Math.min(1, after / 0.05);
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
    // Along with whoever flies high, but not all the way: how high it is has to show.
    if (floor > 1 && t > burstAt && tiers.some((tier) => floorOf(tier) === floor)) y += Math.max(0, riseOf(floor, t - burstAt)) * 0.45;
  });
  return { y, shake };
}

export const BONK_AFTER = BONK;
