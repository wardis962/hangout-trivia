// Slapping people in the lounge, by tapping them. The server decides whether it lands.

export const SLAP_COOLDOWN_MS = 900;
/** How close you have to be. */
export const SLAP_REACH = 1.9;
/** The server is this much kinder, because it hears of every step a little late. */
export const SLAP_GRACE = 0.4;
/** How far it sends you flying. A phone held upright shows 2.5 to each side, and the landing should be seen. */
export const SLAP_PUSH = 1.1;
/** After a slap nobody can slap you again for this long, so a group cannot keep one player from moving. */
export const SLAP_SHIELD_MS = 1_200;

export interface Slap {
  id: number;
  playerId: string;
  targetId: string;
  /** From one to the other. 0 is toward the viewer, like the turn of a character. */
  angle: number;
  /** Where the other one lands. Null: too far away, nobody was hit. */
  to: { x: number; y: number } | null;
}
