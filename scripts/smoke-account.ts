// Checks accounts: coins, buying, logging in, and everything somebody could try to cheat with. Run: npm run smoke:account
// Once on the small database of a laptop, and once through the PostgreSQL client that is used online.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { io, type Socket } from "socket.io-client";
import { cleanPin, cleanUsername, isWeakPin, type AccountResult, type AccountView, type Hello, type OldProfile } from "../src/shared/account";
import { DEFAULT_EQUIPPED, STARTING_COINS } from "../src/shared/cosmetics";
import { NUMBER_QUESTIONS } from "../src/server/data/howMuchQuestions";
import type { BoardView } from "../src/shared/board";
import type { Ack, ClientToServerEvents, RoomCode, RoomState, ServerToClientEvents } from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let failures = 0;
function checker(where: string): (name: string, condition: boolean, detail?: unknown) => void {
  return (name, condition, detail) => {
    if (condition) return console.log(`  ok   ${where}: ${name}`);
    failures++;
    console.log(`  FAIL ${where}: ${name}`, JSON.stringify(detail) ?? "");
  };
}
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const until = async (test: () => boolean, ms = 8_000): Promise<boolean> => {
  for (let i = 0; i < ms / 20 && !test(); i++) await sleep(20);
  return test();
};
const call = <T>(run: (cb: (r: T) => void) => void): Promise<T> => new Promise(run);

function ruleChecks(): void {
  const check = checker("rules");
  check("one way to write a name", cleanUsername("  SaRa ") === "sara" && cleanUsername("محـمّد") === "محمد" && cleanUsername("abu_3.ali") === "abu_3.ali");
  check("what is no name", [undefined, 5, "", "ab", "a b c", "<b>hi</b>", "x".repeat(17), "x".repeat(9_999)].every((n) => cleanUsername(n) === null));
  check("Arabic digits are digits", cleanPin("٧٣٠٢") === "7302" && cleanPin("۷۳۰۲") === "7302");
  check("what is no PIN", [undefined, 7302, "", "123", "123456789", "12a4", "-123"].every((p) => cleanPin(p) === null));
  check("PINs everybody tries first", ["0000", "1111", "1234", "4321", "7890", "123456", "1212", "696969"].every(isWeakPin) && !["7302", "1984", "2580", "113355"].some(isWeakPin));
}

/** The copy in the browser. */
async function browserChecks(): Promise<void> {
  const check = checker("browser");
  const store = new Map<string, string>();
  const KEY = "hangout-trivia:profile";
  Object.assign(globalThis, {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  });
  const load = async (n: number) => (await import(`../src/lib/profile.ts?reload=${n}`)) as typeof import("../src/lib/profile");
  const old = { version: 3, playerId: "wallet-player-01", nickname: "W", xp: 0, level: 1, coins: 70, unlockedCosmetics: ["crown"], equippedCosmetics: { ...DEFAULT_EQUIPPED, hat: "crown" }, claimedPayouts: ["x"], feats: { wins: 4, mvps: 1 } };
  store.set(KEY, JSON.stringify(old));
  const one = await load(1);
  const first = one.sayHello();
  check("coins from before accounts are offered to the server", first.old?.coins === 70 && first.old.items.includes("crown") && first.old.equipped.hat === "crown" && first.old.feats.wins === 4, first);
  check("the secret is long, and stays", /^[a-f0-9]{64}$/.test(first.token) && (await load(2)).sayHello().token === first.token);
  const account: AccountView = { playerId: "from-the-server", username: null, nickname: "Z", coins: 5, items: ["none", "ember", "orange"], equipped: DEFAULT_EQUIPPED, feats: { wins: 0, mvps: 0 } };
  one.adoptAccount(account);
  const three = await load(3);
  check("what the server says counts, also after a refresh", three.loadProfile().coins === 5 && three.loadProfile().playerId === "from-the-server" && !three.loadProfile().unlockedCosmetics.includes("crown"));
  check("and the old coins are offered only once", three.sayHello().old === null);
  check("with a copy of the old profile", [...store.values()].some((v) => v.includes("wallet-player-01")));
  check("only owned things can be put on", three.equipCosmetic("hat", "crown") === null && three.equipCosmetic("character", "ember") !== null);
  three.startOver();
  check("after logging out it is somebody new", three.sayHello().token !== first.token && three.loadProfile().nickname === "" && three.loadProfile().coins === STARTING_COINS);
}

