// Remembers which questions every player has already been shown, so matches start with fresh ones.
// Kept in memory, and in a small file once loadHistory has been called, so it outlives restarts.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Question -> when it was last shown. */
export type Seen = ReadonlyMap<string, number>;

const players = new Map<string, Map<string, number>>();
let file: string | null = null;

/** Starts from what is saved at `path`, and saves there from now on. */
export function loadHistory(path: string): void {
  file = path;
  players.clear();
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    return; // nothing saved yet
  }
  try {
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null) throw new Error("not an object");
    for (const [playerId, seen] of Object.entries(saved)) {
      const times = Object.entries(seen ?? {}).filter((e): e is [string, number] => typeof e[1] === "number");
      players.set(playerId, new Map(times));
    }
  } catch (err) {
    console.warn("[server] question history is unreadable, starting over:", err);
  }
}

export function seenBy(playerId: string): Seen {
  return players.get(playerId) ?? new Map();
}

export function markSeen(playerIds: readonly string[], question: string, now: number): void {
  for (const id of playerIds) {
    const seen = players.get(id) ?? new Map<string, number>();
    players.set(id, seen.set(question, now));
  }
  save();
}

function save(): void {
  if (!file) return;
  try {
    mkdirSync(dirname(file), { recursive: true });
    // Written next to it first, so a crash halfway cannot ruin the real file.
    const temp = `${file}.tmp`;
    writeFileSync(temp, JSON.stringify(Object.fromEntries(Array.from(players, ([id, seen]) => [id, Object.fromEntries(seen)]))));
    renameSync(temp, file);
  } catch (err) {
    console.warn("[server] could not save the question history:", err);
  }
}

/**
 * Best questions for this group first: those the fewest of them have seen. Among equals, the half seen
 * longest ago comes first, in the order given. Shuffle before, so they never return in the same sequence.
 */
export function freshestFirst<T>(questions: readonly T[], keyOf: (question: T) => string, group: readonly Seen[]): T[] {
  const tiers = new Map<number, { question: T; place: number; last: number }[]>();
  questions.forEach((question, place) => {
    const times = group.flatMap((seen) => seen.get(keyOf(question)) ?? []);
    const tier = tiers.get(times.length) ?? [];
    tiers.set(times.length, tier);
    tier.push({ question, place, last: Math.max(0, ...times) });
  });
  return Array.from(tiers)
    .sort(([a], [b]) => a - b)
    .flatMap(([, tier]) => {
      tier.sort((a, b) => a.last - b.last);
      const older = tier.splice(0, Math.ceil(tier.length / 2)).sort((a, b) => a.place - b.place);
      return [...older, ...tier];
    })
    .map((x) => x.question);
}
