import { randomInt, randomUUID } from "node:crypto";
import {
  MAX_PLAYERS_PER_ROOM,
  ROOM_CODE_LENGTH,
  type Ack,
  type GameView,
  type Payout,
  type PlayerPosition,
  type PlayerPublic,
  type RoomCode,
  type RoomError,
  type RoomPhase,
  type RoomState,
} from "../shared/types";
import { COSMETIC_KINDS, DEFAULT_EQUIPPED, isValidEquipped, type Equipped } from "../shared/cosmetics";
import type { Account, Owed } from "./accounts";
import { isPlayerId, normalizeNickname } from "./names";
import { clampToArena } from "../shared/arena";
import { BALL_START, KICK_COOLDOWN_MS, KICK_GRACE, KICK_REACH, kicked, roll, type Ball, type Kick } from "../shared/ball";
import { SLAP_COOLDOWN_MS, SLAP_GRACE, SLAP_REACH, SLAP_SHIELD_MS, type Slap } from "../shared/slap";
import { MAX_SERVER_SPEED, SPAWN_POINT, TOWER_ZONE, WARDROBE_ZONE, clampToRoom, inRect, moveWithCollision } from "../shared/lobby";
import { slapPush } from "./slap";
import { letGo, sitDown, standUp, startTower, tickTower, towerView, type Tower } from "./tower";
import type { TowerView } from "../shared/tower";
import type { CoinBreakdown, PodiumView, TeamId, Teams } from "../shared/teamMatch";
import { getMode, listModeInfo } from "./modes/registry";
import { langOf, type Lang } from "../shared/lang";
import type { GameModeHandler, ModeOptions } from "./modes/types";
import {
  MATCH_WIN_COINS,
  MVP_COINS,
  gameCoins,
  judgeGame,
  matchPodium,
  noCoins,
  performanceOf,
  pickMvp,
  soloPodium,
  soloWinners,
  totalCoins,
} from "./payout";
import { markSeen, seenBy } from "./questionHistory";
import { INTERMISSION_MS, matchVerdict, newMatch, pickNextMode, refreshedTeams, shuffledTeams, withTeam, type Match } from "./teamMatch";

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
  /** When this player may slap again, and until when nobody can slap them. */
  slapFrom: number;
  shieldUntil: number;
  /** When this player may kick the ball again. */
  kickFrom: number;
  /** The game is not on their screen. */
  away: boolean;
  /** Since when they have been away from a question they had not answered. Null: nothing to suspect. */
  peekingSince: number | null;
  /** Caught at this question. */
  caught: boolean;
  /** This is really their account. Nobody else can take the seat, and only these seats are paid. */
  verified: boolean;
}

interface Room {
  code: RoomCode;
  lang: Lang;
  phase: RoomPhase;
  leaderId: string;
  players: Map<string, Player>; // insertion order = join order
  selectedModeId: string | null;
  /** State of the running (or just finished) game; opaque to the room. */
  game: { modeId: string; state: unknown } | null;
  match: Match | null;
  /** The teams of the last match, so friends can go again without picking. */
  lastTeams: Teams | null;
  podium: PodiumView | null;
  payouts: Payout[];
  /** Pending cleanup when everyone is offline; cancelled on rejoin. */
  emptyTimer: ReturnType<typeof setTimeout> | null;
  /** Someone moved since the last position broadcast. */
  positionsDirty: boolean;
  /** The football as it was at `at`. Where it is now follows from that. */
  ball: Ball & { at: number };
  /** The side game in the corner. Null when nobody sits there. */
  tower: Tower | null;
  towerRecord: number;
  /** It changed since everybody last heard of it. */
  towerDirty: boolean;
}

// Keep an all-offline room alive briefly so refreshes and app-switching don't destroy it.
const EMPTY_ROOM_GRACE_MS = 5 * 60 * 1000;
/** Away this long during a question looks like cheating. Less is a slip of the thumb. */
const PEEK_MS = Number(process.env.PEEK_MS ?? 2_000);
/** Enough for every game of a match, for someone whose phone was locked all along. */
const MAX_PAYOUTS = 12;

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

/** Near the same point with a small spread, so avatars do not stack. */
function lobbySpawn(): { x: number; y: number } {
  const spread = () => (Math.random() - 0.5) * 2;
  return clampToRoom(SPAWN_POINT.x + spread(), SPAWN_POINT.y + spread() * 0.5);
}

