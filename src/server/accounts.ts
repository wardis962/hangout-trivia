// Everybody's coins, items and logins. What is loaded here is always current; the database follows a moment later,
// one change after the other for each player. Amounts are only ever added or taken away, never overwritten.
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cleanPin, cleanUsername, isWeakPin, type AccountError, type AccountResult, type AccountView, type Hello } from "../shared/account";
import {
  COSMETIC_KINDS,
  DEFAULT_EQUIPPED,
  FREE_ITEM_IDS,
  STARTING_COINS,
  earnedBy,
  findItem,
  isValidEquipped,
  type Equipped,
  type Feats,
} from "../shared/cosmetics";
import { isPlayerId, normalizeNickname } from "./names";
import type { Db } from "./db";
import { allSeen, forgetSeen, loadHistory, recallSeen } from "./questionHistory";

export interface Account {
  playerId: string;
  username: string | null;
  nickname: string;
  coins: number;
  /** Only what was bought. Free things and rewards follow from the rest. */
  bought: string[];
  equipped: Equipped;
  feats: Feats;
  usedAt: number;
}

/** One player's share of a payout. */
export interface Owed {
  payoutId: string;
  playerId: string;
  coins: number;
  win: boolean;
  mvp: boolean;
}

interface Row {
  player_id: string;
  username: string | null;
  nickname: string;
  coins: number;
  items: string[];
  equipped: unknown;
  wins: number;
  mvps: number;
}

const COLUMNS = "player_id, username, nickname, coins, items, equipped, wins, mvps";
/** The first lock. The next ones are longer. */
const PIN_LOCK_MS = Number(process.env.PIN_LOCK_MS ?? 15 * 60_000);
const TRIES_PER_LOCK = 5;
/** Loaded accounts of people who left are dropped after this. */
const IDLE_MS = 10 * 60_000;
const RETRIES_MS = [500, 1_000, 2_000, 5_000, 10_000, 30_000];
/** Nobody earned more than this before accounts existed. */
const MAX_OLD_COINS = 20_000;
/** Long enough for a whole evening in front of one screen. */
const STRANGER_MS = 3 * 60 * 60_000;

let db: Db | null = null;
const accounts = new Map<string, Account>();
/** Screens without an account, like a laptop that only plays Team Match, and when they were last used. Only their questions are kept. */
const strangers = new Map<string, number>();
/** Hash of a device's secret -> player, for everybody who is loaded. */
const devices = new Map<string, string>();
/** The last thing in line for each player. */
const lines = new Map<string, Promise<void>>();
const greetings = new Map<string, Promise<Account | null>>();
let changed: (account: Account) => void = () => undefined;
let opened: () => void = () => undefined;
/** Whoever connects while the database is still opening waits for it. */
const ready = new Promise<void>((resolve) => (opened = resolve));

/** Accounts work from now on. Without a database everybody plays without one. `onChange` hears about every change, right away. */
export function startAccounts(from: Db | null, onChange: (account: Account) => void): void {
  db = from;
  changed = onChange;
  opened();
}

const ownedBy = (a: Pick<Account, "bought" | "feats">): string[] => Array.from(new Set([...FREE_ITEM_IDS, ...a.bought, ...earnedBy(a.feats)]));

/** Without an account there are only the free things. */
export const ownedOf = (account: Account | undefined): ReadonlySet<string> => new Set(account ? ownedBy(account) : FREE_ITEM_IDS);

const wears = (equipped: Equipped, owned: ReadonlySet<string>): boolean => COSMETIC_KINDS.every((kind) => owned.has(equipped[kind]));

export const accountOf = (playerId: string | null | undefined): Account | undefined => (playerId ? accounts.get(playerId) : undefined);

export const viewOf = (a: Account): AccountView => ({
  playerId: a.playerId,
  username: a.username,
  nickname: a.nickname,
  coins: a.coins,
  items: ownedBy(a),
  equipped: a.equipped,
  feats: a.feats,
});

