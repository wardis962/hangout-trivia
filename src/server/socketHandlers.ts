import type { Server, Socket } from "socket.io";
import type {
  Ack,
  ClientToServerEvents,
  InterServerEvents,
  RoomCode,
  ServerToClientEvents,
  SocketData,
} from "../shared/types";
import { SYNC_INTERVAL_MS } from "../shared/lobby";
import {
  backToLobby,
  collectDirtyPositions,
  createRoom,
  disconnectPlayer,
  equipPlayer,
  gameViews,
  getRoom,
  joinRoom,
  leaveRoom,
  movePlayer,
  openModeSelect,
  playerAction,
  startMode,
  tickGames,
  selectMode,
  setReady,
  toRoomState,
} from "./roomManager";

export type TypedServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

type AckFn<T> = (result: Ack<T>) => void;

/** Clients can send anything; only call an ack that really is a function. */
function safeAck<T>(ack: unknown): AckFn<T> {
  return typeof ack === "function" ? (ack as AckFn<T>) : () => undefined;
}

export function registerSocketHandlers(io: TypedServer): void {
  const sendViews = (code: RoomCode): void => {
    for (const { socketId, view } of gameViews(code, Date.now())) {
      io.to(socketId).emit("mode:state", view);
    }
  };

  // Game clock: advances timers and pushes new views when something changed.
  setInterval(() => {
    for (const { code, phaseChanged } of tickGames(Date.now())) {
      if (phaseChanged) broadcast(code);
      sendViews(code);
    }
  }, 200).unref();

  // One shared timer broadcasts positions for every room that moved (~12 Hz).
  setInterval(() => {
    for (const { code, positions } of collectDirtyPositions()) {
      io.to(code).emit("lobby:positions", positions);
    }
  }, SYNC_INTERVAL_MS).unref();

  const broadcast = (code: RoomCode): void => {
    const room = getRoom(code);
    if (room) io.to(code).emit("room:state", toRoomState(room));
  };

  io.on("connection", (socket: TypedSocket) => {
    socket.data.playerId = null;
    socket.data.roomCode = null;

    const detach = (): void => {
      const { roomCode, playerId } = socket.data;
      if (roomCode && playerId) {
        void socket.leave(roomCode);
        const room = leaveRoom(roomCode, playerId);
        if (room) broadcast(room.code);
      }
      socket.data.roomCode = null;
      socket.data.playerId = null;
    };

    const attach = (code: RoomCode, playerId: string): void => {
      if (socket.data.roomCode && socket.data.roomCode !== code) detach();
      socket.data.roomCode = code;
      socket.data.playerId = playerId;
      void socket.join(code);
      broadcast(code);
      sendViews(code); // a rejoin in the middle of a game needs the current question
    };

    socket.on("room:create", (payload, ack) => {
      const reply = safeAck<{ code: RoomCode }>(ack);
      const result = createRoom(payload?.playerId, payload?.nickname, socket.id);
      if (!result.ok) return reply(result);
      const { room } = result.data;
      attach(room.code, payload.playerId);
      reply({ ok: true, data: { code: room.code } });
    });

    socket.on("room:join", (payload, ack) => {
      const reply = safeAck<{ code: RoomCode }>(ack);
      const result = joinRoom(payload?.code, payload?.playerId, payload?.nickname, socket.id);
      if (!result.ok) return reply(result);
      const { room } = result.data;
      attach(room.code, payload.playerId);
      reply({ ok: true, data: { code: room.code } });
    });

    socket.on("room:leave", () => detach());

    socket.on("player:ready", (payload) => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return;
      if (setReady(roomCode, playerId, payload?.ready)) broadcast(roomCode);
    });

    socket.on("player:move", (payload) => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return;
      movePlayer(roomCode, playerId, payload?.x, payload?.y, Date.now());
    });

    socket.on("player:equip", (payload) => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return;
      if (equipPlayer(roomCode, playerId, payload)) broadcast(roomCode);
    });

    socket.on("leader:openModeSelect", (ack) => {
      const reply = safeAck<null>(ack);
      const result = openModeSelect(socket.data.roomCode, socket.data.playerId);
      if (!result.ok) return reply(result);
      broadcast(result.data.room.code);
      reply({ ok: true, data: null });
    });

    socket.on("leader:selectMode", (payload, ack) => {
      const reply = safeAck<null>(ack);
      const result = selectMode(socket.data.roomCode, socket.data.playerId, payload?.modeId);
      if (!result.ok) return reply(result);
      broadcast(result.data.room.code);
      reply({ ok: true, data: null });
    });

    socket.on("leader:startMode", (ack) => {
      const reply = safeAck<null>(ack);
      const result = startMode(socket.data.roomCode, socket.data.playerId, Date.now());
      if (!result.ok) return reply(result);
      broadcast(result.data.room.code);
      sendViews(result.data.room.code);
      reply({ ok: true, data: null });
    });

    socket.on("leader:backToLobby", (ack) => {
      const reply = safeAck<null>(ack);
      const result = backToLobby(socket.data.roomCode, socket.data.playerId);
      if (!result.ok) return reply(result);
      broadcast(result.data.room.code);
      reply({ ok: true, data: null });
    });

    socket.on("mode:answer", (payload, ack) => {
      const reply = safeAck<null>(ack);
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return reply({ ok: false, error: "NOT_IN_ROOM" });
      if (!playerAction(roomCode, playerId, payload?.text, Date.now())) {
        return reply({ ok: false, error: "BAD_PHASE" });
      }
      sendViews(roomCode);
      reply({ ok: true, data: null });
    });

    socket.on("mode:judge", (payload, ack) => {
      const reply = safeAck<null>(ack);
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return reply({ ok: false, error: "NOT_IN_ROOM" });
      if (!playerAction(roomCode, playerId, payload, Date.now())) {
        return reply({ ok: false, error: "BAD_PHASE" });
      }
      sendViews(roomCode);
      reply({ ok: true, data: null });
    });

    socket.on("mode:team", (payload, ack) => {
      const reply = safeAck<null>(ack);
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return reply({ ok: false, error: "NOT_IN_ROOM" });
      if (!playerAction(roomCode, playerId, payload, Date.now())) {
        return reply({ ok: false, error: "BAD_PHASE" });
      }
      sendViews(roomCode);
      reply({ ok: true, data: null });
    });

    // Note: the game clock ends a round early once every connected player has answered.
    socket.on("disconnect", () => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return;
      const room = disconnectPlayer(roomCode, playerId, socket.id);
      if (room) broadcast(room.code);
    });
  });
}
