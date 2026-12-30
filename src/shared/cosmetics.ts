// Cosmetics catalog. Ids are what travels over the wire and into localStorage.
// Owned items are one flat list of ids, so ids must be unique across kinds ("none" is free everywhere).

export type Rarity = "common" | "rare" | "epic" | "legendary" | "jordan";

export interface CosmeticItem {
  id: string;
  name: string;
  price: number;
  /** Only shown in the shop. Hats and faces have these when they are something special. */
  rarity?: Rarity;
  tagline?: string;
}

export interface ColorItem extends CosmeticItem {
  hex: string;
}

export interface CharacterItem extends CosmeticItem {
  rarity: Rarity;
  tagline: string;
  /** What you get for the price, shown in the shop. */
  perks: readonly string[];
}

export const CHARACTERS: readonly CharacterItem[] = [
  { id: "ember", name: "Ember", price: 0, rarity: "common", tagline: "Hopped out of the fireplace", perks: ["Soft flicker"] },
  { id: "mugsy", name: "Mugsy", price: 0, rarity: "common", tagline: "Hot cocoa, warm heart", perks: ["Bobbing marshmallows"] },
  { id: "puff", name: "Puff", price: 0, rarity: "common", tagline: "The comfiest cushion", perks: ["Squishy bounce"] },
  {
    id: "sprout",
    name: "Sprout",
    price: 150,
    rarity: "rare",
    tagline: "Someone finally watered it",
    perks: ["Swaying leaves", "Leaf trail", "Blooms when it wins"],
  },
  {
    id: "glim",
    name: "Glim",
    price: 250,
    rarity: "epic",
    tagline: "The brightest one in the room",
    perks: ["Lights up the floor", "Orbiting fireflies", "Glow follows its mood"],
  },
  {
    id: "rollo",
    name: "Rollo",
    price: 400,
    rarity: "legendary",
    tagline: "Luck is on its side. All six.",
    perks: ["Sky-drop entrance", "Tumbles as it walks", "Prismatic edges and aura", "Shockwave win show"],
  },
  {
    id: "nashmi",
    name: "Nashmi",
    price: 700,
    rarity: "jordan",
    tagline: "Coffee first, then he wins. يا هلا",
    perks: ["Fixes his shemagh", "Swings his masbaha", "Strokes his beard to think", "Dances dabke when he wins"],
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
  { id: "petra", name: "Petra Crown", price: 500, rarity: "jordan", tagline: "Lit by candles. Rains gold when you win." },
];

export const FACES: readonly CosmeticItem[] = [
  { id: "none", name: "Nothing", price: 0 },
  { id: "glasses", name: "Glasses", price: 60 },
  { id: "moustache", name: "Moustache", price: 90 },
  { id: "starshades", name: "Star shades", price: 160 },
  { id: "monocle", name: "Monocle", price: 220 },
  { id: "nashama", name: "Nashama Shades", price: 350, rarity: "jordan", tagline: "Our flag, and it flashes when you win." },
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

/** Everyone owns every free item. */
export const FREE_ITEM_IDS: readonly string[] = Array.from(
  new Set(COSMETIC_KINDS.flatMap((kind) => CATALOG[kind].filter((i) => i.price === 0).map((i) => i.id))),
);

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
