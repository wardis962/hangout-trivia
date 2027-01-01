"use client";

import { useCallback, useEffect, useRef, type MutableRefObject } from "react";
import { getSocket } from "@/lib/socket";
import { isTyping } from "@/lib/typing";
import {
  MOVE_SPEED,
  READY_ZONE,
  SYNC_INTERVAL_MS,
  TOWER_ZONE,
  WARDROBE_ZONE,
  inRect,
  moveWithCollision,
} from "@/shared/lobby";
import { clampToArena } from "@/shared/arena";
import type { PlayerPosition, RoomState } from "@/shared/types";

export type Zone = "wardrobe" | "ready" | "tower" | null;

export interface Vec2 {
  x: number;
  y: number;
}

export interface LobbyController {
  /** Joystick reports its -1..1 vector here. Keyboard is handled inside the hook. */
  setJoystick: (x: number, y: number) => void;
  /** Current position of the local player (mutated every frame, never React state). */
  myPosRef: MutableRefObject<Vec2>;
  /** Latest known server positions of everyone else. */
  targetsRef: MutableRefObject<Map<string, Vec2>>;
  /** Puts a player somewhere at once. */
  place: (playerId: string, spot: Vec2) => void;
  /** Somebody pushed me: slides me there, whatever the joystick says. */
  shove: (to: Vec2) => void;
}

/** How long after the freeze the server's word on where I stand has surely arrived. */
const SETTLE_MS = 600;
const SHOVE_MS = 300;

const KEY_DIRS: Record<string, Vec2> = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

function zoneAt(x: number, y: number): Zone {
  if (inRect(x, y, WARDROBE_ZONE)) return "wardrobe";
  if (inRect(x, y, READY_ZONE)) return "ready";
  if (inRect(x, y, TOWER_ZONE)) return "tower";
  return null;
}

/**
 * Owns movement. Runs on requestAnimationFrame and mutates refs only; React state is touched
 * solely through onZoneChange, which fires when the player steps on or off a zone.
 */