/** Waits until everything before it is done for this player, so nothing overtakes. */
function inLine<T>(playerId: string, job: () => Promise<T>): Promise<T> {
  const turn = (lines.get(playerId) ?? Promise.resolve()).then(job);
  const tail = turn.then(
    () => undefined,
    () => undefined,
  );
  lines.set(playerId, tail);
  void tail.then(() => {
    if (lines.get(playerId) === tail) lines.delete(playerId);
  });
  return turn;
}

/** Saves in the background, and tries again when the database is away for a moment. */
function later(playerId: string, job: (db: Db) => Promise<unknown>): void {
  const keepTrying = async (): Promise<void> => {
    for (let n = 0; db; n++) {
      try {
        await job(db);
        return;
      } catch (err) {
        console.warn("[accounts] could not save:", err instanceof Error ? err.message : err);
        if (n >= RETRIES_MS.length) return;
        await new Promise((r) => setTimeout(r, RETRIES_MS[n]));
      }
    }
  };
  void inLine(playerId, keepTrying);
}

/** Resolves when everything is saved. */
export const saved = async (): Promise<void> => void (await Promise.all(lines.values()));

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/** Which device this is, without giving away its secret. Null when it sent none. */
export function deviceOf(hello: Partial<Hello> | undefined): string | null {
  const token = hello?.token;
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token) ? hashToken(token) : null;
}

function accountFrom(row: Row): Account {
  const feats = { wins: row.wins, mvps: row.mvps };
  const owned = new Set(ownedBy({ bought: row.items, feats }));
  const equipped = isValidEquipped(row.equipped) && wears(row.equipped, owned) ? row.equipped : { ...DEFAULT_EQUIPPED };
  return { playerId: row.player_id, username: row.username, nickname: row.nickname, coins: row.coins, bought: row.items, equipped, feats, usedAt: Date.now() };
}

async function recall(playerId: string, from: Db): Promise<void> {
  const seen = await from.query<{ question: string; seen_at: number }>("select question, seen_at from seen_questions where player_id = $1", [playerId]);
  recallSeen(playerId, seen.map((s) => [s.question, s.seen_at]));
}

/** Puts an account in memory. In line, so a payout on its way is either in the row already or comes after. */
function load(playerId: string, from: Db): Promise<Account | null> {
  return inLine(playerId, async () => {
    const here = accounts.get(playerId);
    if (here) return here;
    const [row] = await from.query<Row>(`update players set seen_at = now() where player_id = $1 returning ${COLUMNS}`, [playerId]);
    if (!row) return null;
    await recall(playerId, from);
    const account = accountFrom(row);
    accounts.set(playerId, account);
    return account;
  });
}

/** What a browser from before accounts says it had. Only believed on a laptop among friends. */
function startFrom(old: unknown): Pick<Account, "coins" | "bought" | "equipped" | "feats"> {
  const fresh = { coins: STARTING_COINS, bought: [], equipped: { ...DEFAULT_EQUIPPED }, feats: { wins: 0, mvps: 0 } };
  if (!db?.local || typeof old !== "object" || old === null) return fresh;
  const { coins, items, equipped, feats } = old as Record<string, unknown>;
  const count = (raw: unknown, max: number): number | null => (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw <= max ? raw : null);
  const { wins, mvps } = (typeof feats === "object" && feats !== null ? feats : {}) as Record<string, unknown>;
  const had = count(coins, MAX_OLD_COINS);
  if (had === null || !Array.isArray(items)) return fresh;
  const mine = {
    coins: had,
    bought: Array.from(new Set(items.filter((id): id is string => typeof id === "string" && COSMETIC_KINDS.some((kind) => (findItem(kind, id)?.price ?? 0) > 0)))),
    feats: { wins: count(wins, 1_000) ?? 0, mvps: count(mvps, 1_000) ?? 0 },
  };
  const worn = isValidEquipped(equipped) && wears(equipped, new Set(ownedBy(mine))) ? equipped : fresh.equipped;
  return { ...mine, equipped: worn };
}

