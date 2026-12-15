// Cosmetics catalog. Ids are what travels over the wire and into localStorage.

export interface ColorItem {
  id: string;
  name: string;
  hex: string;
  price: number;
}

export interface HatItem {
  id: string;
  name: string;
  price: number;
}

export const COLORS: readonly ColorItem[] = [
  { id: "blue", name: "Blue", hex: "#4f7cff", price: 0 },
  { id: "red", name: "Red", hex: "#ef4b4b", price: 50 },
  { id: "green", name: "Green", hex: "#3fbf6b", price: 50 },
  { id: "yellow", name: "Yellow", hex: "#f2c230", price: 100 },
  { id: "purple", name: "Purple", hex: "#9b5de5", price: 100 },
  { id: "pink", name: "Pink", hex: "#f472b6", price: 150 },
];

export const HATS: readonly HatItem[] = [
  { id: "none", name: "No hat", price: 0 },
  { id: "cap", name: "Cap", price: 80 },
  { id: "cone", name: "Party cone", price: 120 },
  { id: "tophat", name: "Top hat", price: 200 },
  { id: "crown", name: "Crown", price: 400 },
];

export interface Equipped {
  color: string;
  hat: string;
}

export const DEFAULT_EQUIPPED: Equipped = { color: "blue", hat: "none" };
export const STARTING_COINS = 500;

export function findColor(id: string): ColorItem | undefined {
  return COLORS.find((c) => c.id === id);
}

export function findHat(id: string): HatItem | undefined {
  return HATS.find((h) => h.id === id);
}

export function isValidEquipped(value: unknown): value is Equipped {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.color === "string" &&
    typeof v.hat === "string" &&
    findColor(v.color) !== undefined &&
    findHat(v.hat) !== undefined
  );
}
