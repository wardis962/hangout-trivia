// Checks Tower, its rules and on its own server. Run: npm run smoke:tower
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { FURNITURE, READY_ZONE, SPAWN_POINT, TOWER_ZONE, WARDROBE_ZONE, inRect, moveWithCollision } from "../src/shared/lobby";
import { COLLAPSE, ENTER, FALL, FULL, HOLD, REACH, TURN_LIMIT, landingAt, periodOf, swingAt, type Placed, type TowerView } from "../src/shared/tower";
import type { Ack, ClientToServerEvents, RoomCode, RoomState, ServerToClientEvents } from "../src/shared/types";
import { letGo, sitDown, standUp, startTower, tickTower, type Tower } from "../src/server/tower";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const PORT = 3985;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, JSON.stringify(detail) ?? "");
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const block = (x: number, w: number, perfect = false): Placed => ({ x, w, by: "a", perfect });

/** When the floor is over `x`, or as near as it gets in its first two swings. */
function timeFor(floors: number, turn: number, x: number): number {
  let best = 0.1;
  for (let t = 0.1; t < periodOf(floors) * 2; t += 0.002) {
    if (Math.abs(swingAt(floors, turn, t) - x) < Math.abs(swingAt(floors, turn, best) - x)) best = t;
  }
  return best;
}

function ruleChecks(): void {
  console.log("rules");
  check("starts all the way out, from both sides", Math.abs(swingAt(0, 1, 0) - REACH) < 0.01 && Math.abs(swingAt(0, 2, 0) + REACH) < 0.01);
  check("never further than its reach", Array.from({ length: 500 }, (_, i) => Math.abs(swingAt(9, 1, i / 50))).every((x) => x <= REACH + 0.001));
  check("higher is faster, but never too fast", periodOf(0) > periodOf(10) && periodOf(400) > 1.7);
  check("in the middle is perfect", landingAt([], 0.05).kind === "perfect");
  const cut = landingAt([block(0, 2)], 0.5);
  check("off to the side loses that much", cut.kind === "cut" && Math.abs(cut.w - 1.5) < 1e-9 && Math.abs(cut.x - 0.25) < 1e-9, cut);
  check("past the edge is a miss", landingAt([block(0, 1)], 1.01).kind === "miss" && landingAt([block(0, 1)], -2).kind === "miss");
  const grown = landingAt([block(0, 1, true), block(0, 1, true)], 0);
  check("three perfect ones give width back", grown.kind === "perfect" && grown.w > 1, grown);
  const full = landingAt([block(0, FULL, true), block(0, FULL, true)], 0);
  check("but never more than a whole floor", full.kind === "perfect" && full.w === FULL);

  /** Three people: drops at the right time, or far off. */
  let now = 1_000_000;
  let tower: Tower | null = null;
  for (const id of ["a", "b", "c"]) tower = sitDown(tower, id, 0, now);
  if (!tower) throw new Error("no tower");
  check("nobody sits twice", sitDown(tower, "a", 0, now)?.seats.length === 3);
  check("somebody from outside cannot start it", startTower(tower, "x", now) === null);
  tower = startTower(tower, "b", now)!;
  const order: string[] = [];
  const play = (good: boolean): void => {
    const t = tower!;
    order.push(t.riderId ?? "?");
    const at = timeFor(t.blocks.length, t.turn, good ? (t.blocks.at(-1)?.x ?? 0) : REACH);
    now = t.at + (ENTER + at) * 1000;
    tower = letGo(t, t.riderId!, t.turn, at, now)!;
  };
  const wait = (s: number): void => {
    now += s * 1000;
    tower = tickTower(tower!, now);
  };
  for (let i = 0; i < 4; i++) {
    play(true);
    wait(FALL + HOLD + 0.01);
  }
  check("everybody takes turns", order.join("") === "abca", order);
  check("the floors are still there", tower.blocks.length === 4 && tower.record === 4, tower);
  const late = sitDown(tower, "d", 0, now)!;
  check("whoever comes late waits for the next game", late.seats[3].state === "next");
  const t0 = tower;
  check("only the rider lets go", letGo(t0, "a", t0.turn, 1, t0.at + (ENTER + 1) * 1000) === null);
  check("not for another turn", letGo(t0, "b", t0.turn - 1, 1, t0.at + (ENTER + 1) * 1000) === null);
  check("not from the future, and not from long ago", letGo(t0, "b", t0.turn, 3, t0.at + (ENTER + 1) * 1000) === null && letGo(t0, "b", t0.turn, 0.2, t0.at + (ENTER + 5) * 1000) === null);
  check("nonsense does nothing", [NaN, Infinity, -1, "1", null, undefined, {}].every((t) => letGo(t0, "b", t0.turn, t, t0.at + 2000) === null));
  check("a slow connection still counts", letGo(t0, "b", t0.turn, 1, t0.at + (ENTER + 1.9) * 1000) !== null);
  play(false);
  check("a miss is out", tower.stage === "fell" && tower.seats.find((s) => s.playerId === "b")?.state === "out", tower);
  wait(COLLAPSE + 0.01);
  check("the others get a new tower", tower.stage === "swing" && tower.blocks.length === 0 && tower.riderId === "c", tower);
  const walked = standUp(tower, "c", now)!;
  check("the last one left wins", walked.stage === "over" && walked.winnerId === "a", walked);
  check("nobody left, no tower", standUp(standUp(standUp(tower, "a", now)!, "b", now)!, "c", now) === null);
  play(false);
  wait(COLLAPSE + 0.01);
  check("and so does the last one who did not miss", tower.stage === "over" && tower.winnerId === "a", tower);
  tower = startTower(tower, "b", now)!;
  check("again, with everybody", tower.stage === "swing" && tower.seats.every((s) => s.state === "in"));
  now = tower.at + (ENTER + TURN_LIMIT + 2) * 1000;
  check("nobody can sleep through their turn", ["landed", "fell"].includes(tickTower(tower, now).stage));

  let solo = startTower(sitDown(null, "a", 7, now)!, "a", now)!;
  for (let i = 0; i < 9; i++) {
    const at = timeFor(solo.blocks.length, solo.turn, solo.blocks.at(-1)?.x ?? 0);
    now = solo.at + (ENTER + at) * 1000;
    solo = tickTower(letGo(solo, "a", solo.turn, at, now)!, now + (FALL + HOLD + 0.01) * 1000);
  }
  check("alone it goes on, and a record is a record", solo.stage === "swing" && solo.record === 9 && solo.isRecord, solo);
}