function newPlayer(playerId: string, nickname: string, socketId: string, account: Account | undefined): Player {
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
    equipped: { ...(account?.equipped ?? DEFAULT_EQUIPPED) },
    slapFrom: 0,
    shieldUntil: 0,
    kickFrom: 0,
    away: false,
    peekingSince: null,
    caught: false,
    verified: account !== undefined,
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
    attention: p.caught ? "cheating" : p.away ? "away" : "here",
    x: p.x,
    y: p.y,
    equipped: p.equipped,
  }));
  return {
    code: room.code,
    lang: room.lang,
    phase: room.phase,
    leaderId: room.leaderId,
    players,
    availableModes: listModeInfo(),
    selectedModeId: room.selectedModeId,
    match: room.match && {
      teams: room.match.teams,
      wins: room.match.wins,
      games: room.match.games,
      modeId: room.match.modeId,
      msLeft: room.phase === "INTERMISSION" ? Math.max(0, room.match.startsAt - Date.now()) : 0,
    },
    podium: room.podium,
    payouts: room.payouts,
  };
}

export function getRoom(code: RoomCode | null): Room | undefined {
  return code ? rooms.get(code) : undefined;
}

/** With an account, that decides who they are, whatever id was sent. */
export function createRoom(
  sentId: unknown,
  nicknameRaw: unknown,
  socketId: string,
  lang?: unknown,
  account?: Account,
): Ack<{ room: Room }> {
  const playerId = account?.playerId ?? sentId;
  const nickname = normalizeNickname(nicknameRaw);
  if (!nickname) return fail("NICKNAME_INVALID");
  if (!isPlayerId(playerId)) return fail("INVALID_REQUEST");
  const room: Room = {
    code: generateCode(),
    lang: langOf(lang),
    phase: "LOBBY",
    leaderId: playerId,
    players: new Map(),
    selectedModeId: null,
    game: null,
    match: null,
    lastTeams: null,
    podium: null,
    payouts: [],
    emptyTimer: null,
    positionsDirty: false,
    ball: { ...BALL_START, at: Date.now() },
    tower: null,
    towerRecord: 0,
    towerDirty: false,
  };
  room.players.set(playerId, newPlayer(playerId, nickname, socketId, account));
  rooms.set(room.code, room);
  return { ok: true, data: { room } };
}

export function joinRoom(
  codeRaw: unknown,
  sentId: unknown,
  nicknameRaw: unknown,
  socketId: string,
  account?: Account,
): Ack<{ room: Room }> {
  const playerId = account?.playerId ?? sentId;
  const code = normalizeCode(codeRaw);
  if (!code || !isPlayerId(playerId)) return fail("INVALID_REQUEST");
  const room = rooms.get(code);
  if (!room) return fail("ROOM_NOT_FOUND");

  const existing = room.players.get(playerId);
  if (existing) {
    // Everybody in the room can see the ids, so an id alone does not open somebody else's seat.
    if (existing.verified && !account) return fail("INVALID_REQUEST");
    if (account) {
      existing.verified = true;
      existing.nickname = account.nickname;
      existing.equipped = { ...account.equipped };
    }
    // Rejoin (refresh / reconnect): re-attach and keep ready state.
    existing.connected = true;
    existing.socketId = socketId;
    // The phone says so again if it still is.
    existing.away = false;
    existing.peekingSince = null;
    cancelEmptyTimer(room);
    return { ok: true, data: { room } };
  }

  const nickname = normalizeNickname(nicknameRaw);
  if (!nickname) return fail("NICKNAME_INVALID");
  // Friends who come late watch the game that is on and play the next one. Only the teams of a match are fixed.
  if (room.match && room.phase !== "PODIUM") return fail("BAD_PHASE");
  if (room.players.size >= MAX_PLAYERS_PER_ROOM) return fail("ROOM_FULL");
  room.players.set(playerId, newPlayer(playerId, nickname, socketId, account));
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
  leaveTower(room, playerId);
  return settleRoom(room);
}

