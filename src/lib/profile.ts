// Guest profile in localStorage. Call only from effects / event handlers (client side).
export interface GuestProfile {
  playerId: string;
  nickname: string;
  xp: number;
  level: number;
  coins: number;
  unlockedCosmetics: string[];
  equippedCosmetics: Record<string, string>;
}

const KEY = "hangout-trivia:profile";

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

export function subscribeProfile(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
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

function readOrCreateProfile(): GuestProfile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestProfile>;
      if (typeof parsed.playerId === "string" && parsed.playerId.length >= 8) {
        return {
          playerId: parsed.playerId,
          nickname: typeof parsed.nickname === "string" ? parsed.nickname : "",
          xp: parsed.xp ?? 0,
          level: parsed.level ?? 1,
          coins: parsed.coins ?? 0,
          unlockedCosmetics: parsed.unlockedCosmetics ?? [],
          equippedCosmetics: parsed.equippedCosmetics ?? {},
        };
      }
    }
  } catch {
    // corrupted storage: fall through and create a fresh profile
  }
  const fresh: GuestProfile = {
    playerId: newPlayerId(),
    nickname: "",
    xp: 0,
    level: 1,
    coins: 0,
    unlockedCosmetics: [],
    equippedCosmetics: {},
  };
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