function roomChecks(): void {
  console.log("the corner");
  let at = { ...SPAWN_POINT };
  for (const goal of [{ x: -5.2, y: 4.4 }, { x: -7, y: 3.7 }]) for (let i = 0; i < 80; i++) {
    const d = Math.hypot(goal.x - at.x, goal.y - at.y);
    if (d > 0.05) at = moveWithCollision(at, { x: at.x + ((goal.x - at.x) / d) * 0.15, y: at.y + ((goal.y - at.y) / d) * 0.15 });
  }
  check("people can walk there", inRect(at.x, at.y, TOWER_ZONE), at);
  const apart = (a: typeof READY_ZONE, b: typeof READY_ZONE): boolean => Math.abs(a.x - b.x) > a.halfW + b.halfW || Math.abs(a.y - b.y) > a.halfH + b.halfH;
  check("it is apart from the other stations", apart(TOWER_ZONE, READY_ZONE) && apart(TOWER_ZONE, WARDROBE_ZONE));
  check("the table is in the middle of it", FURNITURE.some((f) => f.kind === "coffee" && f.x === TOWER_ZONE.x && f.y === TOWER_ZONE.y));
}

interface Guest {
  id: string;
  socket: Client;
  view: TowerView | null;
  /** When that view arrived. */
  at: number;
  room: RoomState | null;
}

async function guest(id: string): Promise<Guest> {
  const socket: Client = io(`http://127.0.0.1:${PORT}`, { transports: ["websocket"] });
  const g: Guest = { id, socket, view: null, at: 0, room: null };
  socket.on("tower:state", (view) => {
    g.view = view;
    g.at = performance.now() - (view?.ms ?? 0);
  });
  socket.on("room:state", (room) => void (g.room = room));
  await new Promise<void>((r) => socket.on("connect", () => r()));
  return g;
}

async function until(name: string, test: () => boolean, ms = 6_000): Promise<void> {
  const end = Date.now() + ms;
  while (!test() && Date.now() < end) await sleep(15);
  check(name, test());
}

