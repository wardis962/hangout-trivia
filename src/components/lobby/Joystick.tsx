"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { useT } from "@/lib/i18n";

const BASE_SIZE = 120;
const KNOB_SIZE = 52;
const MAX_OFFSET = (BASE_SIZE - KNOB_SIZE) / 2;

/** Virtual thumbstick. Reports a -1..1 vector through `onChange` and moves the knob via a ref (no React state). */
export default function Joystick({
  onChange,
  seeThrough = false,
}: {
  onChange: (x: number, y: number) => void;
  /** On short screens it covers part of the floor, so let that show through. */
  seeThrough?: boolean;
}) {
  const t = useT();
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);

  // If it goes away while held, nobody would ever tell the character to stop.
  useEffect(() => () => onChange(0, 0), [onChange]);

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
      className={`absolute left-4 z-20 touch-none select-none rounded-full border-[3px] border-cream/25 bg-night/45 shadow-[inset_0_4px_12px_rgb(0_0_0/0.5)] ${
        seeThrough ? "[@media(max-height:760px)]:opacity-45" : "backdrop-blur-sm"
      }`}
      style={{ width: BASE_SIZE, height: BASE_SIZE, bottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
      aria-label={t("Move stick")}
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
        className="absolute rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffe0a8,var(--color-ember)_55%,var(--color-ember-deep))] shadow-[0_4px_0_rgb(0_0_0/0.35)]"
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
