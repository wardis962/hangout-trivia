import { randomInt } from "node:crypto";
import {
  MAX_PLAYERS_PER_ROOM,
  NICKNAME_MAX_LENGTH,
  ROOM_CODE_LENGTH,
  type Ack,
  type GameView,
  type PlayerPosition,
  type PlayerPublic,
  type RoomCode,
  type RoomError,
  type RoomPhase,
  type RoomState,
} from "../shared/types";
import {
  DEFAULT_EQUIPPED,
  isValidEquipped,
  type Equipped,
} from "../shared/cosmetics";
import { clampToArena } from "../shared/arena";
import { MAX_SERVER_SPEED, SPAWN_POINT, clampToRoom, moveWithCollision } from "../shared/lobby";
import { getMode, listModeInfo } from "./modes/registry";
import { markSeen, seenBy } from "./questionHistory";

interface Player {
  playerId: string;
  nickname: string;
  ready: boolean;
  connected: boolean;
  /** Current socket; used to ignore disconnects from stale sockets (refresh, StrictMode). */
  socketId: string | null;
  x: number;
  y: number;
  lastMoveAt: number;
  equipped: Equipped;
}

interface Room {
  code: RoomCode;
  phase: RoomPhase;
  leaderId: string;
  players: Map<string, Player>; // insertion order = join order
  selectedModeId: string | null;
  /** State of the running (or just finished) game; opaque to the room. */
  game: { modeId: string; state: unknown } | null;
  /** Pending cleanup when everyone is offline; cancelled on rejoin. */
  emptyTimer: ReturnType<typeof setTimeout> | null;
  /** Someone moved since the last position broadcast. */
  positionsDirty: boolean;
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

/** Near the same point with a small spread, so avatars do not stack. */
function lobbySpawn(): { x: number; y: number } {
  const spread = () => (Math.random() - 0.5) * 2;
  return clampToRoom(SPAWN_POINT.x + spread(), SPAWN_POINT.y + spread() * 0.5);
}

function newPlayer(playerId: string, nickname: string, socketId: string): Player {
  const spawn = lobbySpawn();
  return {
    playerId,
    nickname,
    ready: false,
    connected: true,
    socketId,
    x: spawn.x,
    y: spawn.y,
    lastMoveAt: Date.now(),
    equipped: { ...DEFAULT_EQUIPPED },
  };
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
    x: p.x,
    y: p.y,
    equipped: p.equipped,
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
    game: null,
    emptyTimer: null,
    positionsDirty: false,
  };
  room.players.set(playerId, newPlayer(playerId, nickname, socketId));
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
  room.players.set(playerId, newPlayer(playerId, nickname, socketId));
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

export function movePlayer(code: RoomCode, playerId: string, x: unknown, y: unknown, now: number): void {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  if (!room || !player) return;
  const arena = room.phase === "MODE_ACTIVE" && room.game ? getMode(room.game.modeId)?.arena : undefined;
  if (arena ? !arena.canMove(room.game?.state, now) : room.phase !== "LOBBY") return;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return;

  // Anti-teleport: cap how far a player can travel since their last accepted move.
  const dt = Math.min(Math.max(now - player.lastMoveAt, 0), 250) / 1000;
  player.lastMoveAt = now;
  const maxStep = MAX_SERVER_SPEED * Math.max(dt, 0.05);
  const target = arena ? clampToArena(x, y) : clampToRoom(x, y);
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  const scale = dist > maxStep ? maxStep / dist : 1;
  const step = { x: player.x + dx * scale, y: player.y + dy * scale };
  const next = arena ? clampToArena(step.x, step.y) : moveWithCollision(player, step);
  if (next.x === player.x && next.y === player.y) return;
  player.x = next.x;
  player.y = next.y;
  room.positionsDirty = true;
}

export function equipPlayer(code: RoomCode, playerId: string, equipped: unknown): Room | null {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  if (!room || !player || !isValidEquipped(equipped)) return null;
  player.equipped = {
    character: equipped.character,
    color: equipped.color,
    hat: equipped.hat,
    face: equipped.face,
  };
  return room;
}

/** Rooms with fresh movement, as lightweight position lists. Clears each room's dirty flag. */
export function collectDirtyPositions(): { code: RoomCode; positions: PlayerPosition[] }[] {
  const out: { code: RoomCode; positions: PlayerPosition[] }[] = [];
  for (const room of rooms.values()) {
    if (!room.positionsDirty) continue;
    room.positionsDirty = false;
    out.push({
      code: room.code,
      positions: Array.from(room.players.values(), (p) => ({ playerId: p.playerId, x: p.x, y: p.y })),
    });
  }
  return out;
}

type RoomResult = Ack<{ room: Room }>;

function leaderRoom(code: RoomCode | null, playerId: string | null): RoomResult {
  const room = getRoom(code);
  if (!room || !playerId || !room.players.has(playerId)) return fail("NOT_IN_ROOM");
  if (room.leaderId !== playerId) return fail("NOT_LEADER");
  return { ok: true, data: { room } };
}

export function startMode(code: RoomCode | null, playerId: string | null, now: number): RoomResult {
  const result = leaderRoom(code, playerId);
  if (!result.ok) return result;
  const { room } = result.data;
  if (room.phase !== "MODE_SELECT") return fail("BAD_PHASE");
  const mode = room.selectedModeId ? getMode(room.selectedModeId) : undefined;
  if (!mode) return fail("UNKNOWN_MODE");
  const connected = toRoomState(room).players.filter((p) => p.connected);
  room.game = { modeId: mode.info.id, state: mode.init(connected, {}, now, connected.map((p) => seenBy(p.playerId))) };
  room.phase = "MODE_ACTIVE";
  rememberQuestion(room, null, now);
  applyPlacements(room);
  return result;
}

/** Notes a question for everyone online as soon as it is shown, so ones a match never reached stay fresh. */
function rememberQuestion(room: Room, before: string | null, now: number): void {
  if (!room.game) return;
  const question = getMode(room.game.modeId)?.currentQuestion?.(room.game.state);
  if (question === undefined || question === before) return;
  markSeen(Array.from(room.players.values()).filter((p) => p.connected).map((p) => p.playerId), question, now);
}

/** Puts players where an arena mode wants them. */
function applyPlacements(room: Room): void {
  if (!room.game) return;
  for (const spot of getMode(room.game.modeId)?.arena?.placements(room.game.state) ?? []) {
    const player = room.players.get(spot.playerId);
    if (!player) continue;
    player.x = spot.x;
    player.y = spot.y;
    room.positionsDirty = true;
  }
}

export function backToLobby(code: RoomCode | null, playerId: string | null): RoomResult {
  const result = leaderRoom(code, playerId);
  if (!result.ok) return result;
  const { room } = result.data;
  if (room.phase === "LOBBY") return fail("BAD_PHASE");
  // Coming back from the arena, people could otherwise end up inside the furniture.
  if (room.game && getMode(room.game.modeId)?.arena) {
    for (const player of room.players.values()) Object.assign(player, lobbySpawn());
    room.positionsDirty = true;
  }
  room.phase = "LOBBY";
  room.game = null;
  room.selectedModeId = null;
  for (const player of room.players.values()) player.ready = false;
  return result;
}

/** Forwards a player action to the running mode. Returns true if the state changed. */
export function playerAction(code: RoomCode, playerId: string, action: unknown, now: number): boolean {
  const room = rooms.get(code);
  if (!room?.game || room.phase !== "MODE_ACTIVE") return false;
  const mode = getMode(room.game.modeId);
  if (!mode) return false;
  const next = mode.handleAction(room.game.state, playerId, action, now);
  if (next === room.game.state) return false;
  room.game.state = next;
  return true;
}

/** Advances every running game. Returns the rooms whose state (or phase) changed. */
export function tickGames(now: number): { code: RoomCode; phaseChanged: boolean }[] {
  const changed: { code: RoomCode; phaseChanged: boolean }[] = [];
  for (const room of rooms.values()) {
    if (!room.game || room.phase !== "MODE_ACTIVE") continue;
    const mode = getMode(room.game.modeId);
    if (!mode) continue;
    const connected = new Set(
      Array.from(room.players.values()).filter((p) => p.connected).map((p) => p.playerId),
    );
    if (connected.size === 0) continue; // pause while everyone is away
    const next = mode.tick(room.game.state, now, connected, room.players);
    if (next === room.game.state) continue;
    const before = mode.currentQuestion?.(room.game.state) ?? null;
    room.game.state = next;
    rememberQuestion(room, before, now);
    applyPlacements(room);
    const phaseChanged = mode.isComplete(next);
    if (phaseChanged) room.phase = "PODIUM";
    changed.push({ code: room.code, phaseChanged });
  }
  return changed;
}

/** One private view per connected player. */
export function gameViews(code: RoomCode, now: number): { socketId: string; view: GameView }[] {
  const room = rooms.get(code);
  if (!room?.game) return [];
  const mode = getMode(room.game.modeId);
  if (!mode) return [];
  const out: { socketId: string; view: GameView }[] = [];
  for (const p of room.players.values()) {
    if (p.socketId) out.push({ socketId: p.socketId, view: mode.getView(room.game.state, p.playerId, now) });
  }
  return out;
}
