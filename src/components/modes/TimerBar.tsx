"use client";

import { useState } from "react";

/** Shrinking bar. Give it a key per countdown, so the duration is captured once. */
export default function TimerBar({ msLeft }: { msLeft: number }) {
  const [duration] = useState(msLeft);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/15">
      <div className="timer-bar h-full bg-amber-400" style={{ animationDuration: `${duration}ms` }} />
    </div>
  );
}