/** The game went off somebody's screen, or came back. Returns the room if that changed anything. */
export function setAway(code: RoomCode, playerId: string, socketId: string, away: unknown, now: number): Room | null {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  // An old tab of the same player does not count.
  if (!room || !player || player.socketId !== socketId || typeof away !== "boolean" || player.away === away) return null;
  player.away = away;
  const mode = room.phase === "MODE_ACTIVE" && room.game ? getMode(room.game.modeId) : undefined;
  // Alone there is nobody to cheat.
  const suspicious = away && room.players.size > 1 && (mode?.isThinking(room.game?.state, playerId) ?? false);
  player.peekingSince = suspicious ? now : null;
  return room;
}

/** Catches whoever has been gone too long. Returns true if that is somebody new. */
function catchPeekers(room: Room, now: number): boolean {
  let found = false;
  for (const player of room.players.values()) {
    if (player.peekingSince === null || now - player.peekingSince < PEEK_MS) continue;
    player.peekingSince = null;
    if (!player.caught) found = true;
    player.caught = true;
  }
  return found;
}

/** A new question, a new chance. Returns true if somebody had been caught. */
function forgive(room: Room): boolean {
  let found = false;
  for (const player of room.players.values()) {
    if (player.caught) found = true;
    player.caught = false;
    player.peekingSince = null;
  }
  return found;
}

/** Removes a player who left on purpose. Returns the room if it still exists. */
export function leaveRoom(code: RoomCode, playerId: string): Room | null {
  const room = rooms.get(code);
  if (!room) return null;
  leaveTower(room, playerId);
  room.players.delete(playerId);
  if (room.match) room.match.teams = withTeam(room.match.teams, playerId, null);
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
  // The real game comes first.
  setTower(room, null);
  room.phase = "MODE_SELECT";
  return { ok: true, data: { room } };
}

