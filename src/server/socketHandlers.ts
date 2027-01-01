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
import { sendAccount, settleUp } from "./accountHandlers";
import { accountOf, ownedOf, rename, wear } from "./accounts";
import { NEXT } from "./modes/types";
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
  nextGame,
  openModeSelect,
  openTeams,
  playerAction,
  startMode,
  tickGames,
  selectMode,
  setAway,
  setLang,
  setReady,
  setTeam,
  shuffleTeams,
  slapPlayer,
  playTower,
  tickTowers,
  towerOf,
  kickBall,
  whereIsBall,
  startMatch,
  toRoomState,
  type TowerMove,
} from "./roomManager";

export type TypedServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;
export type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

type AckFn<T> = (result: Ack<T>) => void;

/** Clients can send anything; only call an ack that really is a function. */
function safeAck<T>(ack: unknown): AckFn<T> {
  return typeof ack === "function" ? (ack as AckFn<T>) : () => undefined;
}

/** Short, because people wait for the next floor. */
const TOWER_TICK_MS = 60;

export function registerSocketHandlers(io: TypedServer): void {
  const sendViews = (code: RoomCode): void => {
    for (const { socketId, view } of gameViews(code, Date.now())) {
      io.to(socketId).emit("mode:state", view);
    }
  };

  // Game clock: advances timers and pushes new views when something changed.
  setInterval(() => {
    for (const { code, roomChanged } of tickGames(Date.now())) {
      if (roomChanged) broadcast(code);
      sendViews(code);
    }
  }, 200).unref();

  // One shared timer broadcasts positions for every room that moved (~12 Hz).
  setInterval(() => {
    for (const { code, positions } of collectDirtyPositions()) {
      io.to(code).emit("lobby:positions", positions);
    }
  }, SYNC_INTERVAL_MS).unref();

  const sendTowers = (): void => {
    const now = Date.now();
    for (const code of tickTowers(now)) io.to(code).emit("tower:state", towerOf(code, now));
  };
  setInterval(sendTowers, TOWER_TICK_MS).unref();

  const broadcast = (code: RoomCode): void => {
    settleUp();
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
      socket.emit("tower:state", towerOf(code, Date.now()));
      sendViews(code); // a rejoin in the middle of a game needs the current question
    };

    socket.on("room:create", (payload, ack) => {
      const reply = safeAck<{ code: RoomCode }>(ack);
      const account = accountOf(socket.data.accountId);
      const result = createRoom(payload?.playerId, payload?.nickname, socket.id, payload?.lang, account);
      if (!result.ok) return reply(result);
      const { room } = result.data;
      if (account) rename(account, payload.nickname);
      attach(room.code, account?.playerId ?? payload.playerId);
      reply({ ok: true, data: { code: room.code } });
    });

    socket.on("room:join", (payload, ack) => {
      const reply = safeAck<{ code: RoomCode }>(ack);
      const account = accountOf(socket.data.accountId);
      if (account) rename(account, payload?.nickname);
      const result = joinRoom(payload?.code, payload?.playerId, payload?.nickname, socket.id, account);
      if (!result.ok) return reply(result);
      const { room } = result.data;
      attach(room.code, account?.playerId ?? payload.playerId);
      reply({ ok: true, data: { code: room.code } });
    });

    socket.on("room:leave", () => detach());

    socket.on("player:away", (payload) => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return;
      if (setAway(roomCode, playerId, socket.id, payload?.away, Date.now())) broadcast(roomCode);
    });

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

    socket.on("player:slap", (payload) => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return;
      const slap = slapPlayer(roomCode, playerId, payload?.targetId, Date.now());
      if (slap) io.to(roomCode).emit("lobby:slap", slap);
    });

    socket.on("player:kick", (payload) => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return;
      const now = Date.now();
      const kick = kickBall(roomCode, playerId, payload?.angle, payload?.soft, now);
      if (kick) return void io.to(roomCode).emit("lobby:ball", kick);
      // Their screen has already kicked it: put it back.
      const ball = whereIsBall(roomCode, now);
      if (ball) socket.emit("lobby:ball", { ...ball, playerId });
    });

    socket.on("ball:where", (ack) => {
      const ball = whereIsBall(socket.data.roomCode, Date.now());
      if (ball && typeof ack === "function") ack(ball);
    });

    const tower = (move: TowerMove): boolean => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId || !playTower(roomCode, playerId, move, Date.now())) return false;
      // At once, not with the next tick: everybody is waiting for it to land.
      sendTowers();
      return true;
    };
    socket.on("tower:join", () => void tower({ kind: "join" }));
    socket.on("tower:leave", () => void tower({ kind: "leave" }));
    socket.on("tower:start", () => void tower({ kind: "start" }));
    socket.on("tower:drop", (payload, ack) => {
      const counted = tower({ kind: "drop", turn: payload?.turn, t: payload?.t });
      if (typeof ack === "function") ack(counted);
    });

    socket.on("player:equip", (payload) => {
      const { roomCode, playerId } = socket.data;
      const account = accountOf(socket.data.accountId);
      if (account) {
        wear(account, payload);
        // Also when it was refused: their screen has already put it on.
        sendAccount(io, account);
      }
      if (!roomCode || !playerId) return;
      if (equipPlayer(roomCode, playerId, payload, ownedOf(account))) broadcast(roomCode);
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

    /** Tells everyone what the leader did, or only the leader what went wrong. */
    const lead = (result: ReturnType<typeof openTeams>, ack: unknown): void => {
      const reply = safeAck<null>(ack);
      if (!result.ok) return reply(result);
      broadcast(result.data.room.code);
      sendViews(result.data.room.code);
      reply({ ok: true, data: null });
    };
    socket.on("leader:setLang", (payload, ack) => lead(setLang(socket.data.roomCode, socket.data.playerId, payload?.lang), ack));
    socket.on("leader:openTeams", (ack) => lead(openTeams(socket.data.roomCode, socket.data.playerId), ack));
    socket.on("leader:setTeam", (payload, ack) =>
      lead(setTeam(socket.data.roomCode, socket.data.playerId, payload?.playerId, payload?.team), ack),
    );
    socket.on("leader:shuffleTeams", (ack) => lead(shuffleTeams(socket.data.roomCode, socket.data.playerId), ack));
    socket.on("leader:startMatch", (ack) => lead(startMatch(socket.data.roomCode, socket.data.playerId, Date.now()), ack));
    socket.on("leader:nextGame", (ack) => lead(nextGame(socket.data.roomCode, socket.data.playerId, Date.now()), ack));

    socket.on("leader:backToLobby", (ack) => {
      const reply = safeAck<null>(ack);
      const result = backToLobby(socket.data.roomCode, socket.data.playerId);
      if (!result.ok) return reply(result);
      broadcast(result.data.room.code);
      reply({ ok: true, data: null });
    });

    /** Hands an action to the running game. The game itself checks what is in it. */
    const act = (action: unknown, ack: unknown): void => {
      const reply = safeAck<null>(ack);
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return reply({ ok: false, error: "NOT_IN_ROOM" });
      if (!playerAction(roomCode, playerId, action, Date.now())) return reply({ ok: false, error: "BAD_PHASE" });
      sendViews(roomCode);
      reply({ ok: true, data: null });
    };
    socket.on("mode:answer", (payload, ack) => act(payload?.text, ack));
    socket.on("mode:judge", act);
    socket.on("mode:pin", act);
    socket.on("mode:vote", act);
    socket.on("mode:next", (ack) => act(NEXT, ack));

    // Note: the game clock ends a round early once every connected player has answered.
    socket.on("disconnect", () => {
      const { roomCode, playerId } = socket.data;
      if (!roomCode || !playerId) return;
      const room = disconnectPlayer(roomCode, playerId, socket.id);
      if (room) broadcast(room.code);
    });
  });
}
