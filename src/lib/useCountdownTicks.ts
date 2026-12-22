"use client";

import { useEffect } from "react";
import { play } from "./sound";

/** Ticks once a second for the last three seconds of a countdown. Restarts when `key` changes. */
export function useCountdownTicks(key: string, msLeft: number, active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const timers = [3000, 2000, 1000]
      .filter((before) => msLeft > before)
      .map((before) => setTimeout(() => play("tick"), msLeft - before));
    return () => timers.forEach(clearTimeout);
    // msLeft is read once per countdown on purpose: later views must not restart the ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active]);
}
