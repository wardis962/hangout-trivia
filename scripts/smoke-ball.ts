// Checks the football in the lounge, its rolling and on its own server. Run: npm run smoke:ball
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { BALL_RADIUS, BALL_START, KICK_COOLDOWN_MS, KICK_REACH, isRolling, kicked, roll, type Ball, type Kick } from "../src/shared/ball";
import { AVATAR_RADIUS, FURNITURE, ROOM_HALF_HEIGHT, ROOM_HALF_WIDTH, SPAWN_POINT, moveWithCollision } from "../src/shared/lobby";
import type { Ack, ClientToServerEvents, RoomCode, ServerToClientEvents } from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const PORT = 3989;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, JSON.stringify(detail) ?? "");
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Every place people can walk to, on a fine grid. */
function walkable(): { x: number; y: number }[] {
  const GRID = 0.1;
  const seen = new Set<string>();
  const queue = [{ i: 0, j: 0 }];
  const out: { x: number; y: number }[] = [];
  for (let at = queue.pop(); at; at = queue.pop()) {
    const key = `${at.i},${at.j}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const spot = { x: SPAWN_POINT.x + at.i * GRID, y: SPAWN_POINT.y + at.j * GRID };
    out.push(spot);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const to = { x: spot.x + di * GRID, y: spot.y + dj * GRID };
      const got = moveWithCollision(spot, to);
      if (Math.hypot(got.x - to.x, got.y - to.y) < 0.001) queue.push({ i: at.i + di, j: at.j + dj });
    }
  }
  return out;
}

function ruleChecks(): void {
  console.log("rolling");
  const spots = walkable();
  const touchable = (b: Ball): boolean => spots.some((s) => Math.hypot(s.x - b.x, s.y - b.y) < KICK_REACH);
  check("people can walk around", spots.length > 5_000, spots.length);
  check("it starts where people can reach it", touchable(BALL_START));
  const far = roll(kicked({ ...BALL_START, x: -5, y: 5 }, Math.PI / 2, false), 20).ball;
  check("a kick goes several steps, not through the whole room", far.x + 5 > 3 && far.x + 5 < 9, far);
  const whole = roll(kicked(BALL_START, 2.2, false), 1.5).ball;
  let parts: { ball: Ball; rest: number } = { ball: kicked(BALL_START, 2.2, false), rest: 0 };
  for (let i = 0; i < 100; i++) parts = roll(parts.ball, parts.rest + 0.015);
  check("fast and slow screens see the same path", Math.hypot(whole.x - parts.ball.x, whole.y - parts.ball.y) < 0.15, [whole, parts.ball]);

  let ball: Ball = BALL_START;
  let outside = 0;
  let endless = 0;
  let stranded: Ball | null = null;
  for (let i = 0; i < 6_000; i++) {
    ball = kicked(ball, Math.random() * Math.PI * 2, Math.random() < 0.2);
    for (let t = 0; t < 4; t++) {
      ball = roll(ball, 0.25).ball;
      if (Math.abs(ball.x) > ROOM_HALF_WIDTH - BALL_RADIUS || Math.abs(ball.y) > ROOM_HALF_HEIGHT - BALL_RADIUS) outside++;
      if (FURNITURE.some((f) => Math.abs(ball.x - f.x) < f.halfW && Math.abs(ball.y - f.y) < f.halfH)) outside++;
    }
    if (i % 3) continue;
    ball = roll(ball, 12).ball;
    if (isRolling(ball)) endless++;
    if (!touchable(ball)) stranded = ball;
  }
  check("6,000 kicks: never outside or in the furniture", outside === 0, outside);
  check("it always comes to rest", endless === 0, endless);
  check("and always where somebody can reach it", stranded === null, stranded);
}

async function roomChecks(): Promise<void> {
  console.log("in a room");
  const ids = ["ball-player-a", "ball-player-b"];
  const kicks: Kick[][] = [[], []];
  const phones = ids.map((_, i): Client => {
    const s: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
    s.on("lobby:ball", (k) => kicks[i].push(k));
    return s;
  });
  await Promise.all(phones.map((s) => new Promise<void>((r) => s.on("connect", r))));
  const [a, b] = phones;
  const made = await new Promise<Ack<{ code: RoomCode }>>((r) => a.emit("room:create", { playerId: ids[0], nickname: "A" }, r));
  if (!made.ok) throw new Error(made.error);
  await new Promise((r) => b.emit("room:join", { code: made.data.code, playerId: ids[1], nickname: "B" }, r));
  const where = (s: Client): Promise<Ball> => new Promise((r) => s.emit("ball:where", r));
  const start = await where(b);
  check("a new player learns where it is", start.x === BALL_START.x && start.y === BALL_START.y, start);

  // Walk far away first: from there nobody can kick it.
  const walk = async (toX: number, toY: number): Promise<void> => {
    for (let i = 0; i < 24; i++) {
      a.emit("player:move", { x: toX, y: toY });
      await sleep(70);
    }
  };
  await walk(-4, 4.5);
  a.emit("player:kick", { angle: 0, soft: false });
  await sleep(120);
  check("too far away: only the kicker is put right", kicks[0].length === 1 && kicks[1].length === 0 && kicks[0][0].vx === 0 && kicks[0][0].x === BALL_START.x, kicks);
  await walk(BALL_START.x - AVATAR_RADIUS - BALL_RADIUS, BALL_START.y);
  kicks.forEach((k) => (k.length = 0));
  a.emit("player:kick", { angle: Math.PI / 2, soft: false });
  a.emit("player:kick", { angle: -Math.PI / 2, soft: false });
  await sleep(150);
  check("everybody sees the kick", kicks[1].length === 1 && kicks[1][0].vx > 5 && kicks[1][0].playerId === ids[0], kicks[1]);
  check("no second kick right away", kicks[0].length === 2 && kicks[0][1].vx > 0, kicks[0]);
  await sleep(KICK_COOLDOWN_MS + 400);
  const later = await where(b);
  check("it rolls on by itself", later.x > BALL_START.x + 1, later);
  kicks.forEach((k) => (k.length = 0));
  for (const bad of [NaN, "x", null, undefined, {}]) a.emit("player:kick", { angle: bad as number, soft: false });
  (a as unknown as { emit: (e: string, p?: unknown) => void }).emit("player:kick");
  (a as unknown as { emit: (e: string, p?: unknown) => void }).emit("ball:where");
  await sleep(150);
  check("nonsense kicks nothing", kicks[1].length === 0, kicks[1]);
  phones.forEach((s) => s.disconnect());
}

async function main(): Promise<void> {
  ruleChecks();
  const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], { env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "" }, stdio: ["ignore", "pipe", "inherit"] });
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("the server did not start")), 20_000);
      server.stdout.on("data", (text: Buffer) => {
        if (!text.toString().includes("listening")) return;
        clearTimeout(timer);
        resolve();
      });
    });
    await roomChecks();
  } finally {
    server.kill();
  }
  console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
