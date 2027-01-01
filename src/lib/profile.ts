// What this browser knows about its player. The server has the real coins and items (see account.ts); this is a copy,
// so the screen has something to show before the connection is there. Call only from effects / event handlers.
import type { AccountView, Hello } from "@/shared/account";
import {
  DEFAULT_EQUIPPED,
  STARTING_COINS,
  FREE_ITEM_IDS,
  isValidEquipped,
  type CosmeticKind,
  type Equipped,
  type Feats,
} from "@/shared/cosmetics";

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
  /** Toward the rewards. */
  feats: Feats;
  /** Null for a guest. */
  username: string | null;
  /** The server has this player. Before, the coins were only in this browser. */
  linked: boolean;
}

const KEY = "hangout-trivia:profile";
/** The secret of this device. Whoever has it is this player. */
const TOKEN_KEY = "hangout-trivia:token";
/** The last profile from before accounts, just in case. */
const BACKUP_KEY = "hangout-trivia:profile-before-accounts";
const VERSION = 3;
/** Versions whose coins and items carry over. 2 had only colors and hats. */
const KEPT_VERSIONS: readonly (number | undefined)[] = [2, VERSION];

// crypto.randomUUID is unavailable on plain http://<lan-ip> (not a secure context),
// so build the id from getRandomValues, which works everywhere.
function randomHex(size: number): string {
  const bytes = new Uint8Array(size);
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
    feats: { wins: 0, mvps: 0 },
    username: null,
    linked: false,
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
          base.username = parsed.username ?? null;
          base.linked = parsed.linked === true;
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
  const fresh = freshProfile(randomHex(16), "");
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

/** Takes over what the server says. */
export function adoptAccount(account: AccountView): void {
  const profile = loadProfile();
  if (!profile.linked) {
    try {
      localStorage.setItem(BACKUP_KEY, JSON.stringify(profile));
    } catch {
      // no room for a copy: the server has everything anyway
    }
  }
  saveProfile({
    ...profile,
    playerId: account.playerId,
    nickname: account.nickname,
    username: account.username,
    coins: account.coins,
    unlockedCosmetics: account.items,
    equippedCosmetics: account.equipped,
    feats: account.feats,
    linked: true,
  });
}

/** Only for a browser that refuses to keep anything: then it is a new guest every time. */
let tokenInMemory: string | null = null;

function deviceToken(): string {
  try {
    const kept = localStorage.getItem(TOKEN_KEY);
    if (kept) return kept;
  } catch {
    // blocked: see above
  }
  tokenInMemory ??= randomHex(32);
  try {
    localStorage.setItem(TOKEN_KEY, tokenInMemory);
  } catch {
    // blocked: see above
  }
  return tokenInMemory;
}

/** Who this is, for the server. Asked again for every connection. */
export function sayHello(): Hello {
  const { playerId, nickname, linked, coins, unlockedCosmetics, equippedCosmetics, feats } = loadProfile();
  return {
    token: deviceToken(),
    playerId,
    nickname,
    old: linked ? null : { coins, items: unlockedCosmetics, equipped: equippedCosmetics, feats },
  };
}

/** After logging out: this browser is a new guest. */
export function startOver(): void {
  tokenInMemory = null;
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // blocked: nothing was kept
  }
  saveProfile(freshProfile(randomHex(16), ""));
}

/** Puts an owned item on, on this screen. Returns the new loadout, or null if not owned. */
export function equipCosmetic(kind: CosmeticKind, id: string): Equipped | null {
  const profile = loadProfile();
  if (!profile.unlockedCosmetics.includes(id)) return null;
  const equippedCosmetics: Equipped = { ...profile.equippedCosmetics, [kind]: id };
  saveProfile({ ...profile, equippedCosmetics });
  return equippedCosmetics;
}
