// Who is connecting, and everything a player can do with their own account.
import type { AccountResult } from "../shared/account";
import {
  accountOf,
  award,
  buy,
  deviceOf,
  hello,
  logIn,
  logOut,
  saveLogin,
  sweep,
  viewOf,
  type Account,
} from "./accounts";
import { collectOwed } from "./roomManager";
import type { TypedServer, TypedSocket } from "./socketHandlers";

/** Longer than this nobody waits for the database: then they play without their account until the next connection. */
const HELLO_MS = 5_000;
const SWEEP_MS = 60_000;

const roomOf = (playerId: string): string => `player:${playerId}`;
const deviceRoom = (device: string): string => `device:${device}`;

/** At most `max` times per address and hour. Addresses inside a network are left alone: there, one can be everybody. */
function limiter(max: number): (address: string) => boolean {
  const used = new Map<string, number>();
  setInterval(() => used.clear(), 60 * 60_000).unref();
  return (address) => {
    const plain = address.replace(/^::ffff:/, "");
    if (plain === "" || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd]|fe80:)/i.test(plain)) return true;
    const n = (used.get(plain) ?? 0) + 1;
    used.set(plain, n);
    return n <= max;
  };
}
const mayCreate = limiter(200);
const mayTry = limiter(60);

/** Behind the proxy of a host, the last address in the list is the one it saw itself. */
function addressOf(socket: TypedSocket): string {
  const list = process.env.TRUST_PROXY ? socket.handshake.headers["x-forwarded-for"] : undefined;
  return (typeof list === "string" ? list.split(",").pop()?.trim() : undefined) ?? socket.handshake.address;
}

/** Tells every screen of this player. */
export function sendAccount(io: TypedServer, account: Account): void {
  io.to(roomOf(account.playerId)).emit("account:state", viewOf(account));
}

/** Pays what the games owe. Before the room hears that a game is over, so the podium counts up to the right number. */
export const settleUp = (): void => award(collectOwed());

async function within<T>(ms: number, job: Promise<T>): Promise<T | null> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), ms)));
  return Promise.race([job, late]).finally(() => clearTimeout(timer));
}

/** Has to come before everything else that listens for connections. */
export function registerAccountHandlers(io: TypedServer): void {
  io.use((socket, next) => {
    const auth = socket.handshake.auth;
    const device = deviceOf(auth);
    socket.data.device = device;
    socket.data.accountId = null;
    if (!device) return next();
    within(HELLO_MS, hello(device, auth, () => mayCreate(addressOf(socket))))
      .then((account) => void (socket.data.accountId = account?.playerId ?? null))
      .catch((err: unknown) => console.warn("[accounts] nobody at the door:", err instanceof Error ? err.message : err))
      // Never refused: without an account they can still play.
      .finally(() => next());
  });

  setInterval(() => sweep((id) => io.sockets.adapter.rooms.has(roomOf(id)), Date.now()), SWEEP_MS).unref();

  io.on("connection", (socket) => {
    const { device } = socket.data;
    const me = (): Account | undefined => accountOf(socket.data.accountId);
    const account = me();
    if (account) void socket.join(roomOf(account.playerId));
    if (device) void socket.join(deviceRoom(device));
    socket.emit("account:hello", account ? viewOf(account) : null);

    /** Answers in any case, and never lets an error out: that would end the server and every game on it. */
    const reply = (ack: unknown, job: () => Promise<AccountResult>): void => {
      const send = (result: AccountResult): void => {
        if (typeof ack === "function") (ack as (r: AccountResult) => void)(result);
      };
      job().then(
        (r) => send(r.ok ? { ok: true } : r),
        (err: unknown) => {
          console.warn("[accounts]", err instanceof Error ? err.message : err);
          send({ ok: false, error: "OFFLINE" });
        },
      );
    };
    /** They connect again by themselves, as whoever they are now. Later, so the answer arrives first. */
    const reconnect = (devices: readonly string[]): void => {
      for (const d of devices) setTimeout(() => io.in(deviceRoom(d)).disconnectSockets(), 50);
    };

    socket.on("account:buy", (payload, ack) =>
      reply(ack, async () => {
        const buyer = me();
        return buyer ? buy(buyer.playerId, payload?.kind, payload?.id) : { ok: false, error: "OFFLINE" };
      }),
    );
    socket.on("account:save", (payload, ack) =>
      reply(ack, async () => {
        const saver = me();
        if (!saver || !device) return { ok: false, error: "OFFLINE" };
        const result = await saveLogin(saver, device, payload?.username, payload?.pin);
        if (result.ok) reconnect(result.out ?? []);
        return result;
      }),
    );
    socket.on("account:login", (payload, ack) =>
      reply(ack, async () => {
        if (!device) return { ok: false, error: "OFFLINE" };
        if (!mayTry(addressOf(socket))) return { ok: false, error: "LOCKED", minutes: 60 };
        const result = await logIn(device, payload?.username, payload?.pin);
        if (result.ok) reconnect([device]);
        return result;
      }),
    );
    socket.on("account:logout", (ack) =>
      reply(ack, async () => {
        const leaver = me();
        if (!leaver || !device) return { ok: false, error: "OFFLINE" };
        const result = await logOut(leaver, device);
        if (result.ok) reconnect([device]);
        return result;
      }),
    );
  });
}
