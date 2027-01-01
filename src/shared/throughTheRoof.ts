// Tiers and points of Through the Roof!, shared by client (how high you fly) and server (verdicts).

export const THROUGH_THE_ROOF = "through-the-roof";

/** From what everybody says to the one golden answer of a question. */
export type RareTier = "common" | "good" | "rare" | "ultra" | "golden";

export interface TierInfo {
  name: string;
  points: number;
  /** Where the sofa launches you. */
  place: string;
}

export const TIERS: Record<RareTier, TierInfo> = {
  common: { name: "Common", points: 10, place: "Bonk! The ceiling" },
  good: { name: "Good", points: 30, place: "The neighbor's flat" },
  rare: { name: "Rare", points: 60, place: "The rooftop" },
  ultra: { name: "Ultra rare", points: 85, place: "The clouds" },
  golden: { name: "Golden", points: 100, place: "Space!" },
};

export const TIER_ORDER: readonly RareTier[] = ["common", "good", "rare", "ultra", "golden"];

/** How long people get to read the answers once everybody has landed. */
export const READ_MS = 4_500;

export interface FloorStop {
  /** Seconds after the launch begins: when people burst in from below, and when the camera moves on. */
  burstAt: number;
  leaveAt: number;
}

export interface Flight {
  /** One per floor, up to the highest anybody gets. */
  stops: FloorStop[];
  endAt: number;
}

/** The sofa squashes this long before it lets go. */
const SQUASH = 0.75;
/** From one floor to the next. */
const CLIMB = 0.38;
/** The camera only stays where somebody stays, and longer the rarer their answer is. By floor. */
const LOOK = [0.8, 0.8, 1.4, 1.65, 1];
const PASS = 0.15;
/** From bursting through the floor to standing on it. Rare answers get a real show. */
export const AIR = [0.65, 0.65, 1.1, 1.4, 0.65];

/** Which floor a tier ends on. Without a right answer the springs do nothing. */
export const floorOf = (tier: RareTier | null): number => (tier ? TIER_ORDER.indexOf(tier) : 0);

/** The camera visits the floors from low to high, so the best answer always comes last. */
export function flightOf(tiers: readonly (RareTier | null)[]): Flight {
  const floors = tiers.map(floorOf);
  const top = Math.max(0, ...floors);
  const stops: FloorStop[] = [];
  let at = SQUASH;
  for (let floor = 0; floor <= top; floor++) {
    const leaveAt = at + (floors.includes(floor) ? LOOK[floor] : PASS);
    stops.push({ burstAt: at, leaveAt });
    at = leaveAt + CLIMB;
  }
  return { stops, endAt: stops[top].burstAt + LOOK[top] };
}

/** Seconds until somebody with this tier has landed. */
export const landsAt = (flight: Flight, tier: RareTier | null): number => flight.stops[floorOf(tier)].burstAt + AIR[floorOf(tier)];
