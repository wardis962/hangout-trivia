// Checks slapping, in the rules and on its own server. Run: npm run smoke:slap
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { SLAP_COOLDOWN_MS, SLAP_PUSH, SLAP_SHIELD_MS, type Slap } from "../src/shared/slap";
import { FURNITURE, ROOM_HALF_HEIGHT, ROOM_HALF_WIDTH } from "../src/shared/lobby";
import type { Ack, ClientToServerEvents, PlayerPosition, RoomCode, RoomState, ServerToClientEvents } from "../src/shared/types";
import { slapPush } from "../src/server/slap";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const PORT = 3992;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, JSON.stringify(detail) ?? "");
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const call = <T>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> => new Promise((resolve) => run(resolve));
const at = (playerId: string, x: number, y: number) => ({ playerId, x, y });

function ruleChecks(): void {
  console.log("rules");
  const me = at("me", 0, 4);
  const right = slapPush(me, at("b", 1, 4));
  check("pushed straight away from me", Math.abs(right.x - 1 - SLAP_PUSH) < 0.01 && Math.abs(right.y - 4) < 0.01 && Math.abs(right.angle - Math.PI / 2) < 0.01, right);
  const same = slapPush(me, at("b", 0, 4));
  check("on the same spot it still pushes", Math.hypot(same.x, same.y - 4) > 0.5, same);
  let inside = 0;
  for (let i = 0; i < 4_000; i++) {
    const free = slapPush(me, at("b", 0, 4));
    const a = at("a", free.x, free.y);
    const to = slapPush(a, at("b", free.x + Math.random() - 0.5, free.y + Math.random() - 0.5));
    if (Math.abs(to.x) > ROOM_HALF_WIDTH || Math.abs(to.y) > ROOM_HALF_HEIGHT) inside++;
    if (FURNITURE.some((f) => Math.abs(to.x - f.x) < f.halfW && Math.abs(to.y - f.y) < f.halfH)) inside++;
  }
  check("nobody lands in the furniture or outside", inside === 0, inside);
}

interface Phone {
  id: string;
  socket: Client;
  room: RoomState | null;
  spots: Map<string, PlayerPosition>;
  slaps: Slap[];
}

async function roomChecks(): Promise<void> {
  console.log("in a room");
  const phones = await Promise.all(
    ["a", "b", "c"].map(async (name): Promise<Phone> => {
      const socket: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
      const p: Phone = { id: `slap-player-0${name}`, socket, room: null, spots: new Map(), slaps: [] };
      socket.on("room:state", (s) => (p.room = s));
      socket.on("lobby:positions", (list) => list.forEach((x) => p.spots.set(x.playerId, x)));
      socket.on("lobby:slap", (x) => p.slaps.push(x));
      await new Promise<void>((resolve) => socket.once("connect", resolve));
      return p;
    }),
  );
  const [a, b, c] = phones;
  const created = await call<{ code: RoomCode }>((cb) => a.socket.emit("room:create", { playerId: a.id, nickname: "A" }, cb));
  if (!created.ok) throw new Error("create failed");
  for (const p of [b, c]) await call((cb) => p.socket.emit("room:join", { code: created.data.code, playerId: p.id, nickname: p.id.slice(-1) }, cb));
  const go = async (p: Phone, x: number, y: number): Promise<void> => {
    for (let i = 0; i < 80; i++) {
      p.socket.emit("player:move", { x, y });
      await sleep(40);
      const now = a.spots.get(p.id);
      if (now && Math.hypot(now.x - x, now.y - y) < 0.01) return;
    }
    throw new Error("never got there");
  };
  await Promise.all([go(a, 0, 4), go(b, 1, 4), go(c, -4, 5)]);

  const slap = async (p: Phone, target: string): Promise<Slap | undefined> => {
    const before = c.slaps.length;
    p.socket.emit("player:slap", { targetId: target });
    await sleep(150);
    return c.slaps[before];
  };
  const first = await slap(a, b.id);
  check("everyone sees who slapped whom", first?.playerId === a.id && first.targetId === b.id && first.to !== null && b.slaps.length === 1);
  check("the server moves the one who was hit", Math.abs((a.spots.get(b.id)?.x ?? 0) - 1 - SLAP_PUSH) < 0.05, a.spots.get(b.id));
  check("not again right away", (await slap(a, c.id)) === undefined);
  await sleep(SLAP_COOLDOWN_MS);
  const far = await slap(a, c.id);
  check("too far away hits nobody", far?.to === null && Math.abs((a.spots.get(c.id)?.x ?? 0) + 4) < 0.01, far);
  await go(b, 1, 4);
  await sleep(SLAP_SHIELD_MS);
  check("later it works again", (await slap(a, b.id))?.to != null);
  await go(c, 1.6, 4);
  check("somebody who was just slapped is left alone", (await slap(c, b.id)) === undefined);
  check("but that does not use up your slap", (await slap(c, a.id))?.to != null);
  const count = c.slaps.length;
  for (const targetId of [a.id, "nobody-here-00", 7, null]) (a.socket as Socket).emit("player:slap", { targetId });
  (a.socket as Socket).emit("player:slap");
  await sleep(150);
  check("nonsense and slapping yourself are ignored", c.slaps.length === count, c.slaps.length);

  // At the wardrobe you can be slapped, but not out of your shop.
  await go(b, -4.2, 4);
  await go(b, -4.2, -4.6);
  await go(b, -6.5, -4.6);
  await go(a, -4.2, 4);
  await go(a, -4.2, -4.6);
  await go(a, -5.2, -4.6);
  const shop = await slap(a, b.id);
  check("nobody is pushed out of the wardrobe", shop?.to != null && Math.abs((a.spots.get(b.id)?.x ?? 0) + 6.5) < 0.01, a.spots.get(b.id));

  await sleep(SLAP_SHIELD_MS);
  b.socket.disconnect();
  await sleep(60);
  check("nobody slaps someone who is offline", (await slap(a, b.id)) === undefined);
  await go(c, -4.2, 4);
  await go(c, -4.2, -4.6);
  c.socket.emit("player:ready", { ready: true });
  await sleep(60);
  await call((cb) => a.socket.emit("leader:openModeSelect", cb));
  check("only in the lounge", (await slap(a, c.id)) === undefined && a.room?.phase === "MODE_SELECT", a.room?.phase);
  for (const p of phones) p.socket.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], { env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "" }, stdio: "inherit" });
Promise.resolve()
  .then(ruleChecks)
  .then(roomChecks)
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    server.kill();
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
