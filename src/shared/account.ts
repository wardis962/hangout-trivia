// A player's own account: made by itself with the first name somebody types, and kept in the database.
// Saving it with a username and a PIN is optional. It is the only way back in after losing the phone.
import type { Equipped, Feats } from "./cosmetics";

/** What the server tells a player about themselves. Nobody else gets it. */
export interface AccountView {
  playerId: string;
  /** Null for a guest. */
  username: string | null;
  nickname: string;
  coins: number;
  /** Ids of everything they own: free, bought and won. */
  items: string[];
  equipped: Equipped;
  feats: Feats;
}

/** From before accounts, when coins were kept in the browser. */
export interface OldProfile {
  coins: number;
  items: string[];
  equipped: Equipped;
  feats: Feats;
}

/** Sent with every connection. */
export interface Hello {
  /** The secret of this device. The server keeps only its hash. */
  token: string;
  playerId: string;
  /** Empty before somebody typed a name: then there is no account yet. */
  nickname: string;
  old: OldProfile | null;
}

export type AccountError =
  | "OFFLINE"
  | "CANNOT_BUY"
  | "USERNAME_INVALID"
  | "USERNAME_TAKEN"
  | "PIN_INVALID"
  | "PIN_WEAK"
  | "WRONG_LOGIN"
  | "LOCKED";

export type AccountResult = { ok: true } | { ok: false; error: AccountError; /** Until they may try again. */ minutes?: number };

export interface Login {
  username: string;
  pin: string;
}

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 16;
export const PIN_MIN = 4;
export const PIN_MAX = 8;

/** One way to write each name, so "Sara" and "sara " are the same person. Null when it is no username. */
export function cleanUsername(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 64) return null;
  const name = raw.normalize("NFKC").trim().toLowerCase().replace(/[\u064b-\u065f\u0640]/g, "");
  return name.length >= USERNAME_MIN && name.length <= USERNAME_MAX && /^[\p{L}\p{N}_.-]+$/u.test(name) ? name : null;
}

/** Arabic keyboards type other digits. */
export const plainDigits = (raw: string): string =>
  raw.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

export function cleanPin(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 32) return null;
  const pin = plainDigits(raw.trim());
  return /^\d+$/.test(pin) && pin.length >= PIN_MIN && pin.length <= PIN_MAX ? pin : null;
}

/** The ones everybody tries first: 1111, 1234, 9876, 1212. */
export function isWeakPin(pin: string): boolean {
  const steps = new Set([...pin].slice(1).map((d, i) => (Number(d) - Number(pin[i]) + 10) % 10));
  if (steps.size === 1 && [0, 1, 9].includes([...steps][0])) return true;
  return pin.length % 2 === 0 && pin === pin.slice(0, 2).repeat(pin.length / 2);
}