export function useLobbyController(
  room: RoomState | null,
  playerId: string | null,
  active: boolean,
  onZoneChange: (zone: Zone) => void,
  /** Set while a mode is played on foot. `frozen` keeps everyone in place. */
  arena: { frozen: boolean } | null = null,
  /** Sitting at the low table. */
  seated = false,
): LobbyController {
  const inArena = arena !== null;
  const frozenRef = useRef(false);
  const placeRef = useRef(inArena);
  const joystickRef = useRef<Vec2>({ x: 0, y: 0 });
  const myPosRef = useRef<Vec2>({ x: 0, y: 2 });
  const targetsRef = useRef<Map<string, Vec2>>(new Map());
  /** Where the server last said I am. It lags behind while I move, but it is what counts. */
  const serverPosRef = useRef<Vec2 | null>(null);
  const setJoystick = useCallback((x: number, y: number) => {
    joystickRef.current = { x, y };
  }, []);
  const shoveRef = useRef<(Vec2 & { until: number }) | null>(null);
  const shove = useCallback((to: Vec2) => {
    shoveRef.current = { x: to.x, y: to.y, until: performance.now() + SHOVE_MS };
  }, []);
  const seededRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());
  const zoneCallbackRef = useRef(onZoneChange);

  useEffect(() => {
    zoneCallbackRef.current = onZoneChange;
  }, [onZoneChange]);

  const frozen = arena?.frozen ?? seated;
  useEffect(() => {
    frozenRef.current = frozen;
  }, [frozen]);

  const place = useCallback(
    (id: string, spot: Vec2) => {
      if (id === playerId) myPosRef.current = { x: spot.x, y: spot.y };
      else targetsRef.current.set(id, { x: spot.x, y: spot.y });
    },
    [playerId],
  );

  // Seed positions from room snapshots; later updates arrive through lobby:positions.
  useEffect(() => {
    if (!room || !playerId) return;
    // Moving between the lounge and the arena puts everyone somewhere new.
    if (placeRef.current !== inArena) {
      placeRef.current = inArena;
      seededRef.current = false;
      targetsRef.current.clear();
    }
    for (const p of room.players) {
      if (p.playerId === playerId) {
        if (!seededRef.current) {
          myPosRef.current = { x: p.x, y: p.y };
          seededRef.current = true;
        }
      } else if (!targetsRef.current.has(p.playerId)) {
        targetsRef.current.set(p.playerId, { x: p.x, y: p.y });
      }
    }
    const present = new Set(room.players.map((p) => p.playerId));
    for (const id of targetsRef.current.keys()) {
      if (!present.has(id)) targetsRef.current.delete(id);
    }
  }, [room, playerId, inArena]);

  useEffect(() => {
    if (!active || !playerId) return;
    const socket = getSocket();

    const onPositions = (positions: PlayerPosition[]): void => {
      for (const p of positions) {
        if (p.playerId === playerId) serverPosRef.current = { x: p.x, y: p.y };
        else targetsRef.current.set(p.playerId, { x: p.x, y: p.y });
      }
    };
    socket.on("lobby:positions", onPositions);

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.code in KEY_DIRS && !isTyping(e)) {
        keysRef.current.add(e.code);
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      keysRef.current.delete(e.code);
    };
    const onBlur = (): void => keysRef.current.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    let raf = 0;
    let last = performance.now();
    let lastSent = 0;
    let sentPos: Vec2 = { ...myPosRef.current };
    let zone: Zone = null;
    let frozenFor = 0;

    const frame = (now: number): void => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;

      let ix = joystickRef.current.x;
      let iy = joystickRef.current.y;
      if (ix === 0 && iy === 0) {
        for (const code of keysRef.current) {
          ix += KEY_DIRS[code].x;
          iy += KEY_DIRS[code].y;
        }
      }
      const len = Math.hypot(ix, iy);
      if (len > 1) {
        ix /= len;
        iy /= len;
      }

      const push = shoveRef.current;
      if (push) {
        const k = now >= push.until ? 1 : 1 - Math.exp(-14 * dt);
        myPosRef.current.x += (push.x - myPosRef.current.x) * k;
        myPosRef.current.y += (push.y - myPosRef.current.y) * k;
        if (k === 1) {
          shoveRef.current = null;
          // Said again: a step from before the push may have reached the server after it.
          sentPos = { x: NaN, y: NaN };
        }
      } else if (len > 0 && !frozenRef.current) {
        const x = myPosRef.current.x + ix * MOVE_SPEED * dt;
        const y = myPosRef.current.y + iy * MOVE_SPEED * dt;
        const next = inArena ? clampToArena(x, y) : moveWithCollision(myPosRef.current, { x, y });
        myPosRef.current.x = next.x;
        myPosRef.current.y = next.y;
      }

      // On a slow connection my last steps may not have counted. Slide to where I am judged before
      // the floor drops, so nobody falls through a tile that is still there.
      frozenFor = frozenRef.current ? frozenFor + dt * 1000 : 0;
      const judged = serverPosRef.current;
      if (inArena && judged && frozenFor > SETTLE_MS) {
        const k = 1 - Math.exp(-10 * dt);
        myPosRef.current.x += (judged.x - myPosRef.current.x) * k;
        myPosRef.current.y += (judged.y - myPosRef.current.y) * k;
      }

      if (!frozenRef.current && !shoveRef.current && now - lastSent >= SYNC_INTERVAL_MS) {
        const { x, y } = myPosRef.current;
        // Said again while the server is behind: its speed limit may have cut the last step short.
        const behind = inArena && judged !== null && Math.hypot(judged.x - x, judged.y - y) > 0.05;
        if (behind || x !== sentPos.x || y !== sentPos.y) {
          socket.emit("player:move", { x, y });
          sentPos = { x, y };
          lastSent = now;
        }
      }

      const nowZone = inArena ? null : zoneAt(myPosRef.current.x, myPosRef.current.y);
      if (nowZone !== zone) {
        zone = nowZone;
        zoneCallbackRef.current(nowZone);
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const keys = keysRef.current;
    return () => {
      cancelAnimationFrame(raf);
      socket.off("lobby:positions", onPositions);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      keys.clear();
      shoveRef.current = null;
    };
  }, [active, playerId, inArena]);

  return { setJoystick, myPosRef, targetsRef, place, shove };
}
