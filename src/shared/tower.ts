// Tower, the side game in the corner of the lounge. Everybody takes turns riding a floor onto the tower.
// Where a floor is and what a drop does is worked out here, so every screen and the server agree.

export const TOWER_SEATS = 6;
/** How wide the first floor is, and how deep and high they all are. */
export const FULL = 2.6;
export const DEEP = 2;
export const FLOOR = 0.95;
/** How far a floor swings out to each side. */
export const REACH = 2.75;
/** It hangs this much above the tower. */
export const GAP = 0.85;

/** Seconds: the next floor comes in, it falls, and everybody looks at it. */
export const ENTER = 0.8;
export const FALL = 0.3;
export const HOLD = 0.5;
/** The rider falls, and then the whole tower. */
export const COLLAPSE = 3.6;
/** After this long the floor drops by itself. */
export const TURN_LIMIT = 9;

/** This close counts as perfect. */
const SNAP = 0.13;
/** Less than this left is a miss. */
const SLIVER = 0.14;
/** Perfect drops in a row, and from then on every one gives back some width. */
export const STREAK = 3;
const GROW = 0.22;

/** `x` is the middle. */
export interface Placed {
  x: number;
  w: number;
  /** Who brought it. */
  by: string;
  perfect: boolean;
}

export type Landing = { kind: "perfect" | "cut"; x: number; w: number } | { kind: "miss" };

export const GROUND: Placed = { x: 0, w: FULL, by: "", perfect: false };

/** Seconds for going there and back. Every floor is a little faster. */
export const periodOf = (floors: number): number => 1.75 + 1.95 * Math.exp(-floors / 16);

const ROUND = 0.96;
/** Where the floor hangs, `t` seconds after it started to swing. Steady in the middle, soft at the ends. */
export function swingAt(floors: number, turn: number, t: number): number {
  const way = turn % 2 === 0 ? 1 : -1;
  const wave = -Math.cos((Math.max(0, t) / periodOf(floors)) * Math.PI * 2);
  return (way * REACH * Math.asin(ROUND * wave)) / Math.asin(ROUND);
}

/** How many of the last floors were perfect. */
export function streakOf(blocks: readonly Placed[]): number {
  let n = 0;
  while (n < blocks.length && blocks[blocks.length - 1 - n].perfect) n++;
  return n;
}

/** What happens to a floor that is let go at `x`. */
export function landingAt(blocks: readonly Placed[], x: number): Landing {
  const top = blocks[blocks.length - 1] ?? GROUND;
  const off = x - top.x;
  if (Math.abs(off) <= SNAP) {
    const w = streakOf(blocks) + 1 >= STREAK ? Math.min(FULL, top.w + GROW) : top.w;
    return { kind: "perfect", x: top.x, w };
  }
  const w = top.w - Math.abs(off);
  return w < SLIVER ? { kind: "miss" } : { kind: "cut", x: top.x + off / 2, w };
}

/** open: people are sitting down. swing: somebody is up. landed and fell: what the last drop did. over: one is left. */
export type TowerStage = "open" | "swing" | "landed" | "fell" | "over";

export interface TowerSeat {
  playerId: string;
  /** in: still playing. out: has missed. next: sat down in the middle, and joins the next game. */
  state: "in" | "out" | "next";
}

/** The same for the whole room: nothing here is secret. */
export interface TowerView {
  stage: TowerStage;
  /** Goes up with every turn, and never starts over while people sit here. */
  turn: number;
  /** How long this stage had been going on when this was sent. */
  ms: number;
  seats: TowerSeat[];
  riderId: string | null;
  blocks: Placed[];
  /** Where the last floor was let go, and how wide it was. Only in landed and fell. */
  drop: { x: number; w: number } | null;
  /** Floors of the last finished tower. */
  floors: number;
  /** Of this room, in floors. */
  record: number;
  isRecord: boolean;
  /** Only in over, and only when there was somebody to beat. */
  winnerId: string | null;
}

/** "I let go, `t` seconds into the swing": what I saw counts, not when it arrived. */
export interface TowerDrop {
  turn: number;
  t: number;
}

/** What a drop does to the view. The server and the phone of the rider both use it. */
export function dropped(view: TowerView, t: number): TowerView {
  if (view.stage !== "swing" || !view.riderId) return view;
  const w = (view.blocks[view.blocks.length - 1] ?? GROUND).w;
  const x = swingAt(view.blocks.length, view.turn, t);
  const landing = landingAt(view.blocks, x);
  const drop = { x, w };
  if (landing.kind === "miss") return { ...view, stage: "fell", ms: 0, drop, floors: view.blocks.length };
  const block: Placed = { x: landing.x, w: landing.w, by: view.riderId, perfect: landing.kind === "perfect" };
  return { ...view, stage: "landed", ms: 0, drop, blocks: [...view.blocks, block] };
}
