// Plays a full No Duplicates game on its own short-timer server. Run: npm run smoke:game
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { matchAnswer } from "../src/server/modes/answerMatching";
import type {
  Ack,
  ClientToServerEvents,
  GameView,
  RoomCode,
  ServerToClientEvents,
} from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const PORT = 3999;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

function connect(): Promise<Client> {
  return new Promise((resolve) => {
    // Keeps retrying until the freshly spawned server is listening.
    const socket: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
    socket.once("connect", () => resolve(socket));
  });
}

function call<T>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> {
  return new Promise((resolve) => run(resolve));
}

/** Records every view so a test can never miss one that arrived early. */
function watch(socket: Client) {
  const seen: GameView[] = [];
  socket.on("mode:state", (v) => seen.push(v));
  return async (predicate: (v: GameView) => boolean): Promise<GameView> => {
    for (let i = 0; i < 200; i++) {
      const found = seen.find(predicate);
      if (found) return found;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error("timed out waiting for a game view");
  };
}

async function main(): Promise<void> {
  console.log("answer matching");
  const list = ["United States|USA|America", "Austria", "Australia", "Iran", "Iraq", "Jordan"];
  check("alias", matchAnswer("usa", list) === "United States");
  check("case and punctuation", matchAnswer("  JORDAN! ", list) === "Jordan");
  check("one typo in a long word", matchAnswer("Jordon", list) === "Jordan");
  check("no typo guessing for short words", matchAnswer("Irak", list) === null);
  check("unknown answer", matchAnswer("Narnia", list) === null);

  console.log("full game");
  const a = await connect();
  const b = await connect();
  const c = await connect();
  const viewA = watch(a);
  const viewB = watch(b);
  const created = await call<{ code: RoomCode }>((cb) =>
    a.emit("room:create", { playerId: "game-leader-0001", nickname: "A" }, cb),
  );
  if (!created.ok) throw new Error("create failed");
  const { code } = created.data;
  await call((cb) => b.emit("room:join", { code, playerId: "game-guest-00002", nickname: "B" }, cb));
  await call((cb) => c.emit("room:join", { code, playerId: "game-guest-00003", nickname: "C" }, cb));
  b.emit("player:ready", { ready: true });
  c.emit("player:ready", { ready: true });
  await new Promise((r) => setTimeout(r, 200));
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "no-duplicates" }, cb));
  const notLeader = await call((cb) => b.emit("leader:startMode", cb));
  check("only the leader starts", !notLeader.ok && notLeader.error === "NOT_LEADER", notLeader);
  check("leader starts the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);

  const first = await viewB((v) => v.stage === "answering" && v.round === 1);
  check("question arrives without answers", first.prompt.startsWith("Name") && first.reveal.length === 0);

  // A and B give the same nonsense, C stays wrong in a different way.
  await call((cb) => a.emit("mode:answer", { text: "zzzz" }, cb));
  const beforeReveal = await viewB((v) => v.submittedIds.length === 1);
  check("others cannot see an answer early", beforeReveal.myAnswer === null && beforeReveal.reveal.length === 0);
  const twice = await call((cb) => a.emit("mode:answer", { text: "changed" }, cb));
  check("one answer per round", !twice.ok);
  await call((cb) => b.emit("mode:answer", { text: "zzzz" }, cb));
  await call((cb) => c.emit("mode:answer", { text: "qqqq" }, cb));
  const reveal = await viewA((v) => v.stage === "reveal" && v.round === 1);
  check("reveal once everyone answered", reveal.reveal.length === 3);
  check("off-list answers score 0", reveal.reveal.every((r) => r.outcome === "invalid" && r.points === 0), reveal.reveal);

  const second = await viewA((v) => v.stage === "answering" && v.round === 2);
  check("next round starts", second.submittedIds.length === 0);
  const done = await viewA((v) => v.stage === "results");
  check("results list every player", done.scores.length === 3);
  check("leader returns to the lobby", (await call((cb) => a.emit("leader:backToLobby", cb))).ok);

  a.disconnect();
  b.disconnect();
  c.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), ND_ROUNDS: "2", ND_ANSWER_MS: "3000", ND_REVEAL_MS: "600" },
  stdio: "inherit",
});

main()
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    server.kill();
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
