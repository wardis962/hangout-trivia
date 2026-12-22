"use client";

import { useState } from "react";

const URGENT_MS = 3_000;

/**
 * Shrinking bar. `warn` turns it red for the last seconds of a real countdown.
 * Give it a key per countdown.
 */
export default function TimerBar({ msLeft, warn = true }: { msLeft: number; warn?: boolean }) {
  const [duration] = useState(msLeft);
  return (
    <div className="timer-track" role="presentation">
      <div
        className={`timer-bar ${warn ? "" : "calm"}`}
        style={
          {
            "--duration": `${duration}ms`,
            "--urgent-at": `${Math.max(0, duration - URGENT_MS)}ms`,
          } as React.CSSProperties
        }
      />
    </div>
  );
}