interface Phone {
  token: string;
  socket: Client;
  me: AccountView | null;
  room: RoomState | null;
  /** What arrived, in order: coins, or the phase of the room. */
  log: (number | string)[];
  hellos: number;
}

let count = 0;
const newToken = (): string => (++count).toString(16).padStart(64, "ab");

/** Everything that happens on one kind of database. */
async function play(where: string, port: number, env: Record<string, string>, local: boolean, query: (sql: string) => Promise<Record<string, unknown>[]>): Promise<void> {
  const check = checker(where);
  const start = (): ChildProcess =>
    spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
      env: { ...process.env, PORT: String(port), HISTORY_FILE: "", HM_GUESS_MS: "400", HM_REVEAL_MS: "60", ...env },
      stdio: ["ignore", "ignore", "inherit"],
    });
  let server = start();
  const open: Client[] = [];

  async function phone(nickname: string, token = newToken(), playerId = `acc-${nickname}-00000`, old: OldProfile | null = null): Promise<Phone> {
    const hello: Hello = { token, playerId, nickname, old };
    const socket: Client = io(`http://localhost:${port}`, { transports: ["websocket"], forceNew: true, auth: hello });
    open.push(socket);
    const p: Phone = { token, socket, me: null, room: null, log: [], hellos: 0 };
    socket.on("account:hello", (a) => {
      p.hellos++;
      p.me = a;
    });
    socket.on("account:state", (a) => {
      p.me = a;
      p.log.push(a.coins);
    });
    socket.on("room:state", (s) => {
      p.room = s;
      p.log.push(s.phase);
    });
    // As in the browser.
    socket.on("disconnect", (reason) => {
      if (reason === "io server disconnect") socket.connect();
    });
    await until(() => p.hellos > 0, 30_000);
    return p;
  }
  const buy = (p: Phone, kind: string, id: string): Promise<AccountResult> => call((cb) => p.socket.emit("account:buy", { kind, id } as { kind: "hat"; id: string }, cb));
  const save = (p: Phone, username: string, pin: string): Promise<AccountResult> => call((cb) => p.socket.emit("account:save", { username, pin }, cb));
  const login = (p: Phone, username: string, pin: string): Promise<AccountResult> => call((cb) => p.socket.emit("account:login", { username, pin }, cb));
  const create = (p: Phone, playerId = "x".repeat(10)): Promise<Ack<{ code: RoomCode }>> => call((cb) => p.socket.emit("room:create", { playerId, nickname: p.me?.nickname ?? "Nobody" }, cb));
  const enter = (p: Phone, code: RoomCode, playerId = "x".repeat(10)): Promise<Ack<{ code: RoomCode }>> => call((cb) => p.socket.emit("room:join", { code, playerId, nickname: p.me?.nickname ?? "Nobody" }, cb));
  const error = (r: AccountResult): string => (r.ok ? "fine" : r.error);
  const code = (r: Ack<{ code: RoomCode }>): RoomCode => (r.ok ? r.data.code : "");

  try {
    const visitor = await phone("");
    check("looking at the home page makes no account", visitor.me === null && visitor.hellos === 1);

    const twins = newToken();
    const [a, a2] = await Promise.all([phone("Ali", twins), phone("Ali", twins)]);
    check("the first name makes an account with the starting coins", a.me?.coins === STARTING_COINS && a.me.nickname === "Ali" && a.me.username === null && a.me.playerId === "acc-Ali-00000", a.me);
    check("two tabs at the same moment are one player", a2.me?.playerId === a.me?.playerId && a.me !== null, [a.me, a2.me]);
    const thief = await phone("Thief", newToken(), a.me?.playerId);
    check("somebody else's id does not open their account", thief.me !== null && thief.me.playerId !== a.me?.playerId, thief.me);

    // Before accounts
    const old: OldProfile = { coins: 640, items: ["crown", "none", "dallah", "no-such-thing"], equipped: { ...DEFAULT_EQUIPPED, hat: "crown" }, feats: { wins: 3, mvps: 0 } };
    const o = await phone("Old", newToken(), "acc-Old-00000", old);
    check(local ? "old coins come along, but no rewards that were not won" : "online, nobody can bring their own coins", local ? o.me?.coins === 640 && o.me.items.includes("crown") && !o.me.items.includes("dallah") && o.me.equipped.hat === "crown" && o.me.feats.wins === 3 : o.me?.coins === STARTING_COINS && !o.me.items.includes("crown"), o.me);
    const liar = await phone("Liar", newToken(), "acc-Liar-00000", { ...old, coins: 999_999_999 });
    check("nonsense is not believed", liar.me?.coins === STARTING_COINS, liar.me);

    // Shop
    check("too expensive", error(await buy(a, "hat", "crown")) === "CANNOT_BUY");
    check("rewards, free things and nonsense are not for sale", (await Promise.all([buy(a, "hat", "dallah"), buy(a, "hat", "none"), buy(a, "face", "cap"), buy(a, "constructor", "cap"), buy(a, "hat", "__proto__")])).every((r) => error(r) === "CANNOT_BUY"));
    const taps = await Promise.all([buy(a, "color", "red"), buy(a2, "color", "red"), buy(a, "color", "red")]);
    check("tapping three times pays once", taps.filter((r) => r.ok).length === 1 && a.me?.coins === STARTING_COINS - 50 && a.me.items.includes("red"), [taps, a.me]);
    check("the other tab knows it too", a2.me?.coins === STARTING_COINS - 50);
    check("without an account there is no shop", error(await buy(visitor, "color", "red")) === "OFFLINE");

    // Rooms
    const b = await phone("Basma");
    const made = await create(a, b.me?.playerId);
    const seat = a.room?.players[0];
    check("the account decides who sits there, not the id that was sent", made.ok && seat?.playerId === a.me?.playerId, seat);
    a.socket.emit("player:equip", { ...DEFAULT_EQUIPPED, color: "red" });
    a.socket.emit("player:equip", { ...DEFAULT_EQUIPPED, character: "nashmi" });
    await sleep(200);
    check("only what they own can be worn", a.room?.players[0].equipped.color === "red" && a.room.players[0].equipped.character === "ember" && a.me?.equipped.color === "red", a.room?.players[0]);
    check("a stranger cannot take the seat with the id", !(await enter(visitor, code(made), a.me?.playerId)).ok);
    await enter(thief, code(made), a.me?.playerId);
    await enter(b, code(made));
    await sleep(100);
    check("and another account gets its own seat", a.room?.players.length === 3 && a.room.players[0].connected, a.room?.players);
    thief.socket.emit("room:leave");

    // A game that b wins while a is asleep.
    a2.socket.disconnect();
    b.socket.emit("player:ready", { ready: true });
    await sleep(100);
    await call((cb) => a.socket.emit("leader:openModeSelect", cb));
    await call((cb) => a.socket.emit("leader:selectMode", { modeId: "how-much" }, cb));
    b.socket.on("mode:state", (v) => {
      const answer = v.modeId === "how-much" && v.stage === "guess" && v.myGuess === null ? NUMBER_QUESTIONS.find((q) => q.prompt === v.prompt)?.answer : undefined;
      if (answer !== undefined) b.socket.emit("mode:answer", { text: String(answer) }, () => undefined);
    });
    await call((cb) => a.socket.emit("leader:startMode", cb));
    a.socket.disconnect();
    check("the game ends", await until(() => b.room?.phase === "PODIUM", 15_000), b.room?.phase);
    const payout = b.room?.payouts[0];
    const paid = (p: Phone): number => payout?.coins[p.me?.playerId ?? ""] ?? -1;
    check("the winner is paid", b.me?.coins === STARTING_COINS + paid(b) && paid(b) === 35 && b.me.feats.wins === 1, [b.me, payout]);
    check("the coins are there before the podium", b.log.indexOf(STARTING_COINS + paid(b)) >= 0 && b.log.indexOf(STARTING_COINS + paid(b)) < b.log.indexOf("PODIUM"), b.log);
    const back = await phone("Ali", a.token);
    check("and so are those of a phone that was off", paid(a) > 0 && back.me?.coins === STARTING_COINS - 50 + paid(a) && back.me.feats.wins === 0, [back.me, payout]);
    await enter(back, code(made));
    await enter(back, code(made));
    await sleep(100);
    check("coming back does not pay again", back.me?.coins === STARTING_COINS - 50 + paid(a));
    check("with the same seat and clothes", back.room?.players.find((p) => p.playerId === back.me?.playerId)?.equipped.color === "red" && back.room.players.length === 2, back.room?.players);

    // Username and PIN
    check("bad names and PINs", error(await save(b, "a b", "7302")) === "USERNAME_INVALID" && error(await save(b, "basma", "12")) === "PIN_INVALID" && error(await save(b, "basma", "1234")) === "PIN_WEAK");
    check("saving works", (await save(b, " Basma ", "٧٣٠٢")).ok && b.me?.username === "basma", b.me);
    check("a name belongs to one player", error(await save(back, "BASMA", "8146")) === "USERNAME_TAKEN" && back.me?.username === null);
    check("nobody without an account can save", error(await save(visitor, "visitor", "8146")) === "OFFLINE");
    const second = await phone("");
    check("wrong PIN and unknown name sound the same", error(await login(second, "basma", "7303")) === "WRONG_LOGIN" && error(await login(second, "nobody", "7303")) === "WRONG_LOGIN");
    check("logging in on another phone", (await login(second, "Basma", "7302")).ok && (await until(() => second.me?.playerId === b.me?.playerId)) && second.me?.coins === b.me?.coins, second.me);
    await buy(second, "color", "green");
    check("both phones see the same coins", (await until(() => b.me?.items.includes("green") ?? false)) && second.me?.coins === b.me?.coins);

    const guesser = await phone("Guesser");
    const tries = await Promise.all(Array.from({ length: 20 }, (_, i) => login(guesser, "basma", String(5_010 + i))));
    check("twenty guesses at once: five count, then it is locked", tries.filter((r) => error(r) === "WRONG_LOGIN").length === 5 && tries.filter((r) => !r.ok && r.error === "LOCKED" && r.minutes === 15).length === 15, tries.map(error));
    check("locked also for the right PIN", error(await login(guesser, "basma", "7302")) === "LOCKED" && guesser.me?.nickname === "Guesser");
    check("but whoever is in stays in", (await buy(b, "face", "nashama")).ok === false && b.socket.connected && b.me?.username === "basma");
    check("a new PIN opens it again", (await save(b, "other-name", "9051")).ok && b.me?.username === "basma");
    check("and throws out the other phones", await until(() => second.hellos === 3 && second.me === null), [second.hellos, second.me]);
    check("the old PIN is gone, the new one works", error(await login(second, "basma", "7302")) === "WRONG_LOGIN" && (await login(second, "basma", "9051")).ok && (await until(() => second.me?.username === "basma")));

    check("a guest cannot log out, that would lose everything", error(await call((cb) => guesser.socket.emit("account:logout", cb))) === "OFFLINE");
    check("logging out", (await call<AccountResult>((cb) => second.socket.emit("account:logout", cb))).ok && (await until(() => second.me === null)) && b.me?.username === "basma");

    // Broken messages
    const raw = guesser.socket as unknown as { emit: (event: string, ...args: unknown[]) => void };
    for (const event of ["account:buy", "account:save", "account:login", "account:logout", "player:equip", "room:create", "room:join"])
      for (const junk of [undefined, null, 5, "x", [], {}, { username: {}, pin: [] }, { kind: "hat", id: { a: 1 } }, { username: "x".repeat(50_000), pin: "1" }]) raw.emit(event, junk);
    for (const auth of [{ token: 5 }, { token: "zz" }, { token: newToken(), nickname: {}, playerId: [], old: "x" }, { token: newToken(), nickname: "J", playerId: "acc-J-000000", old: { coins: -5, items: [{}], feats: 3, equipped: [] } }]) {
      const s: Client = io(`http://localhost:${port}`, { transports: ["websocket"], forceNew: true, auth });
      open.push(s);
      await new Promise<void>((r) => s.once("account:hello", () => r()));
    }
    check("broken messages do no harm", (await buy(b, "hat", "nope")).ok === false);

    // Team Match on a laptop where nobody ever typed a name
    const laptop = await phone("", newToken(), "laptop-screen-01");
    const board = await call<Ack<BoardView>>((cb) => laptop.socket.emit("board:start", { playerId: "laptop-screen-01", teams: { A: { name: "A", character: "ember" }, B: { name: "B", character: "puff" } }, length: "full", lang: "en" }, cb));
    await call((cb) => laptop.socket.emit("board:act", { kind: "pick", tile: 0, helper: null }, cb));
    await call((cb) => laptop.socket.emit("board:act", { kind: "next" }, cb));
    check("a screen without a name can play Team Match", board.ok && laptop.me === null);

    // A restart without any warning
    const before = { b: b.me, a: back.me };
    await sleep(700);
    for (const s of open) s.disconnect();
    await new Promise<void>((r) => {
      server.once("exit", () => r());
      server.kill("SIGKILL");
    });
    server = start();
    const [b3, a3] = await Promise.all([phone("Basma", b.token), phone("Ali", a.token)]);
    check("everything is still there after the server was killed", isDeepStrictEqual([b3.me, a3.me], [before.b, before.a]), [b3.me, before.b, a3.me, before.a]);
    await phone("", laptop.token, "laptop-screen-01");
    for (const s of open) s.disconnect();
    await sleep(200);
  } finally {
    await new Promise<void>((r) => {
      server.once("exit", () => r());
      server.kill("SIGKILL");
    });
  }
  const [tables] = await query(`select
    (select count(*)::int from players where nickname = 'Ali') as ali,
    (select count(*)::int from payouts) as paid,
    (select count(distinct question)::int from seen_questions where player_id = 'acc-Basma-00000') as seen,
    (select count(*)::int from seen_questions where player_id = 'laptop-screen-01') as screen,
    (select count(*)::int from players where pin_hash like '%7302%' or pin_hash like '%9051%') as plain`);
  check("one row per player, each payout once, and no PIN to read", tables.ali === 1 && tables.paid === 2 && tables.plain === 0, tables);
  check("the questions they have seen are remembered", Number(tables.seen) >= 3, tables);
  check("also those of a screen without a name", Number(tables.screen) >= 1, tables);
}

async function onLaptop(): Promise<void> {
  const temp = mkdtempSync(join(tmpdir(), "tasheh-db-"));
  const dir = join(temp, "db");
  try {
    await play("laptop", 3985, { DB_DIR: dir, DATABASE_URL: "" }, true, async (sql) => {
      const db = await PGlite.create(dir);
      const { rows } = await db.query<Record<string, unknown>>(sql);
      await db.close();
      return rows;
    });
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

async function online(): Promise<void> {
  const db = await PGlite.create();
  const host = new PGLiteSocketServer({ db, port: 3987, maxConnections: 20 });
  await host.start();
  try {
    await play("online", 3986, { DB_DIR: "memory", DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:3987/postgres" }, false, async (sql) => (await db.query<Record<string, unknown>>(sql)).rows);
  } finally {
    await host.stop();
  }
}

ruleChecks();
browserChecks()
  .then(() => Promise.all([onLaptop(), online()]))
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