async function create(device: string, hello: Partial<Hello>, nickname: string, to: Db): Promise<string | null> {
  const start = startFrom(hello.old);
  // Player ids are no secret. One that already has an account gets you a new id, never that account.
  for (const playerId of [isPlayerId(hello.playerId) ? hello.playerId : randomUUID(), randomUUID()]) {
    const [made] = await to.query<{ player_id: string }>(
      `with p as (
        insert into players (player_id, nickname, coins, items, equipped, wins, mvps) values ($1, $2, $3, $4, $5::jsonb, $6, $7)
        on conflict do nothing returning player_id
      )
      insert into sessions (token_hash, player_id) select $8, player_id from p returning player_id`,
      [playerId, nickname, start.coins, start.bought, JSON.stringify(start.equipped), start.feats.wins, start.feats.mvps, device],
    );
    if (made) return made.player_id;
  }
  return null;
}

async function greet(device: string, hello: Partial<Hello>, mayCreate: () => boolean): Promise<Account | null> {
  const known = accountOf(devices.get(device));
  if (known) return known;
  await ready;
  const from = db;
  if (!from) return null;
  const [session] = await from.query<{ player_id: string }>("select player_id from sessions where token_hash = $1", [device]);
  const nickname = normalizeNickname(hello.nickname);
  // Somebody who only looks at the home page needs no account yet.
  const playerId = session?.player_id ?? (nickname && mayCreate() ? await create(device, hello, nickname, from) : null);
  const account = playerId ? await load(playerId, from) : null;
  if (account) devices.set(device, account.playerId);
  else if (isPlayerId(hello.playerId)) await meetStranger(hello.playerId, from);
  return account;
}

async function meetStranger(playerId: string, from: Db): Promise<void> {
  if (!strangers.has(playerId)) {
    const [somebody] = await from.query("select 1 from players where player_id = $1", [playerId]);
    // Their history is theirs.
    if (somebody) return;
    await recall(playerId, from);
  }
  strangers.set(playerId, Date.now());
}

/** The account of a device that connects. Makes one with the first name. Two tabs at once get the same one. */
export function hello(device: string, hello: Partial<Hello>, mayCreate: () => boolean): Promise<Account | null> {
  const busy = greetings.get(device);
  // The one before may have been without a name.
  const turn = (busy ? busy.catch(() => null).then((a) => a ?? greet(device, hello, mayCreate)) : greet(device, hello, mayCreate)).then((account) => {
    if (account) account.usedAt = Date.now();
    return account;
  });
  greetings.set(device, turn);
  const done = (): void => {
    if (greetings.get(device) === turn) greetings.delete(device);
  };
  turn.then(done, done);
  return turn;
}

/** Hands out coins and wins. Counts at once for everybody who is here. */
export function award(owed: readonly Owed[]): void {
  for (const o of owed) {
    const add = (a: Account): void => {
      a.coins += o.coins;
      a.feats = { wins: a.feats.wins + (o.win ? 1 : 0), mvps: a.feats.mvps + (o.mvp ? 1 : 0) };
      changed(a);
    };
    const here = accounts.get(o.playerId);
    if (here) add(here);
    later(o.playerId, async (to) => {
      await to.query(
        `with paid as (insert into payouts (payout_id, player_id, coins) values ($1, $2, $3) on conflict do nothing returning player_id)
        update players set coins = coins + $3, wins = wins + $4, mvps = mvps + $5 where player_id in (select player_id from paid)`,
        [o.payoutId, o.playerId, o.coins, o.win ? 1 : 0, o.mvp ? 1 : 0],
      );
      // They came back while this was waiting, and were loaded without it.
      const back = here ? undefined : accounts.get(o.playerId);
      if (back) add(back);
    });
  }
}