/** Not in the middle of a game: the question on screen would stay in the old language. */
export function setLang(code: RoomCode | null, playerId: string | null, lang: unknown): RoomResult {
  const result = leaderRoom(code, playerId);
  if (!result.ok) return result;
  if (result.data.room.phase === "MODE_ACTIVE") return fail("BAD_PHASE");
  result.data.room.lang = langOf(lang);
  return result;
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
  if (arena ? !arena.canMove(room.game?.state, now) : room.phase !== "LOBBY" || isSeated(room, playerId)) return;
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

let slapCount = 0;

/** Null when that is not possible right now. */
export function slapPlayer(code: RoomCode, playerId: string, targetId: unknown, now: number): Slap | null {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  const target = typeof targetId === "string" ? room?.players.get(targetId) : undefined;
  if (!room || !player || !target || target === player || !target.connected || room.phase !== "LOBBY") return null;
  // Nobody is pulled out of their game.
  if (isSeated(room, playerId) || isSeated(room, target.playerId)) return null;
  if (now < player.slapFrom || now < target.shieldUntil) return null;
  player.slapFrom = now + SLAP_COOLDOWN_MS;

  const { angle, ...landing } = slapPush(player, target);
  const slap: Slap = { id: ++slapCount, playerId, targetId: target.playerId, angle, to: null };
  if (Math.hypot(target.x - player.x, target.y - player.y) > SLAP_REACH + SLAP_GRACE) return slap;
  target.shieldUntil = now + SLAP_SHIELD_MS;
  // Someone at the wardrobe stays there, or every slap would close their shop.
  if (inRect(target.x, target.y, WARDROBE_ZONE)) return { ...slap, to: { x: target.x, y: target.y } };
  target.x = landing.x;
  target.y = landing.y;
  target.lastMoveAt = now;
  room.positionsDirty = true;
  return { ...slap, to: landing };
}

const isSeated = (room: Room, playerId: string): boolean => room.tower?.seats.some((s) => s.playerId === playerId) ?? false;

/** Returns true if that changed anything. */
function setTower(room: Room, next: Tower | null): boolean {
  if (next === room.tower) return false;
  room.tower = next;
  if (next) room.towerRecord = Math.max(room.towerRecord, next.record);
  room.towerDirty = true;
  return true;
}

function leaveTower(room: Room, playerId: string): void {
  if (room.tower) setTower(room, standUp(room.tower, playerId, Date.now()));
}

export type TowerMove = { kind: "join" | "leave" | "start" } | { kind: "drop"; turn: unknown; t: unknown };

/** False when that is not possible right now. */
export function playTower(code: RoomCode, playerId: string, move: TowerMove, now: number): boolean {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  if (!room || !player || room.phase !== "LOBBY") return false;
  if (move.kind === "join") {
    // A little further than the rug: the last steps may still be on their way.
    const near = { ...TOWER_ZONE, halfW: TOWER_ZONE.halfW + 1, halfH: TOWER_ZONE.halfH + 1 };
    const next = inRect(player.x, player.y, near) ? sitDown(room.tower, playerId, room.towerRecord, now) : null;
    return next !== null && setTower(room, next);
  }
  if (!room.tower) return false;
  if (move.kind === "leave") return setTower(room, standUp(room.tower, playerId, now));
  const next = move.kind === "drop" ? letGo(room.tower, playerId, move.turn, move.t, now) : startTower(room.tower, playerId, now);
  return next !== null && setTower(room, next);
}

export function towerOf(code: RoomCode | null, now: number): TowerView | null {
  const tower = getRoom(code)?.tower;
  return tower ? towerView(tower, now) : null;
}

/** Moves every tower on. Returns the rooms that have to hear about theirs. */
export function tickTowers(now: number): RoomCode[] {
  const out: RoomCode[] = [];
  for (const room of rooms.values()) {
    if (room.tower) setTower(room, tickTower(room.tower, now));
    if (!room.towerDirty) continue;
    room.towerDirty = false;
    out.push(room.code);
  }
  return out;
}

export function whereIsBall(code: RoomCode | null, now: number): Ball | null {
  const room = getRoom(code);
  return room ? roll(room.ball, (now - room.ball.at) / 1000).ball : null;
}

/** Null when that is not possible right now. */
export function kickBall(code: RoomCode, playerId: string, angle: unknown, soft: unknown, now: number): Kick | null {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  const ball = whereIsBall(code, now);
  if (!room || !player || !ball || room.phase !== "LOBBY" || isSeated(room, playerId) || typeof angle !== "number" || !Number.isFinite(angle)) return null;
  if (now < player.kickFrom || Math.hypot(ball.x - player.x, ball.y - player.y) > KICK_REACH + KICK_GRACE) return null;
  player.kickFrom = now + KICK_COOLDOWN_MS;
  const next = kicked(ball, angle, soft === true);
  room.ball = { ...next, at: now };
  return { ...next, playerId };
}

/** Only what is theirs. */
export function equipPlayer(code: RoomCode, playerId: string, equipped: unknown, owned: ReadonlySet<string>): Room | null {
  const room = rooms.get(code);
  const player = room?.players.get(playerId);
  if (!room || !player || !isValidEquipped(equipped) || !COSMETIC_KINDS.every((kind) => owned.has(equipped[kind]))) return null;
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
  beginGame(room, mode, {}, now);
  return result;
}

function beginGame(room: Room, mode: GameModeHandler, options: ModeOptions, now: number): void {
  // In a match nobody is left out: whoever is offline for a moment still belongs to a team.
  const players = toRoomState(room).players.filter((p) => p.connected || options.teams);
  room.game = { modeId: mode.info.id, state: mode.init(players, { ...options, lang: room.lang }, now, players.map((p) => seenBy(p.playerId))) };
  room.selectedModeId = mode.info.id;
  room.phase = "MODE_ACTIVE";
  rememberQuestion(room, null, now);
  applyPlacements(room);
}

export function openTeams(code: RoomCode | null, playerId: string | null): RoomResult {
  const result = leaderRoom(code, playerId);
  if (!result.ok) return result;
  const { room } = result.data;
  if (room.phase !== "MODE_SELECT") return fail("BAD_PHASE");
  room.match = newMatch(refreshedTeams(room.lastTeams, [...room.players.keys()]));
  room.phase = "TEAMS";
  return result;
}

/** Changes the teams while they are being picked. */
function pickTeams(code: RoomCode | null, playerId: string | null, change: (teams: Teams, room: Room) => Teams | null): RoomResult {
  const result = leaderRoom(code, playerId);
  if (!result.ok) return result;
  const { room } = result.data;
  if (room.phase !== "TEAMS" || !room.match) return fail("BAD_PHASE");
  const teams = change(room.match.teams, room);
  if (!teams) return fail("INVALID_REQUEST");
  room.match.teams = teams;
  return result;
}

export function setTeam(code: RoomCode | null, playerId: string | null, target: unknown, team: unknown): RoomResult {
  return pickTeams(code, playerId, (teams, room) =>
    typeof target === "string" && room.players.has(target) && (team === "A" || team === "B") ? withTeam(teams, target, team) : null,
  );
}

export function shuffleTeams(code: RoomCode | null, playerId: string | null): RoomResult {
  return pickTeams(code, playerId, (_teams, room) => shuffledTeams([...room.players.keys()]));
}

export function startMatch(code: RoomCode | null, playerId: string | null, now: number): RoomResult {
  const result = leaderRoom(code, playerId);
  if (!result.ok) return result;
  const { room } = result.data;
  if (room.phase !== "TEAMS" || !room.match) return fail("BAD_PHASE");
  if (room.match.teams.A.length === 0 || room.match.teams.B.length === 0) return fail("TEAM_EMPTY");
  room.lastTeams = room.match.teams;
  intermission(room, room.match, now);
  return result;
}

function intermission(room: Room, match: Match, now: number): void {
  match.modeId = pickNextMode(listModeInfo().map((m) => m.id), match.games);
  match.startsAt = now + INTERMISSION_MS;
  room.phase = "INTERMISSION";
}

export function nextGame(code: RoomCode | null, playerId: string | null, now: number): RoomResult {
  const result = leaderRoom(code, playerId);
  if (!result.ok) return result;
  const { room } = result.data;
  if (room.phase !== "INTERMISSION" || !room.match) return fail("BAD_PHASE");
  playNext(room, room.match, now);
  return result;
}

/** Starts the game that was announced, unless a whole team has left in the meantime. */
function playNext(room: Room, match: Match, now: number): void {
  const verdict = matchVerdict(match);
  const mode = match.modeId ? getMode(match.modeId) : undefined;
  if (verdict || !mode) finishMatch(room, match, verdict?.winner ?? null);
  else beginGame(room, mode, { teams: structuredClone(match.teams), short: true }, now);
}

/** Won, but not on anybody's account yet. */
let owed: Owed[] = [];

/** What the games owe since the last time. */
export function collectOwed(): Owed[] {
  const all = owed;
  owed = [];
  return all;
}

function pay(room: Room, coins: ReadonlyMap<string, CoinBreakdown>, winners: string[] = [], mvp: string | null = null): void {
  const payout: Payout = {
    id: randomUUID(),
    coins: Object.fromEntries(Array.from(coins, ([id, c]) => [id, totalCoins(c)])),
    winners,
    mvp,
  };
  room.payouts = [...room.payouts, payout].slice(-MAX_PAYOUTS);
  for (const [playerId, amount] of Object.entries(payout.coins)) {
    if (!room.players.get(playerId)?.verified) continue;
    owed.push({ payoutId: payout.id, playerId, coins: amount, win: winners.includes(playerId), mvp: mvp === playerId });
  }
}

/** The game is over: hand out the coins, then the podium or the next game. Happens once per game. */
function finishGame(room: Room, now: number): void {
  const mode = room.game ? getMode(room.game.modeId) : undefined;
  if (!room.game || !mode) return;
  leaveArena(room);
  forgive(room);
  const results = mode.getResults(room.game.state).filter((r) => room.players.has(r.playerId));
  const full = mode.fullScore(room.game.state);
  const { match } = room;
  if (!match) {
    const winners = soloWinners(results);
    const coins = gameCoins(results, full, winners);
    pay(room, coins, winners);
    room.podium = {
      id: randomUUID(),
      modeId: mode.info.id,
      players: soloPodium([...room.players.values()], results, mode.title, coins),
      winner: null,
      wins: null,
    };
    room.phase = "PODIUM";
    return;
  }
  const game = judgeGame(mode.info.id, mode.title, results, match.teams);
  match.games = [...match.games, game];
  if (game.winner) match.wins = { ...match.wins, [game.winner]: match.wins[game.winner] + 1 };
  const coins = gameCoins(results, full, game.winner ? match.teams[game.winner] : []);
  pay(room, coins);
  addCoins(match, coins);
  for (const r of results) match.performance.set(r.playerId, (match.performance.get(r.playerId) ?? 0) + performanceOf(r.score, full));
  const verdict = matchVerdict(match);
  if (verdict) finishMatch(room, match, verdict.winner);
  else intermission(room, match, now);
}

function addCoins(match: Match, coins: ReadonlyMap<string, CoinBreakdown>): void {
  for (const [id, c] of coins) {
    const sum = match.coins.get(id) ?? noCoins();
    match.coins.set(id, {
      finished: sum.finished + c.finished,
      performance: sum.performance + c.performance,
      wins: sum.wins + c.wins,
      bonus: sum.bonus + c.bonus,
    });
  }
}

function finishMatch(room: Room, match: Match, winner: TeamId | null): void {
  const mvp = pickMvp(winner, match.teams, match.performance);
  // Winning because the others walked out before a single game is not worth a bonus.
  if (winner && match.games.length > 0) {
    const bonus = new Map(
      match.teams[winner].map((id) => [id, { ...noCoins(), bonus: MATCH_WIN_COINS + (id === mvp ? MVP_COINS : 0) }]),
    );
    pay(room, bonus, [...match.teams[winner]], mvp);
    addCoins(match, bonus);
  }
  match.modeId = null;
  room.podium = {
    id: randomUUID(),
    modeId: null,
    players: matchPodium([...room.players.values()], match.teams, winner, mvp, match.games, match.performance, match.coins),
    winner,
    wins: match.wins,
  };
  room.phase = "PODIUM";
}

/** Notes a question for everyone online as soon as it is shown, so ones a match never reached stay fresh. True if somebody was forgiven. */
function rememberQuestion(room: Room, before: string | null, now: number): boolean {
  if (!room.game) return false;
  const question = getMode(room.game.modeId)?.currentQuestion?.(room.game.state);
  if (question === undefined || question === before) return false;
  markSeen(Array.from(room.players.values()).filter((p) => p.connected).map((p) => p.playerId), question, now);
  return forgive(room);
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

/** Coming back from the arena, people could otherwise end up inside the furniture. */
function leaveArena(room: Room): void {
  if (!room.game || !getMode(room.game.modeId)?.arena) return;
  for (const player of room.players.values()) Object.assign(player, lobbySpawn());
  room.positionsDirty = true;
}

export function backToLobby(code: RoomCode | null, playerId: string | null): RoomResult {
  const result = leaderRoom(code, playerId);
  if (!result.ok) return result;
  const { room } = result.data;
  if (room.phase === "LOBBY") return fail("BAD_PHASE");
  if (room.phase === "MODE_ACTIVE") leaveArena(room);
  forgive(room);
  room.phase = "LOBBY";
  room.game = null;
  room.match = null;
  room.podium = null;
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

/** Advances every running game. Returns the rooms where something changed: in the game, or also in the room itself. */
export function tickGames(now: number): { code: RoomCode; roomChanged: boolean }[] {
  const changed: { code: RoomCode; roomChanged: boolean }[] = [];
  for (const room of rooms.values()) {
    if (room.phase === "INTERMISSION" && room.match) {
      const anyoneHere = Array.from(room.players.values()).some((p) => p.connected);
      if (!anyoneHere || now < room.match.startsAt) continue;
      playNext(room, room.match, now);
      changed.push({ code: room.code, roomChanged: true });
      continue;
    }
    if (!room.game || room.phase !== "MODE_ACTIVE") continue;
    const mode = getMode(room.game.modeId);
    if (!mode) continue;
    const connected = new Set(
      Array.from(room.players.values()).filter((p) => p.connected).map((p) => p.playerId),
    );
    if (connected.size === 0) continue; // pause while everyone is away
    const caught = catchPeekers(room, now);
    const next = mode.tick(room.game.state, now, connected, room.players);
    if (next === room.game.state) {
      if (caught) changed.push({ code: room.code, roomChanged: true });
      continue;
    }
    const before = mode.currentQuestion?.(room.game.state) ?? null;
    room.game.state = next;
    const forgiven = rememberQuestion(room, before, now);
    applyPlacements(room);
    const over = mode.isComplete(next);
    if (over) finishGame(room, now);
    changed.push({ code: room.code, roomChanged: over || caught || forgiven });
  }
  return changed;
}

/** One private view per connected player. */
export function gameViews(code: RoomCode, now: number): { socketId: string; view: GameView }[] {
  const room = rooms.get(code);
  // Between two games there is nothing to show: old results must not flash up in the next one.
  if (!room?.game || (room.phase !== "MODE_ACTIVE" && room.phase !== "PODIUM")) return [];
  const mode = getMode(room.game.modeId);
  if (!mode) return [];
  const out: { socketId: string; view: GameView }[] = [];
  for (const p of room.players.values()) {
    if (p.socketId) out.push({ socketId: p.socketId, view: mode.getView(room.game.state, p.playerId, now) });
  }
  return out;
}
