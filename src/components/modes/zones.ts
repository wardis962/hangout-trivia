// The four answers: same letter, color and corner on the floor and in the panel.

export const ZONE_LETTERS = ["A", "B", "C", "D"] as const;

export const ZONE_COLORS = [
  { base: "#ea3f55", deep: "#8a1428", pale: "#ff7d8b" },
  { base: "#2f86f2", deep: "#0f3f94", pale: "#74b4ff" },
  { base: "#f5a50f", deep: "#9a5600", pale: "#ffd05c" },
  { base: "#27b35f", deep: "#0b5f33", pale: "#6fe39a" },
] as const;