const no = (error: AccountError): AccountResult => ({ ok: false, error });

export async function buy(playerId: string, kind: unknown, itemId: unknown): Promise<AccountResult> {
  const item = typeof itemId === "string" ? COSMETIC_KINDS.filter((k) => k === kind).map((k) => findItem(k, itemId))[0] : undefined;
  if (!item || item.goal || item.price <= 0) return no("CANNOT_BUY");
  const from = db;
  if (!from) return no("OFFLINE");
  return inLine(playerId, async () => {
    const [paid] = await from.query<{ coins: number }>(
      `update players set coins = coins - $2, items = array_append(items, $3)
      where player_id = $1 and coins >= $2 and not ($3 = any (items)) returning coins`,
      [playerId, item.price, item.id],
    );
    if (!paid) return no("CANNOT_BUY");
    const account = accounts.get(playerId);
    if (account) {
      account.coins -= item.price;
      account.bought = [...account.bought, item.id];
      changed(account);
    }
    return { ok: true };
  });
}

/** Puts something on. False when it is not theirs. */
export function wear(account: Account, equipped: unknown): boolean {
  if (!isValidEquipped(equipped) || !wears(equipped, ownedOf(account))) return false;
  const { character, color, hat, face } = equipped;
  account.equipped = { character, color, hat, face };
  const text = JSON.stringify(account.equipped);
  later(account.playerId, (to) => to.query("update players set equipped = $2::jsonb where player_id = $1", [account.playerId, text]));
  return true;
}

export function rename(account: Account, raw: unknown): void {
  const nickname = normalizeNickname(raw);
  if (!nickname || nickname === account.nickname) return;
  account.nickname = nickname;
  later(account.playerId, (to) => to.query("update players set nickname = $2 where player_id = $1", [account.playerId, nickname]));
  changed(account);
}

const stretch = promisify(scrypt) as (pin: string, salt: string, length: number) => Promise<Buffer>;