async function serverChecks(): Promise<void> {
  console.log("on a server");
  const [a, b, c] = await Promise.all(["player-tower-a", "player-tower-b", "player-tower-c"].map(guest));
  const made = await new Promise<Ack<{ code: RoomCode }>>((r) => a.socket.emit("room:create", { playerId: a.id, nickname: "A" }, r));
  if (!made.ok) throw new Error(made.error);
  const { code } = made.data;
  for (const g of [b, c]) await new Promise((r) => g.socket.emit("room:join", { code, playerId: g.id, nickname: g.id.slice(-1) }, r));
  a.socket.emit("tower:join");
  await sleep(150);
  check("not from the other end of the room", a.view === null);
  const walk = async (g: Guest): Promise<void> => {
    for (const goal of [{ x: -5.2, y: 4.5 }, { x: -6.6, y: 4.1 }]) for (let i = 0; i < 22; i++) {
      g.socket.emit("player:move", goal);
      await sleep(70);
    }
  };
  await Promise.all([a, b, c].map(walk));
  a.socket.emit("tower:join");
  b.socket.emit("tower:join");
  await until("two sit down, and everybody can see it", () => c.view?.seats.length === 2);
  let moved = 0;
  let slapped = 0;
  c.socket.on("lobby:positions", () => void moved++);
  c.socket.on("lobby:slap", () => void slapped++);
  a.socket.emit("tower:start");
  await until("it starts", () => c.view?.stage === "swing");
  a.socket.emit("player:move", { x: 0, y: 4 });
  a.socket.emit("player:slap", { targetId: b.id });
  const all = [a, b, c];
  const rider = (): Guest => all.find((g) => g.id === c.view?.riderId)!;
  const drop = async (good: boolean): Promise<boolean> => {
    const g = rider();
    const v = g.view!;
    const t = timeFor(v.blocks.length, v.turn, good ? (v.blocks.at(-1)?.x ?? 0) : REACH * 0.999);
    await sleep(Math.max(0, g.at + (ENTER + t) * 1000 - performance.now()));
    return new Promise((r) => g.socket.emit("tower:drop", { turn: v.turn, t }, r));
  };
  check("a good drop counts", await drop(true));
  await until("and everybody sees the floor", () => c.view?.blocks.length === 1);
  await until("then it is the other one's turn", () => c.view?.stage === "swing" && c.view.turn === 2);
  check("the wrong one cannot drop", !(await new Promise<boolean>((r) => all.find((g) => g.view?.riderId !== g.id && g !== c)!.socket.emit("tower:drop", { turn: 2, t: 0.5 }, r))));
  const last = rider();
  check("a bad one counts too", await drop(false));
  await until("and everybody sees it fall", () => c.view?.stage === "fell");
  await until("and the other one wins", () => c.view?.stage === "over" && c.view.winnerId !== null && c.view.winnerId !== last.id);
  check("who sits cannot walk off or slap anybody", moved === 0 && slapped === 0, { moved, slapped });
  c.socket.emit("player:slap", { targetId: a.id });
  await sleep(120);
  check("and nobody can slap them", slapped === 0);
  a.socket.emit("tower:start");
  await until("again", () => c.view?.stage === "swing");
  b.socket.disconnect();
  await until("who goes offline gives up their seat", () => c.view?.seats.length === 1 && c.view.stage === "over");
  await new Promise((r) => a.socket.emit("leader:openModeSelect", r));
  check("the leader still has to wait for the others", a.view !== null && a.room?.phase === "LOBBY");
  c.socket.emit("player:ready", { ready: true });
  await until("they can be ready meanwhile", () => a.room?.players.find((p) => p.playerId === c.id)?.ready === true);
  await new Promise((r) => a.socket.emit("leader:openModeSelect", r));
  await until("a real game ends the tower", () => a.view === null && a.room?.phase === "MODE_SELECT");
  a.socket.emit("tower:join");
  await sleep(150);
  check("and nobody can sit down during one", a.view === null);
  all.forEach((g) => g.socket.close());
}

async function main(): Promise<void> {
  ruleChecks();
  roomChecks();
  const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], { env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "" }, stdio: "ignore" });
  try {
    await serverChecks();
  } finally {
    server.kill();
  }
  console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
