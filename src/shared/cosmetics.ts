// Cosmetics catalog. Ids are what travels over the wire and into localStorage.
// Owned items are one flat list of ids, so ids must be unique across kinds ("none" is free everywhere).

/** How fancy something is, 1 to 5. Free things are simple; what you pay for or win has more going on. */
export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVEL_NAMES: Record<Level, string> = { 1: "Basic", 2: "Cool", 3: "Premium", 4: "Elite", 5: "Legend" };

/** What a player has done so far. Counted in the browser, from what the server says about each game. */
export interface Feats {
  /** Games won against others. A whole Team Match counts as one. */
  wins: number;
  /** Times MVP of a Team Match. */
  mvps: number;
}

export interface CosmeticItem {
  id: string;
  name: string;
  price: number;
  /** Only shown in the shop. */
  tagline?: string;
  /** Cannot be bought: it is a reward for doing something this many times. */
  goal?: { feat: keyof Feats; count: number };
}

export interface ColorItem extends CosmeticItem {
  hex: string;
}

export interface CharacterItem extends CosmeticItem {
  tagline: string;
  /** What you get for the price, shown in the shop. */
  perks: readonly string[];
}

export const CHARACTERS: readonly CharacterItem[] = [
  { id: "ember", name: "Falafel", price: 0, tagline: "Hot, round and a bit crumbly", perks: ["Comes in its paper"] },
  { id: "mugsy", name: "Finjan", price: 0, tagline: "Small cup. Big opinions.", perks: ["A little steam"] },
  { id: "puff", name: "Majlis", price: 0, tagline: "The best seat in the house", perks: ["Squishy bounce"] },
  {
    id: "sprout",
    name: "Zaytouna",
    price: 150,
    tagline: "Older than your grandfather",
    perks: ["Swaying leaves", "Leaf trail", "Rains olives when it wins"],
  },
  {
    id: "glim",
    name: "Fanous",
    price: 250,
    tagline: "The brightest one in the room",
    perks: ["Lights up the floor", "Orbiting fireflies", "Glow follows its mood"],
  },
  {
    id: "rollo",
    name: "Zahar",
    price: 400,
    tagline: "Shesh besh every time",
    perks: ["Sky-drop entrance", "Tumbles as it walks", "Prismatic edges and aura", "Shockwave win show"],
  },
  {
    id: "nashmi",
    name: "Nashmi",
    price: 700,
    tagline: "Coffee first, then he wins. يا هلا",
    perks: ["Shemagh swings and flies", "Swings his masbaha", "Strokes his beard to think", "Dances dabke when he wins"],
  },
  {
    id: "jamal",
    name: "Jamal",
    price: 0,
    goal: { feat: "wins", count: 25 },
    tagline: "Walked here from Wadi Rum",
    perks: ["Golden glow", "Never stops chewing", "Jingles when he walks", "Stands up when he wins"],
  },
];

export const COLORS: readonly ColorItem[] = [
  { id: "orange", name: "Orange", hex: "#ff8a2b", price: 0 },
  { id: "blue", name: "Blue", hex: "#4f7cff", price: 0 },
  { id: "red", name: "Red", hex: "#ef4b4b", price: 50 },
  { id: "green", name: "Green", hex: "#3fbf6b", price: 50 },
  { id: "yellow", name: "Yellow", hex: "#f2c230", price: 100 },
  { id: "purple", name: "Purple", hex: "#9b5de5", price: 100 },
  { id: "pink", name: "Pink", hex: "#f472b6", price: 150 },
];

export const HATS: readonly CosmeticItem[] = [
  { id: "none", name: "No hat", price: 0 },
  { id: "cap", name: "Cap", price: 80 },
  { id: "cone", name: "Party cone", price: 120 },
  { id: "tophat", name: "Top hat", price: 200 },
  { id: "crown", name: "Crown", price: 400 },
  { id: "petra", name: "Petra Crown", price: 500, tagline: "Lit by candles. Rains gold when you win." },
  { id: "dallah", name: "Golden Dallah", price: 0, goal: { feat: "wins", count: 10 }, tagline: "Coffee for champions. It pours when you win." },
  { id: "mansaf", name: "Mansaf Tray", price: 0, goal: { feat: "mvps", count: 3 }, tagline: "Served only to the guest of honour." },
];

export const FACES: readonly CosmeticItem[] = [
  { id: "none", name: "Nothing", price: 0 },
  { id: "glasses", name: "Glasses", price: 60 },
  { id: "moustache", name: "Moustache", price: 90 },
  { id: "starshades", name: "Star shades", price: 160 },
  { id: "monocle", name: "Monocle", price: 220 },
  { id: "nashama", name: "Nashama Shades", price: 350, tagline: "Our flag, and it flashes when you win." },
];

export interface Equipped {
  character: string;
  color: string;
  hat: string;
  face: string;
}

export type CosmeticKind = keyof Equipped;

const CATALOG: Record<CosmeticKind, readonly CosmeticItem[]> = {
  character: CHARACTERS,
  color: COLORS,
  hat: HATS,
  face: FACES,
};

export const COSMETIC_KINDS: readonly CosmeticKind[] = ["character", "color", "hat", "face"];
export const DEFAULT_EQUIPPED: Equipped = { character: "ember", color: "orange", hat: "none", face: "none" };
/** Enough for one small thing. */
export const STARTING_COINS = 100;

/** Everyone owns every free item. Rewards have no price either, but they are not free. */
export const FREE_ITEM_IDS: readonly string[] = Array.from(
  new Set(COSMETIC_KINDS.flatMap((kind) => CATALOG[kind].filter((i) => i.price === 0 && !i.goal).map((i) => i.id))),
);

export const REWARDS: readonly (CosmeticItem & { kind: CosmeticKind; goal: NonNullable<CosmeticItem["goal"]> })[] = COSMETIC_KINDS.flatMap((kind) =>
  CATALOG[kind].flatMap((i) => (i.goal ? [{ ...i, kind, goal: i.goal }] : [])),
).sort((a, b) => a.goal.count - b.goal.count);

export function levelOf(item: CosmeticItem): Level {
  if (item.goal || item.price >= 500) return 5;
  return item.price >= 300 ? 4 : item.price >= 200 ? 3 : item.price > 0 ? 2 : 1;
}

/** Ids of the rewards these feats are enough for. */
export const earnedBy = (feats: Feats): string[] =>
  REWARDS.filter((i) => feats[i.goal.feat] >= i.goal.count).map((i) => i.id);

/** "7/10 wins" */
export function progressOf(goal: NonNullable<CosmeticItem["goal"]>, feats: Feats): string {
  return `${Math.min(feats[goal.feat], goal.count)}/${goal.count} ${goal.feat === "wins" ? "wins" : "MVPs"}`;
}

export function findItem(kind: CosmeticKind, id: string): CosmeticItem | undefined {
  return CATALOG[kind].find((i) => i.id === id);
}

export function findColor(id: string): ColorItem | undefined {
  return COLORS.find((c) => c.id === id);
}

export function isValidEquipped(value: unknown): value is Equipped {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return COSMETIC_KINDS.every((kind) => {
    const id = v[kind];
    return typeof id === "string" && findItem(kind, id) !== undefined;
  });
}
