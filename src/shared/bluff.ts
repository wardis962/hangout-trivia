// Points of Bluff, shared by the server (scoring) and the client (labels).
export const TRUTH_POINTS = 100;
export const FOOL_POINTS = 50;

/** At the reveal the lies are opened one by one. Only then comes the truth. */
export const OPEN_EVERY_MS = 450;
export const truthDelay = (lines: number): number => 600 + lines * OPEN_EVERY_MS;
