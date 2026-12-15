"use client";

import { useRef, type PointerEvent } from "react";

const BASE_SIZE = 120;
const KNOB_SIZE = 52;
const MAX_OFFSET = (BASE_SIZE - KNOB_SIZE) / 2;

/** Virtual thumbstick. Reports a -1..1 vector through `onChange` and moves the knob via a ref (no React state). */
export default function Joystick({ onChange }: { onChange: (x: number, y: number) => void }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);

  function update(e: PointerEvent<HTMLDivElement>): void {
    const base = baseRef.current;
    const knob = knobRef.current;
    if (!base || !knob) return;
    const rect = base.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_OFFSET) {
      dx = (dx / dist) * MAX_OFFSET;
      dy = (dy / dist) * MAX_OFFSET;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    onChange(dx / MAX_OFFSET, dy / MAX_OFFSET);
  }

  function release(): void {
    pointerId.current = null;
    onChange(0, 0);
    if (knobRef.current) knobRef.current.style.transform = "translate(0px, 0px)";
  }

  return (
    <div
      ref={baseRef}
      className="absolute bottom-4 left-4 touch-none select-none rounded-full bg-white/20"
      style={{ width: BASE_SIZE, height: BASE_SIZE }}
      onPointerDown={(e) => {
        pointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => {
        if (pointerId.current === e.pointerId) update(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div
        ref={knobRef}
        className="absolute rounded-full bg-white/70"
        style={{
          width: KNOB_SIZE,
          height: KNOB_SIZE,
          left: (BASE_SIZE - KNOB_SIZE) / 2,
          top: (BASE_SIZE - KNOB_SIZE) / 2,
        }}
      />
    </div>
  );
}
