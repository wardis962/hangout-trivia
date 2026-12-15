// End-to-end smoke test for the room core. Run with the server up: npm run dev:server, then npm run smoke.
import { io, type Socket } from "socket.io-client";
import type {
  Ack,
  ClientToServerEvents,
  RoomCode,
  RoomState,
  ServerToClientEvents,
} from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const URL = process.env.SOCKET_URL ?? "http://localhost:3001";
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

function connect(): Promise<Client> {
  return new Promise((resolve, reject) => {
    const socket: Client = io(URL, { transports: ["websocket"], forceNew: true });
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", reject);
  });
}

function call<T>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> {
  return new Promise((resolve) => run(resolve));
}

function nextState(socket: Client, predicate: (s: RoomState) => boolean): Promise<RoomState> {
  return new Promise((resolve) => {
    const handler = (state: RoomState): void => {
      if (predicate(state)) {
        socket.off("room:state", handler);
        resolve(state);
      }
    };
    socket.on("room:state", handler);
  });
}

async function main(): Promise<void> {
  const leaderId = "leader-player-0001";
  const guestId = "guest-player-0002";
  const a = await connect();
  const b = await connect();

  console.log("create / join");
  const created = await call<{ code: RoomCode }>((cb) =>
    a.emit("room:create", { playerId: leaderId, nickname: "  Host  " }, cb),
  );
  check("create ok", created.ok);
  if (!created.ok) throw new Error("cannot continue");
  const code = created.data.code;
  check("code is 4 letters", /^[A-Z]{4}$/.test(code), code);

  const bad = await call((cb) => b.emit("room:join", { code: "ZZZZ", playerId: guestId, nickname: "G" }, cb));
  check("unknown room rejected", !bad.ok && bad.error === "ROOM_NOT_FOUND", bad);
  const badNick = await call((cb) => b.emit("room:join", { code, playerId: guestId, nickname: "   " }, cb));
  check("blank nickname rejected", !badNick.ok && badNick.error === "NICKNAME_INVALID", badNick);

  const sawGuest = nextState(a, (s) => s.players.length === 2);
  const joined = await call((cb) => b.emit("room:join", { code: code.toLowerCase(), playerId: guestId, nickname: "Guest" }, cb));
  check("join ok (case-insensitive)", joined.ok, joined);
  const two = await sawGuest;
  check("leader sees 2 players", two.players.length === 2);
  check("creator is leader, nickname trimmed", two.leaderId === leaderId && two.players[0].nickname === "Host");

  console.log("permissions and gating");
  const notLeader = await call((cb) => b.emit("leader:openModeSelect", cb));
  check("non-leader gets NOT_LEADER", !notLeader.ok && notLeader.error === "NOT_LEADER", notLeader);
  const notReady = await call((cb) => a.emit("leader:openModeSelect", cb));
  check("not-ready gets PLAYERS_NOT_READY", !notReady.ok && notReady.error === "PLAYERS_NOT_READY", notReady);
  const earlyPick = await call((cb) => a.emit("leader:selectMode", { modeId: "stub" }, cb));
  check("selectMode in LOBBY gets BAD_PHASE", !earlyPick.ok && earlyPick.error === "BAD_PHASE", earlyPick);

  console.log("ready -> MODE_SELECT");
  const readyState = nextState(a, (s) => s.players.some((p) => p.playerId === guestId && p.ready));
  b.emit("player:ready", { ready: true });
  await readyState;
  const modeSelect = nextState(b, (s) => s.phase === "MODE_SELECT");
  const opened = await call((cb) => a.emit("leader:openModeSelect", cb));
  check("leader opens MODE_SELECT", opened.ok, opened);
  const ms = await modeSelect;
  check("guest sees MODE_SELECT with modes", ms.phase === "MODE_SELECT" && ms.availableModes.length > 0);
  const unknown = await call((cb) => a.emit("leader:selectMode", { modeId: "nope" }, cb));
  check("unknown mode rejected", !unknown.ok && unknown.error === "UNKNOWN_MODE", unknown);
  const picked = await call((cb) => a.emit("leader:selectMode", { modeId: "stub" }, cb));
  check("leader selects mode", picked.ok, picked);

  console.log("reconnect keeps one player");
  b.disconnect();
  const c = await connect();
  const afterJoin = nextState(c, (s) => s.players.length >= 1);
  const rejoined = await call((cb) => c.emit("room:join", { code, playerId: guestId, nickname: "Guest" }, cb));
  check("rejoin in MODE_SELECT ok", rejoined.ok, rejoined);
  const after = await afterJoin;
  check("still 2 players, guest connected", after.players.length === 2 && after.players.every((p) => p.connected), after.players);

  console.log("garbage input does not crash the server");
  (a as unknown as Socket).emit("room:join", null);
  (a as unknown as Socket).emit("room:create", { playerId: 5 }, "not-a-function");
  const stillAlive = await call<{ code: RoomCode }>((cb) =>
    c.emit("room:join", { code, playerId: guestId, nickname: "Guest" }, cb),
  );
  check("server still responds", stillAlive.ok);

  console.log("solo room survives a refresh");
  const soloId = "solo-player-00003";
  const s1 = await connect();
  const soloCreated = await call<{ code: RoomCode }>((cb) =>
    s1.emit("room:create", { playerId: soloId, nickname: "Solo" }, cb),
  );
  if (!soloCreated.ok) throw new Error("solo create failed");
  s1.disconnect();
  await new Promise((r) => setTimeout(r, 300));
  const s2 = await connect();
  const soloState = nextState(s2, (s) => s.players.length === 1);
  const soloRejoin = await call((cb) =>
    s2.emit("room:join", { code: soloCreated.data.code, playerId: soloId, nickname: "Solo" }, cb),
  );
  check("solo rejoin ok after disconnect", soloRejoin.ok, soloRejoin);
  const solo = await soloState;
  check("same leader, one player", solo.leaderId === soloId && solo.players.length === 1, solo);
  s2.disconnect();

  a.disconnect();
  c.disconnect();
}

main()
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
