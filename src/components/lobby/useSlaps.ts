"use client";

import { useCallback, useEffect, useState } from "react";
import type { Slap } from "@/shared/slap";
import { getSocket } from "@/lib/socket";
import { play, vibrate } from "@/lib/sound";
import type { Vec2 } from "./useLobbyController";

/** What one character is doing because of a slap. */
export interface SlapAct {
  id: number;
  role: "slap" | "miss" | "slapped";
  /** The way to face. */
  angle: number;
}

const ACT_MS = 1_500;

/** The slaps of the last moment, per character. `shove` moves my own: only this phone may do that. */
export function useSlaps(playerId: string | null, active: boolean, shove: (to: Vec2) => void) {
  const [acts, setActs] = useState<ReadonlyMap<string, SlapAct>>(new Map());

  useEffect(() => {
    if (!active) return;
    const socket = getSocket();
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const onSlap = ({ id, playerId: by, targetId, angle, to }: Slap): void => {
      setActs((now) => {
        const next = new Map(now).set(by, { id, role: to ? "slap" : "miss", angle });
        // Whoever is hit looks at the one who did it.
        return to ? next.set(targetId, { id, role: "slapped", angle: angle + Math.PI }) : next;
      });
      const timer = setTimeout(() => {
        timers.delete(timer);
        // Only what is still from this slap: a newer one may have come over it.
        setActs((now) => new Map([...now].filter(([, act]) => act.id !== id)));
      }, ACT_MS);
      timers.add(timer);

      play(to ? "slap" : "whoosh");
      if (to && targetId === playerId) {
        vibrate(140);
        shove(to);
      }
    };
    socket.on("lobby:slap", onSlap);
    return () => {
      socket.off("lobby:slap", onSlap);
      timers.forEach(clearTimeout);
      setActs(new Map());
    };
  }, [active, playerId, shove]);

  const slap = useCallback((targetId: string) => void getSocket().emit("player:slap", { targetId }), []);
  return { acts, slap };
}
