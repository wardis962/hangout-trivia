// The database: PostgreSQL. Online it is the server at DATABASE_URL; on a laptop it is a small one in .data/db that needs no setup.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export interface Db {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  close(): Promise<void>;
  /** On somebody's laptop, not the one the world plays on. */
  local: boolean;
}

const TABLES = [
  `create table if not exists players (
    player_id text primary key,
    username text unique,
    pin_hash text,
    fails integer not null default 0,
    locked_until timestamptz,
    nickname text not null,
    coins integer not null check (coins >= 0),
    items text[] not null default '{}',
    equipped jsonb not null,
    wins integer not null default 0,
    mvps integer not null default 0,
    created_at timestamptz not null default now(),
    seen_at timestamptz not null default now()
  )`,
  // One per device that is logged in. Only the hash of its secret.
  `create table if not exists sessions (
    token_hash text primary key,
    player_id text not null references players (player_id) on delete cascade,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists sessions_player on sessions (player_id)`,
  // What was paid, so that trying again after an error never pays twice.
  `create table if not exists payouts (
    payout_id text not null,
    player_id text not null references players (player_id) on delete cascade,
    coins integer not null,
    paid_at timestamptz not null default now(),
    primary key (payout_id, player_id)
  )`,
  `create table if not exists seen_questions (
    player_id text not null,
    question text not null,
    seen_at double precision not null,
    primary key (player_id, question)
  )`,
];

const RETRY_MS = 5_000;

/**
 * Where to keep the database. Null: nowhere, and everybody plays without an account.
 * Test servers set HISTORY_FILE or DB_DIR, so they never touch the real one. "memory" is a real one that is gone afterwards.
 */
function place(): string | null {
  const dir = process.env.DB_DIR ?? (process.env.HISTORY_FILE === undefined ? ".data/db" : "");
  return dir === "" ? null : dir;
}

async function connect(dir: string): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 4_000, query_timeout: 8_000 });
    // A lost idle connection is replaced by itself. Without a listener it would end the server.
    pool.on("error", (err) => console.warn("[db] lost a connection:", err.message));
    return {
      query: async <T>(text: string, params: readonly unknown[] = []) => (await pool.query(text, [...params])).rows as T[],
      close: () => pool.end(),
      local: false,
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const inMemory = dir === "memory";
  if (!inMemory) mkdirSync(dirname(dir), { recursive: true });
  const lite = await PGlite.create(inMemory ? undefined : dir);
  return {
    query: async <T>(text: string, params: readonly unknown[] = []) => (await lite.query<T>(text, [...params])).rows,
    close: () => lite.close(),
    local: true,
  };
}

/** Keeps trying, because the database may start later than the game. Null when there is none to open. */
export async function openDb(): Promise<Db | null> {
  const dir = place();
  if (dir === null) return null;
  for (;;) {
    let db: Db | null = null;
    try {
      db = await connect(dir);
      for (const table of TABLES) await db.query(table);
      return db;
    } catch (err) {
      console.error("[db] not ready, trying again:", err instanceof Error ? err.message : err);
      await db?.close().catch(() => undefined);
      await new Promise((r) => setTimeout(r, RETRY_MS));
    }
  }
}
