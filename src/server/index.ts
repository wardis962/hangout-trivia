import { createServer } from "node:http";
import { Server } from "socket.io";
import type {
  ClientToServerEvents,
  InterServerEvents,
  ServerToClientEvents,
  SocketData,
} from "../shared/types";
import { registerAccountHandlers, sendAccount } from "./accountHandlers";
import { moveOldHistory, rememberSeen, saved, startAccounts } from "./accounts";
import { openDb, type Db } from "./db";
import { keepMissed } from "./missedAnswers";
import { registerBoardHandlers } from "./board/handlers";
import { keepSeenWith, loadHistory } from "./questionHistory";
import { registerSocketHandlers } from "./socketHandlers";

const PORT = Number(process.env.PORT ?? 3001);

// Dev: allow the Next.js client from localhost or any LAN address (phones on Wi-Fi).
// Set CLIENT_ORIGIN to lock this down in production.
const LAN_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("hangout-trivia socket server");
});

const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(
  httpServer,
  {
    cors: {
      origin: process.env.CLIENT_ORIGIN ?? LAN_ORIGIN,
    },
  },
);

if (process.env.HISTORY_FILE !== undefined) loadHistory(process.env.HISTORY_FILE);
if (process.env.HISTORY_FILE !== "") keepMissed(".data/missed-answers.json");
registerAccountHandlers(io);
registerSocketHandlers(io);
registerBoardHandlers(io);

httpServer.listen(PORT, () => {
  console.log(`[server] socket.io listening on :${PORT}`);
  // Only now: a second server by mistake stops at the port, before it could open the same database files.
  void openAccounts();
});

let db: Db | null = null;

async function openAccounts(): Promise<void> {
  db = await openDb();
  if (db?.local && process.env.HISTORY_FILE === undefined) await moveOldHistory(db, ".data/question-history.json").catch((err: unknown) => console.warn("[db] the old question history stays where it is:", err));
  startAccounts(db, (account) => sendAccount(io, account));
  if (!db) return;
  keepSeenWith(rememberSeen);
  console.log("[db] accounts are open");
}

/** A host asks before it stops the server. What is still on its way to the database gets there first. */
async function stop(): Promise<void> {
  io.disconnectSockets();
  await Promise.race([saved(), new Promise((r) => setTimeout(r, 8_000))]);
  await db?.close().catch(() => undefined);
  process.exit(0);
}
process.once("SIGTERM", () => void stop());
process.once("SIGINT", () => void stop());
