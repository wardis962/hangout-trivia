// Guest profile in localStorage. Call only from effects / event handlers (client side).
import {
  DEFAULT_EQUIPPED,
  STARTING_COINS,
  FREE_ITEM_IDS,
  earnedBy,
  findItem,
  isValidEquipped,
  type CosmeticKind,
  type Equipped,
  type Feats,
} from "@/shared/cosmetics";
import type { Payout } from "@/shared/types";

export interface GuestProfile {
  version: number;
  playerId: string;
  nickname: string;
  xp: number;
  level: number;
  coins: number;
  /** Ids of owned items of every kind. */
  unlockedCosmetics: string[];
  equippedCosmetics: Equipped;
  /** Payouts already added to the coins, newest last. The server sends each one many times. */
  claimedPayouts: string[];
  /** Toward the rewards. */
  feats: Feats;
}

const KEY = "hangout-trivia:profile";
const VERSION = 3;
const MAX_CLAIMED = 60;
/** Versions whose coins and items carry over. 2 had only colors and hats. */
const KEPT_VERSIONS: readonly (number | undefined)[] = [2, VERSION];

// crypto.randomUUID is unavailable on plain http://<lan-ip> (not a secure context),
// so build the id from getRandomValues, which works everywhere.
function newPlayerId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Cached so useSyncExternalStore gets a stable snapshot between changes.
let cached: GuestProfile | null = null;
const listeners = new Set<() => void>();

/** Another tab bought or earned something: read it again, or this tab would undo it. */
function onStorage(e: StorageEvent): void {
  if (e.key !== KEY) return;
  cached = null;
  listeners.forEach((l) => l());
}

export function subscribeProfile(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** Snapshot for useSyncExternalStore (client). */
export function getProfileSnapshot(): GuestProfile {
  return loadProfile();
}

/** Server snapshot: there is no profile during SSR, so render the same empty UI as first client paint. */
export function getServerProfileSnapshot(): null {
  return null;
}

export function loadProfile(): GuestProfile {
  if (cached) return cached;
  cached = readOrCreateProfile();
  return cached;
}

function freshProfile(playerId: string, nickname: string): GuestProfile {
  return {
    version: VERSION,
    playerId,
    nickname,
    xp: 0,
    level: 1,
    coins: STARTING_COINS,
    unlockedCosmetics: [...FREE_ITEM_IDS],
    equippedCosmetics: { ...DEFAULT_EQUIPPED },
    claimedPayouts: [],
    feats: { wins: 0, mvps: 0 },
  };
}

function readOrCreateProfile(): GuestProfile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestProfile>;
      if (typeof parsed.playerId === "string" && parsed.playerId.length >= 8) {
        const base = freshProfile(parsed.playerId, typeof parsed.nickname === "string" ? parsed.nickname : "");
        // Profiles from before cosmetics existed (no version) get the starting coins.
        if (KEPT_VERSIONS.includes(parsed.version)) {
          base.xp = parsed.xp ?? 0;
          base.level = parsed.level ?? 1;
          base.coins = parsed.coins ?? STARTING_COINS;
          base.unlockedCosmetics = Array.from(
            new Set([...FREE_ITEM_IDS, ...(parsed.unlockedCosmetics ?? [])]),
          );
          base.claimedPayouts = parsed.claimedPayouts ?? [];
          base.feats = { ...base.feats, ...parsed.feats };
          // Slots added since the profile was saved get their default.
          const worn: unknown = { ...DEFAULT_EQUIPPED, ...parsed.equippedCosmetics };
          if (isValidEquipped(worn)) base.equippedCosmetics = worn;
        }
        persist(base);
        return base;
      }
    }
  } catch {
    // corrupted storage: fall through and create a fresh profile
  }
  const fresh = freshProfile(newPlayerId(), "");
  persist(fresh);
  return fresh;
}

export function saveProfile(profile: GuestProfile): void {
  cached = { ...profile };
  persist(cached);
  listeners.forEach((l) => l());
}

function persist(profile: GuestProfile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // storage full or blocked (private mode): play on without persistence
  }
}

/** Adds the coins and wins, and hands over rewards, of payouts that were not collected yet. Safe to call with the same ones again. */
export function claimPayouts(payouts: readonly Payout[]): void {
  const profile = loadProfile();
  const fresh = payouts.filter((p) => p.coins[profile.playerId] !== undefined && !profile.claimedPayouts.includes(p.id));
  if (fresh.length === 0) return;
  const feats: Feats = {
    wins: profile.feats.wins + fresh.filter((p) => p.winners?.includes(profile.playerId)).length,
    mvps: profile.feats.mvps + fresh.filter((p) => p.mvp === profile.playerId).length,
  };
  saveProfile({
    ...profile,
    feats,
    unlockedCosmetics: Array.from(new Set([...profile.unlockedCosmetics, ...earnedBy(feats)])),
    coins: profile.coins + fresh.reduce((sum, p) => sum + p.coins[profile.playerId], 0),
    claimedPayouts: [...profile.claimedPayouts, ...fresh.map((p) => p.id)].slice(-MAX_CLAIMED),
  });
}

/** Buys an item with coins. Returns false if already owned, unknown, a reward, or too expensive. */
export function buyCosmetic(kind: CosmeticKind, id: string): boolean {
  const profile = loadProfile();
  const item = findItem(kind, id);
  if (!item || item.goal || profile.unlockedCosmetics.includes(id) || profile.coins < item.price) return false;
  saveProfile({
    ...profile,
    coins: profile.coins - item.price,
    unlockedCosmetics: [...profile.unlockedCosmetics, id],
  });
  return true;
}

/** Equips an owned item. Returns the new loadout, or null if not owned. */
export function equipCosmetic(kind: CosmeticKind, id: string): Equipped | null {
  const profile = loadProfile();
  if (!profile.unlockedCosmetics.includes(id)) return null;
  const equippedCosmetics: Equipped = { ...profile.equippedCosmetics, [kind]: id };
  saveProfile({ ...profile, equippedCosmetics });
  return equippedCosmetics;
}
