// All boards that are being played, and which screen each one is on.
import { randomUUID } from "node:crypto";
import { findItem } from "../../shared/cosmetics";
import type { BoardSetup, BoardTeam, BoardView } from "../../shared/board";
import { langOf } from "../../shared/lang";
import { NICKNAME_MAX_LENGTH, type Ack } from "../../shared/types";
import { markSeen, seenBy } from "../questionHistory";
import { act, currentQuestion, newBoard, setPaused, tick, viewOf, type Board } from "./game";

interface Entry {
  board: Board;
  /** Null while the screen is gone, for example during a refresh. */
  socketId: string | null;
  touchedAt: number;
}

const MAX_BOARDS = 300;
/** Long enough for dinner in the middle of a game. */
const FORGET_AFTER_MS = 3 * 60 * 60_000;

const boards = new Map<string, Entry>();
const bySocket = new Map<string, string>();

function parseTeam(raw: unknown): BoardTeam | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { name, character } = raw as Record<string, unknown>;
  if (typeof name !== "string" || typeof character !== "string" || !findItem("character", character)) return null;
  const clean = name.replace(/\s+/g, " ").trim();
  return clean && clean.length <= NICKNAME_MAX_LENGTH ? { name: clean, character } : null;
}

function parseSetup(raw: unknown): BoardSetup | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { playerId, teams, length, lang } = raw as Record<string, unknown>;
  if (typeof playerId !== "string" || playerId.length < 8 || playerId.length > 64) return null;
  if (typeof teams !== "object" || teams === null) return null;
  const A = parseTeam((teams as Record<string, unknown>).A);
  const B = parseTeam((teams as Record<string, unknown>).B);
  return A && B && (length === "short" || length === "full") ? { playerId, teams: { A, B }, length, lang: langOf(lang) } : null;
}

function forget(id: string): void {
  const entry = boards.get(id);
  if (entry?.socketId) bySocket.delete(entry.socketId);
  boards.delete(id);
}

/** Puts a board on this screen, and takes it off any other. */
function show(id: string, entry: Entry, socketId: string): void {
  if (entry.socketId) bySocket.delete(entry.socketId);
  const other = bySocket.get(socketId);
  if (other && other !== id) forget(other);
  entry.socketId = socketId;
  bySocket.set(socketId, id);
}

/** Saves what changed, and remembers a question as soon as it is on screen. */
function save(entry: Entry, next: Board, now: number): void {
  const question = currentQuestion(next);
  if (question !== null && question !== currentQuestion(entry.board)) markSeen([next.setup.playerId], question, now);
  entry.board = next;
}

/** `accountId`: whose question history it is, when the server knows that better than the screen. */
export function startBoard(raw: unknown, socketId: string, now: number, accountId: string | null = null): Ack<BoardView> {
  const sent = parseSetup(raw);
  if (!sent) return { ok: false, error: "INVALID_REQUEST" };
  const setup = { ...sent, playerId: accountId ?? sent.playerId };
  for (const [id, entry] of boards) if (now - entry.touchedAt > FORGET_AFTER_MS) forget(id);
  if (boards.size >= MAX_BOARDS) {
    const idle = [...boards].filter(([, e]) => e.socketId === null).sort(([, a], [, b]) => a.touchedAt - b.touchedAt)[0];
    if (!idle) return { ok: false, error: "ROOM_FULL" };
    forget(idle[0]);
  }
  const board = newBoard(randomUUID(), setup);
  const entry: Entry = { board, socketId: null, touchedAt: now };
  boards.set(board.id, entry);
  show(board.id, entry, socketId);
  return { ok: true, data: viewOf(board, now) };
}

export function openBoard(raw: unknown, socketId: string, now: number): Ack<BoardView> {
  const id = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>).boardId : null;
  const entry = typeof id === "string" ? boards.get(id) : undefined;
  if (!entry || typeof id !== "string") return { ok: false, error: "ROOM_NOT_FOUND" };
  show(id, entry, socketId);
  entry.touchedAt = now;
  return { ok: true, data: viewOf(entry.board, now) };
}

/** The new view, or null when this did nothing. */
export function actOnBoard(raw: unknown, socketId: string, now: number): BoardView | null {
  const entry = boards.get(bySocket.get(socketId) ?? "");
  if (!entry || typeof raw !== "object" || raw === null) return null;
  const next = act(entry.board, raw as Record<string, unknown>, seenBy(entry.board.setup.playerId), now);
  if (next === entry.board) return null;
  save(entry, next, now);
  entry.touchedAt = now;
  return viewOf(next, now);
}

/** The screen went away: the clock waits for it. */
export function detachBoard(socketId: string, now: number): void {
  const id = bySocket.get(socketId);
  bySocket.delete(socketId);
  const entry = id === undefined ? undefined : boards.get(id);
  if (!entry || entry.socketId !== socketId) return;
  entry.socketId = null;
  entry.board = setPaused(entry.board, true, now);
}

export function tickBoards(now: number): { socketId: string; view: BoardView }[] {
  const changed: { socketId: string; view: BoardView }[] = [];
  for (const entry of boards.values()) {
    if (!entry.socketId) continue;
    const next = tick(entry.board, now);
    if (next === entry.board) continue;
    save(entry, next, now);
    changed.push({ socketId: entry.socketId, view: viewOf(next, now) });
  }
  return changed;
}
