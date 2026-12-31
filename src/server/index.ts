import { createServer } from "node:http";
import { Server } from "socket.io";
import type {
  ClientToServerEvents,
  InterServerEvents,
  ServerToClientEvents,
  SocketData,
} from "../shared/types";
import { keepMissed } from "./missedAnswers";
import { registerBoardHandlers } from "./board/handlers";
import { loadHistory } from "./questionHistory";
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

loadHistory(process.env.HISTORY_FILE ?? ".data/question-history.json");
if (process.env.HISTORY_FILE !== "") keepMissed(".data/missed-answers.json");
registerSocketHandlers(io);
registerBoardHandlers(io);

httpServer.listen(PORT, () => {
  console.log(`[server] socket.io listening on :${PORT}`);
});
