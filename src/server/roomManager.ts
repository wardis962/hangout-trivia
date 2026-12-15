import { randomInt } from "node:crypto";
import {
  MAX_PLAYERS_PER_ROOM,
  NICKNAME_MAX_LENGTH,
  ROOM_CODE_LENGTH,
  type Ack,
  type PlayerPublic,
  type RoomCode,
  type RoomError,
  type RoomPhase,
  type RoomState,
} from "../shared/types";
import { getMode, listModeInfo } from "./modes/registry";

interface Player {
  playerId: string;
  nickname: string;
  ready: boolean;
  connected: boolean;
  /** Current socket; used to ignore disconnects from stale sockets (refresh, StrictMode). */
  socketId: string | null;
}

interface Room {
  code: RoomCode;
  phase: RoomPhase;
  leaderId: string;
  players: Map<string, Player>; // insertion order = join order
  selectedModeId: string | null;
  /** Pending cleanup when everyone is offline; cancelled on rejoin. */
  emptyTimer: ReturnType<typeof setTimeout> | null;
}

// Keep an all-offline room alive briefly so refreshes and app-switching don't destroy it.
const EMPTY_ROOM_GRACE_MS = 5 * 60 * 1000;

// No I or O, to avoid confusion with 1 and 0 when read aloud.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_PATTERN = /^[A-Z]{4}$/;

const rooms = new Map<RoomCode, Room>();

const fail = (error: RoomError): Ack<never> => ({ ok: false, error });

export function normalizeCode(raw: unknown): RoomCode | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

function normalizeNickname(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const nickname = raw.trim().replace(/\s+/g, " ");
  return nickname.length >= 1 && nickname.length <= NICKNAME_MAX_LENGTH ? nickname : null;
}

function isPlayerId(raw: unknown): raw is string {
  return typeof raw === "string" && raw.length >= 8 && raw.length <= 64;
}

function generateCode(): RoomCode {
  for (;;) {
    let code = "";
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
}

export function toRoomState(room: Room): RoomState {
  const players: PlayerPublic[] = Array.from(room.players.values(), (p) => ({
    playerId: p.playerId,
    nickname: p.nickname,
    isLeader: p.playerId === room.leaderId,
    ready: p.ready,
    connected: p.connected,
  }));
  return {
    code: room.code,
    phase: room.phase,
    leaderId: room.leaderId,
    players,
    availableModes: listModeInfo(),
    selectedModeId: room.selectedModeId,
  };
}

export function getRoom(code: RoomCode | null): Room | undefined {
  return code ? rooms.get(code) : undefined;
}

export function createRoom(
  playerId: unknown,
  nicknameRaw: unknown,
  socketId: string,
): Ack<{ room: Room }> {
  const nickname = normalizeNickname(nicknameRaw);
  if (!nickname) return fail("NICKNAME_INVALID");
  if (!isPlayerId(playerId)) return fail("INVALID_REQUEST");
  const room: Room = {
    code: generateCode(),
    phase: "LOBBY",
    leaderId: playerId,
    players: new Map(),
    selectedModeId: null,
    emptyTimer: null,
  };
  room.players.set(playerId, { playerId, nickname, ready: false, connected: true, socketId });
  rooms.set(room.code, room);
  return { ok: true, data: { room } };
}

export function joinRoom(
  codeRaw: unknown,
  playerId: unknown,
  nicknameRaw: unknown,
  socketId: string,
): Ack<{ room: Room }> {
  const code = normalizeCode(codeRaw);
  if (!code || !isPlayerId(playerId)) return fail("INVALID_REQUEST");
  const room = rooms.get(code);
  if (!room) return fail("ROOM_NOT_FOUND");

  const existing = room.players.get(playerId);
  if (existing) {
    // Rejoin (refresh / reconnect): re-attach and keep ready state.
    existing.connected = true;
    existing.socketId = socketId;
    cancelEmptyTimer(room);
    return { ok: true, data: { room } };
  }

  const nickname = normalizeNickname(nicknameRaw);
  if (!nickname) return fail("NICKNAME_INVALID");
  if (room.phase !== "LOBBY") return fail("BAD_PHASE");
  if (room.players.size >= MAX_PLAYERS_PER_ROOM) return fail("ROOM_FULL");
  room.players.set(playerId, { playerId, nickname, ready: false, connected: true, socketId });
  cancelEmptyTimer(room);
  return { ok: true, data: { room } };
}

function cancelEmptyTimer(room: Room): void {
  if (room.emptyTimer) {
    clearTimeout(room.emptyTimer);
    room.emptyTimer = null;
  }
}

function promoteLeaderIfNeeded(room: Room): void {
  const leader = room.players.get(room.leaderId);
  if (leader?.connected) return;
  const next = Array.from(room.players.values()).find((p) => p.connected);
  if (next) room.leaderId = next.playerId;
}

/** Marks a player offline (socket gone). Ignores stale sockets. Returns the room if it still exists. */
export function disconnectPlayer(code: RoomCode, playerId: string, socketId: string): Room | null {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  if (!room || !player || player.socketId !== socketId) return room ?? null;
  player.connected = false;
  player.socketId = null;
  return settleRoom(room);
}

/** Removes a player who left on purpose. Returns the room if it still exists. */
export function leaveRoom(code: RoomCode, playerId: string): Room | null {
  const room = rooms.get(code);
  if (!room) return null;
  room.players.delete(playerId);
  return settleRoom(room);
}

function settleRoom(room: Room): Room | null {
  if (room.players.size === 0) {
    cancelEmptyTimer(room);
    rooms.delete(room.code);
    return null;
  }
  const anyoneConnected = Array.from(room.players.values()).some((p) => p.connected);
  if (!anyoneConnected) {
    if (!room.emptyTimer) {
      room.emptyTimer = setTimeout(() => rooms.delete(room.code), EMPTY_ROOM_GRACE_MS);
      room.emptyTimer.unref();
    }
    return room;
  }
  promoteLeaderIfNeeded(room);
  return room;
}

export function setReady(code: RoomCode, playerId: string, ready: unknown): Room | null {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  if (!room || !player || typeof ready !== "boolean" || room.phase !== "LOBBY") return null;
  player.ready = ready;
  return room;
}

export function openModeSelect(code: RoomCode | null, playerId: string | null): Ack<{ room: Room }> {
  const room = getRoom(code);
  if (!room || !playerId || !room.players.has(playerId)) return fail("NOT_IN_ROOM");
  if (room.leaderId !== playerId) return fail("NOT_LEADER");
  if (room.phase !== "LOBBY") return fail("BAD_PHASE");
  const othersReady = Array.from(room.players.values()).every(
    (p) => p.playerId === room.leaderId || !p.connected || p.ready,
  );
  if (!othersReady) return fail("PLAYERS_NOT_READY");
  room.phase = "MODE_SELECT";
  return { ok: true, data: { room } };
}

export function selectMode(
  code: RoomCode | null,
  playerId: string | null,
  modeId: unknown,
): Ack<{ room: Room }> {
  const room = getRoom(code);
  if (!room || !playerId || !room.players.has(playerId)) return fail("NOT_IN_ROOM");
  if (room.leaderId !== playerId) return fail("NOT_LEADER");
  if (room.phase !== "MODE_SELECT") return fail("BAD_PHASE");
  if (typeof modeId !== "string" || !getMode(modeId)) return fail("UNKNOWN_MODE");
  room.selectedModeId = modeId;
  return { ok: true, data: { room } };
}