async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await stretch(pin, salt, 32)).toString("hex")}`;
}

async function isPin(pin: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(await stretch(pin, salt, 32), Buffer.from(hash, "hex"));
}

/** Gives an account a username and a PIN. Again for a new PIN: then every other device has to log in again. */
export async function saveLogin(account: Account, device: string, rawName: unknown, rawPin: unknown): Promise<AccountResult & { out?: string[] }> {
  const username = account.username ?? cleanUsername(rawName);
  if (!username) return no("USERNAME_INVALID");
  const pin = cleanPin(rawPin);
  if (!pin) return no("PIN_INVALID");
  if (isWeakPin(pin)) return no("PIN_WEAK");
  const to = db;
  if (!to) return no("OFFLINE");
  const hash = await hashPin(pin);
  return inLine(account.playerId, async () => {
    const again = account.username !== null;
    const done = await to
      .query("update players set username = $2, pin_hash = $3, fails = 0, locked_until = null where player_id = $1 returning player_id", [account.playerId, username, hash])
      .catch((err: unknown) => {
        // The name is unique: somebody else has it.
        if (typeof err === "object" && err !== null && "code" in err && err.code === "23505") return [];
        throw err;
      });
    if (done.length === 0) return no("USERNAME_TAKEN");
    account.username = username;
    const gone = again ? await to.query<{ token_hash: string }>("delete from sessions where player_id = $1 and token_hash <> $2 returning token_hash", [account.playerId, device]) : [];
    for (const g of gone) devices.delete(g.token_hash);
    changed(account);
    return { ok: true, out: gone.map((g) => g.token_hash) };
  });
}

/** Moves a device to the account with this username. What the device had as a guest stays behind. */
export async function logIn(device: string, rawName: unknown, rawPin: unknown): Promise<AccountResult> {
  const username = cleanUsername(rawName);
  const pin = cleanPin(rawPin);
  if (!username || !pin) return no("WRONG_LOGIN");
  const from = db;
  if (!from) return no("OFFLINE");
  // Counted before looking at the PIN: many tries at the same moment would otherwise all get through.
  const [row] = await from.query<{ player_id: string; pin_hash: string }>(
    `update players set fails = fails + 1, locked_until = case
      when (fails + 1) % ${TRIES_PER_LOCK} <> 0 then null
      when fails + 1 >= ${TRIES_PER_LOCK * 3} then now() + 96 * $2::float8 * interval '1 millisecond'
      when fails + 1 >= ${TRIES_PER_LOCK * 2} then now() + 4 * $2::float8 * interval '1 millisecond'
      else now() + $2::float8 * interval '1 millisecond' end
    where username = $1 and pin_hash is not null and (locked_until is null or locked_until <= now())
    returning player_id, pin_hash`,
    [username, PIN_LOCK_MS],
  );
  if (!row) {
    const [locked] = await from.query<{ wait: number }>("select extract(epoch from locked_until - now())::float8 as wait from players where username = $1 and locked_until > now()", [username]);
    return locked ? { ok: false, error: "LOCKED", minutes: Math.max(1, Math.ceil(locked.wait / 60)) } : no("WRONG_LOGIN");
  }
  if (!(await isPin(pin, row.pin_hash))) return no("WRONG_LOGIN");
  await from.query("update players set fails = 0, locked_until = null where player_id = $1", [row.player_id]);
  await from.query("insert into sessions (token_hash, player_id) values ($1, $2) on conflict (token_hash) do update set player_id = excluded.player_id", [device, row.player_id]);
  const account = await load(row.player_id, from);
  if (!account) return no("WRONG_LOGIN");
  devices.set(device, account.playerId);
  return { ok: true };
}

/** Only for accounts that can be opened again. */
export async function logOut(account: Account, device: string): Promise<AccountResult> {
  if (!db || account.username === null) return no("OFFLINE");
  await db.query("delete from sessions where token_hash = $1", [device]);
  devices.delete(device);
  return { ok: true };
}

/** Notes what everybody the server knows has been asked. */
export function rememberSeen(playerIds: readonly string[], question: string, now: number): void {
  for (const playerId of playerIds) {
    if (strangers.has(playerId)) strangers.set(playerId, now);
    else if (!accounts.has(playerId)) continue;
    later(playerId, (to) =>
      to.query("insert into seen_questions (player_id, question, seen_at) values ($1, $2, $3) on conflict (player_id, question) do update set seen_at = excluded.seen_at", [playerId, question, now]),
    );
  }
}

/** Frees the memory of people who left. */
export function sweep(isHere: (playerId: string) => boolean, now: number): void {
  for (const account of accounts.values()) {
    if (isHere(account.playerId)) account.usedAt = now;
    if (now - account.usedAt < IDLE_MS || lines.has(account.playerId)) continue;
    accounts.delete(account.playerId);
    forgetSeen(account.playerId);
  }
  for (const [playerId, usedAt] of strangers) {
    if (accounts.has(playerId)) strangers.delete(playerId);
    else if (now - usedAt > STRANGER_MS) {
      strangers.delete(playerId);
      forgetSeen(playerId);
    }
  }
  for (const [device, playerId] of devices) if (!accounts.has(playerId)) devices.delete(device);
}

/** Before the database, the questions everybody had seen were in a file. Happens once. */
export async function moveOldHistory(to: Db, file: string): Promise<void> {
  const [any] = await to.query("select 1 from seen_questions limit 1");
  if (any) return;
  loadHistory(file, false);
  for (const [playerId, seen] of allSeen()) {
    await to.query(
      "insert into seen_questions (player_id, question, seen_at) select $1, q, t from unnest($2::text[], $3::float8[]) as old (q, t) on conflict do nothing",
      [playerId, [...seen.keys()], [...seen.values()]],
    );
  }
}
