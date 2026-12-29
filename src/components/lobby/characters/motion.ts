import type { RefObject } from "react";
import type { Group } from "three";

/** panic: the floor is gone, and the legs have not noticed yet. */
export type Pose = "idle" | "thinking" | "cheer" | "slump" | "panic";

/** What a character is doing right now. Written every frame by its owner, read by the model. */
export interface Motion {
  moving: boolean;
  pose: Pose;
  /** Per player, so a room full of the same character never moves in lockstep. */
  offset: number;
  /** Applauding on the podium. Characters without hands of their own get floating gloves instead. */
  clapping?: boolean;
}

export type MotionRef = RefObject<Motion>;

export const WALK_RATE = 11;
/** The camera looks down steeply, so everyone leans back a little to show their face. */
export const LEAN = -0.36;

/** Frame-rate independent easing toward a target. */
export function ease(from: number, to: number, dt: number, rate = 10): number {
  return from + (to - from) * (1 - Math.exp(-rate * dt));
}

/** The movement every character shares: breathing, a waddle, a think sway, a jump and a slump. */
export function moveBody(g: Group, m: Motion, t: number, dt: number, squish = 0.025, jump = 0.35): void {
  const pose = m.moving ? "idle" : m.pose;
  let y = 0;
  let stretch = 1 + Math.sin(t * 3) * squish;
  let tilt = 0;
  if (m.moving) {
    const step = Math.sin(t * WALK_RATE);
    y = Math.abs(step) * 0.08;
    tilt = step * 0.1;
    stretch = 1 + (Math.abs(step) - 0.5) * squish * 3;
  } else if (pose === "cheer") {
    const hop = Math.abs(Math.sin(t * 6));
    y = hop * jump;
    stretch = 1 + (hop - 0.4) * squish * 5;
  } else if (pose === "slump") {
    stretch = 0.86 + Math.sin(t * 1.6) * 0.01;
  } else if (pose === "thinking") {
    tilt = Math.sin(t * 2.5) * 0.1;
  } else if (pose === "panic") {
    tilt = Math.sin(t * 38) * 0.09;
    stretch = 1.12 + Math.sin(t * 30) * 0.05;
  }
  g.position.y = ease(g.position.y, y, dt, 30);
  g.rotation.z = ease(g.rotation.z, tilt, dt, 20);
  g.rotation.x = ease(g.rotation.x, pose === "slump" ? -0.12 : LEAN, dt);
  const s = ease(g.scale.y, stretch, dt, 20);
  g.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
}
