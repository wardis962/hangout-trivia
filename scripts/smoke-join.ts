// Checks who may come in late, and who is offline, away or cheating. Run: npm run smoke:join
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { getMode, listModeInfo } from "../src/server/modes/registry";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import type { Ack, Attention, ClientToServerEvents, GameView, PlayerPublic, RoomCode, RoomState, ServerToClientEvents } from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const PORT = 3984;
const PEEK_MS = 300;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) return console.log(`  ok   ${name}`);
  failures++;
  console.log(`  FAIL ${name}`, JSON.stringify(detail) ?? "");
}
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const call = <T>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> => new Promise((resolve) => run(resolve));

interface Phone {
  id: string;
  socket: Client;
  room: RoomState | null;
  view: GameView | null;
}

async function phone(name: string): Promise<Phone> {
  const socket: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
  const p: Phone = { id: `join-player-0${name}`, socket, room: null, view: null };
  socket.on("room:state", (s) => (p.room = s));
  socket.on("mode:state", (v) => (p.view = v));
  await new Promise<void>((r) => socket.once("connect", () => r()));
  return p;
}
const join = (p: Phone, code: RoomCode): Promise<Ack<{ code: RoomCode }>> => call((cb) => p.socket.emit("room:join", { code, playerId: p.id, nickname: p.id.slice(-1) }, cb));
const seen = (by: Phone, who: Phone): PlayerPublic | undefined => by.room?.players.find((p) => p.playerId === who.id);
const attention = (by: Phone, who: Phone): Attention | undefined => seen(by, who)?.attention;

function ruleChecks(): void {
  console.log("who could be looking it up");
  const players = ["a", "b"].map((id): PlayerPublic => ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED }));
  for (const { id } of listModeInfo()) {
    const mode = getMode(id);
    const state = mode?.init(players, {}, 0);
    check(`${id}: everybody at the first question, but nobody who only watches`, !!mode && mode.isThinking(state, "a") && mode.isThinking(state, "b") && !mode.isThinking(state, "x"));
  }
  for (const [id, answer] of [["how-much", "5"], ["no-duplicates", "cat"], ["bluff", "a purple goat"], ["where-in-jordan", { lat: 31.95, lon: 35.93, lock: true }]] as const) {
    const mode = getMode(id);
    const after = mode?.handleAction(mode.init(players, {}, 0), "a", answer, 1);
    check(`${id}: not after answering`, !!mode && !mode.isThinking(after, "a") && mode.isThinking(after, "b"));
  }
}

async function roomChecks(): Promise<void> {
  const [a, b, c, d, e] = await Promise.all(["a", "b", "c", "d", "e"].map(phone));
  const made = await call<{ code: RoomCode }>((cb) => a.socket.emit("room:create", { playerId: a.id, nickname: "a" }, cb));
  if (!made.ok) throw new Error("no room");
  const { code } = made.data;
  await join(b, code);

  console.log("in the lounge");
  b.socket.emit("player:away", { away: true });
  await sleep(PEEK_MS + 300);
  check("another app: away, and never cheating", attention(a, b) === "away", attention(a, b));
  (b.socket as unknown as Socket).emit("player:away", { away: "no" });
  (b.socket as unknown as Socket).emit("player:away", null);
  await sleep(60);
  check("nonsense changes nothing", attention(a, b) === "away");
  b.socket.emit("player:away", { away: false });
  await sleep(60);
  check("back again", attention(a, b) === "here");

  console.log("coming late");
  b.socket.emit("player:ready", { ready: true });
  await sleep(60);
  await call((cb) => a.socket.emit("leader:openModeSelect", cb));
  check("while the leader picks a game", (await join(c, code)).ok && a.room?.phase === "MODE_SELECT");
  await call((cb) => a.socket.emit("leader:selectMode", { modeId: "how-much" }, cb));
  await call((cb) => a.socket.emit("leader:startMode", cb));
  await sleep(60);
  check("and then they play", c.view?.scores.some((s) => s.playerId === c.id) ?? false, c.view);
  check("in the middle of a game", (await join(d, code)).ok);
  await sleep(60);
  check("they see it, but do not play", d.view?.modeId === "how-much" && !d.view.scores.some((s) => s.playerId === d.id), d.view);

  console.log("leaving a question");
  b.socket.emit("player:away", { away: true });
  await sleep(60);
  check("at first only away", attention(a, b) === "away", attention(a, b));
  b.socket.emit("player:away", { away: false });
  await sleep(PEEK_MS + 300);
  check("a slip of the thumb is forgiven", attention(a, b) === "here", attention(a, b));
  b.socket.emit("player:away", { away: true });
  d.socket.emit("player:away", { away: true });
  await sleep(PEEK_MS + 300);
  check("gone for longer: cheating", attention(a, b) === "cheating", attention(a, b));
  check("whoever only watches is just away", attention(a, d) === "away", attention(a, d));
  b.socket.emit("player:away", { away: false });
  await sleep(60);
  check("coming back does not clear it", attention(a, b) === "cheating" && attention(b, b) === "cheating");
  await call((cb) => c.socket.emit("mode:answer", { text: "5" }, cb));
  c.socket.emit("player:away", { away: true });
  await sleep(PEEK_MS + 300);
  check("after answering everybody may go", attention(a, c) === "away", attention(a, c));
  c.socket.emit("player:away", { away: false });

  for (const p of [a, b]) await call((cb) => p.socket.emit("mode:answer", { text: "7" }, cb));
  await sleep(300);
  check("it is still there at the reveal", a.view?.modeId === "how-much" && a.view.stage === "reveal" && attention(a, b) === "cheating");
  for (const p of [a, b, c]) await call((cb) => p.socket.emit("mode:next", cb));
  await sleep(400);
  check("the next question does not wait for people who watch", a.view?.modeId === "how-much" && a.view.round === 2, a.view);
  check("a new question, a new chance", attention(a, b) === "here", attention(a, b));

  b.socket.emit("player:away", { away: true });
  await sleep(30);
  b.socket.disconnect();
  await sleep(PEEK_MS + 300);
  check("a phone that went to sleep on the way is caught too", attention(a, b) === "cheating" && seen(a, b)?.connected === false, seen(a, b));
  c.socket.disconnect();
  await sleep(PEEK_MS + 300);
  check("a lost connection is offline, not cheating", attention(a, c) === "here" && seen(a, c)?.connected === false, seen(a, c));

  await call((cb) => a.socket.emit("leader:backToLobby", cb));
  await sleep(60);
  check("nothing is left in the lounge", a.room?.players.every((p) => p.attention !== "cheating") ?? false);

  console.log("teams are fixed");
  d.socket.emit("player:ready", { ready: true });
  await sleep(60);
  await call((cb) => a.socket.emit("leader:openModeSelect", cb));
  await call((cb) => a.socket.emit("leader:openTeams", cb));
  const late = await join(e, code);
  check("nobody joins a team match halfway", a.room?.phase === "TEAMS" && !late.ok && late.error === "BAD_PHASE", late);
  for (const p of [a, d, e]) p.socket.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], { env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", PEEK_MS: String(PEEK_MS), HM_REVEAL_MS: "20000" }, stdio: "inherit" });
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
