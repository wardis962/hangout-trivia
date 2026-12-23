/** Run For It!: seconds the wrong floors shake before they break. */
export const DROP_BREAK_AT = 0.7;
/** And how long a character hangs in the air, legs running, before it notices. */
export const FALL_HANG = 0.5;

// Line-up used while a game is on. Kept free of three.js imports.
export const PER_ROW = 4;
export const SPOT_GAP = 2.2;
// Rows far enough apart that a speech bubble does not cover the heads behind it,
// starting just in front of the table so three rows still fit in the room.
export const ROW_GAP = 2.6;
export const STAGE_Y = 1.7;

/** Where the nth of `count` players stands while a game is on. */
export function stageSpot(index: number, count: number): { x: number; y: number } {
  const row = Math.floor(index / PER_ROW);
  const inRow = Math.min(PER_ROW, count - row * PER_ROW);
  return { x: ((index % PER_ROW) - (inRow - 1) / 2) * SPOT_GAP, y: STAGE_Y + row * ROW_GAP };
}
