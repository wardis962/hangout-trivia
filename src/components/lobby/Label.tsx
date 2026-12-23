"use client";

import { createContext, useContext, type ReactNode, type RefObject } from "react";
import { Html } from "@react-three/drei";

/**
 * The element all labels live in. Left alone, Html picks its container again once the canvas has
 * connected its events, which leaves two React roots on one element and throws when a label is removed.
 */
export const LabelLayer = createContext<RefObject<HTMLDivElement | null> | null>(null);

/** Text floating at a point in the scene. Never in the way of taps. */
export default function Label({ position, children }: { position: [number, number, number]; children: ReactNode }) {
  const layer = useContext(LabelLayer);
  return (
    <Html
      center
      position={position}
      style={{ pointerEvents: "none" }}
      zIndexRange={[5, 0]}
      portal={(layer ?? undefined) as RefObject<HTMLElement> | undefined}
    >
      {children}
    </Html>
  );
}
