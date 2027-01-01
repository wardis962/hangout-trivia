"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSocket } from "@/lib/socket";
import { ENTER, TURN_LIMIT, dropped, type TowerView } from "@/shared/tower";

interface Seen {
  view: TowerView;
  /** When this stage began, on the clock of this phone. */
  born: number;
  /** I let go, and the server has not answered yet. */
  guess: boolean;
}

/** A tap meant for something else must not drop the next floor. */
const TOO_SOON = 0.15;

/** The tower of this room. My own drops happen at once, without waiting for the server. */
export function useTower(playerId: string | null): { view: TowerView | null; born: number; drop: () => void } {
  const [seen, setSeen] = useState<Seen | null>(null);
  const truth = useRef<Seen | null>(null);

  useEffect(() => {
    const socket = getSocket();
    const onTower = (view: TowerView | null): void => {
      const born = performance.now() - (view?.ms ?? 0);
      setSeen((now) => {
        if (!view) return (truth.current = null);
        const same = now !== null && now.view.stage === view.stage && now.view.turn === view.turn;
        const next: Seen = { view, born: same ? now.born : born, guess: false };
        truth.current = { ...next, born: view.stage === "swing" && truth.current?.view.turn === view.turn ? truth.current.born : next.born };
        // Sent before my drop arrived: somebody sat down, and nothing else has changed.
        if (now?.guess && view.stage === "swing" && view.turn === now.view.turn) return { ...now, view: { ...now.view, seats: view.seats } };
        return next;
      });
    };
    const gone = (): void => setSeen(null);
    socket.on("tower:state", onTower);
    socket.on("disconnect", gone);
    return () => {
      socket.off("tower:state", onTower);
      socket.off("disconnect", gone);
    };
  }, []);

  const mine = seen?.view.stage === "swing" && !seen.guess && seen.view.riderId === playerId;
  const drop = useCallback((): void => {
    if (!mine || !seen) return;
    const t = Math.min((performance.now() - seen.born) / 1000 - ENTER, TURN_LIMIT);
    if (t < TOO_SOON) return;
    setSeen({ view: dropped(seen.view, t), born: performance.now(), guess: true });
    getSocket().emit("tower:drop", { turn: seen.view.turn, t }, (counted) => {
      if (!counted) setSeen((now) => (now?.guess ? truth.current : now));
    });
  }, [mine, seen]);

  // Nobody holds on forever.
  useEffect(() => {
    if (!mine || !seen) return;
    const timer = setTimeout(drop, seen.born + (ENTER + TURN_LIMIT) * 1000 - performance.now());
    return () => clearTimeout(timer);
  }, [mine, seen, drop]);

  return { view: seen?.view ?? null, born: seen?.born ?? 0, drop };
}
