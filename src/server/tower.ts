// The rules of Tower. Pure: everything takes the time and gives back the next state.
import { COLLAPSE, ENTER, FALL, HOLD, TOWER_SEATS, TURN_LIMIT, dropped, type TowerSeat, type TowerView } from "../shared/tower";

/** `at`: when this stage began. */
export type Tower = TowerView & { at: number };

/** A tap may be this old when it arrives, and a clock this far ahead. Seconds. */
const LATE = 1.5;
const EARLY = 0.25;
/** The phone of the rider lets go by itself first. */
const LIMIT_GRACE = 0.8;

const newTower = (now: number, record: number): Tower => ({
  stage: "open",
  turn: 0,
  ms: 0,
  at: now,
  seats: [],
  riderId: null,
  blocks: [],
  drop: null,
  floors: 0,
  record,
  isRecord: false,
  winnerId: null,
});

const running = (tower: Tower): boolean => tower.stage === "swing" || tower.stage === "landed" || tower.stage === "fell";

/** The next one still in the game after `playerId`, going around the seats. */
function after(seats: readonly TowerSeat[], playerId: string | null): string | null {
  const from = seats.findIndex((s) => s.playerId === playerId);
  for (let i = 1; i <= seats.length; i++) {
    const seat = seats[(from + i + seats.length) % seats.length];
    if (seat.state === "in") return seat.playerId;
  }
  return null;
}

const swing = (tower: Tower, riderId: string | null, at: number): Tower => ({ ...tower, stage: "swing", turn: tower.turn + 1, riderId, drop: null, at });

const over = (tower: Tower, winnerId: string | null, now: number): Tower => ({ ...tower, stage: "over", riderId: null, drop: null, blocks: [], winnerId, at: now });

/** Null when there is no free seat. */
export function sitDown(tower: Tower | null, playerId: string, record: number, now: number): Tower | null {
  const seated = tower ?? newTower(now, record);
  if (seated.seats.some((s) => s.playerId === playerId)) return seated;
  if (seated.seats.length >= TOWER_SEATS) return null;
  return { ...seated, seats: [...seated.seats, { playerId, state: "next" }] };
}

/** Null when nobody is left. */
export function standUp(tower: Tower, playerId: string, now: number): Tower | null {
  const gone = tower.seats.find((s) => s.playerId === playerId);
  if (!gone) return tower;
  const seats = tower.seats.filter((s) => s !== gone);
  if (seats.length === 0) return null;
  const next: Tower = { ...tower, seats };
  if (!running(tower) || gone.state !== "in") return next;
  const left = seats.filter((s) => s.state === "in");
  // Out of a falling tower nobody has to be saved: that ends by itself.
  if (tower.stage === "fell") return next;
  if (left.length <= 1) return over({ ...next, floors: tower.blocks.length, isRecord: false }, left[0]?.playerId ?? null, now);
  // Asked with the old seats, because the one who left still knows where they sat.
  return tower.riderId === playerId && tower.stage === "swing" ? swing(next, after(tower.seats, playerId), now) : next;
}

/** Everybody who sits here plays. Alone it goes on until the first miss. */
export function startTower(tower: Tower, playerId: string, now: number): Tower | null {
  if (running(tower) || !tower.seats.some((s) => s.playerId === playerId)) return null;
  const seats = tower.seats.map((s): TowerSeat => ({ ...s, state: "in" }));
  // Not always the same one first: whoever comes after the last rider.
  return swing({ ...tower, seats, blocks: [], floors: 0, isRecord: false, winnerId: null }, seats[tower.turn % seats.length].playerId, now);
}

/** Null when that is not possible right now. */
export function letGo(tower: Tower, playerId: string, turn: unknown, t: unknown, now: number): Tower | null {
  if (tower.stage !== "swing" || tower.riderId !== playerId || turn !== tower.turn) return null;
  if (typeof t !== "number" || !Number.isFinite(t) || t < 0) return null;
  const mine = (now - tower.at) / 1000 - ENTER;
  if (t > mine + EARLY || t < mine - LATE) return null;
  return settle(tower, Math.min(t, TURN_LIMIT), now);
}

function settle(tower: Tower, t: number, now: number): Tower {
  const next: Tower = { ...tower, ...dropped(tower, t), at: now };
  if (next.stage !== "fell") return { ...next, record: Math.max(next.record, next.blocks.length), isRecord: next.blocks.length > tower.record || tower.isRecord };
  return { ...next, seats: next.seats.map((s): TowerSeat => (s.playerId === tower.riderId ? { ...s, state: "out" } : s)) };
}

/** The same object when nothing happens. */
export function tickTower(tower: Tower, now: number): Tower {
  const since = (now - tower.at) / 1000;
  if (tower.stage === "swing") return since > ENTER + TURN_LIMIT + LIMIT_GRACE ? settle(tower, TURN_LIMIT, now) : tower;
  if (tower.stage === "landed" && since >= FALL + HOLD) {
    // Counted from when it should have been, so a slow clock does not eat into the swing.
    return swing(tower, after(tower.seats, tower.riderId), tower.at + (FALL + HOLD) * 1000);
  }
  if (tower.stage !== "fell" || since < COLLAPSE) return tower;
  const left = tower.seats.filter((s) => s.state === "in");
  if (left.length <= 1) return over(tower, left[0]?.playerId ?? null, now);
  return swing({ ...tower, blocks: [], isRecord: false }, after(tower.seats, tower.riderId), now);
}

export function towerView({ at, ...tower }: Tower, now: number): TowerView {
  return { ...tower, ms: Math.max(0, now - at) };
}
