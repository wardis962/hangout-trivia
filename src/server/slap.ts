import { SLAP_PUSH } from "../shared/slap";
import { moveWithCollision } from "../shared/lobby";

interface Spot {
  x: number;
  y: number;
}

/** Where someone lands, straight away from whoever slapped them. Furniture and walls stop them. */
export function slapPush(from: Spot, target: Spot): Spot & { angle: number } {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  // Two players on the same spot: any direction will do.
  const angle = Math.hypot(dx, dy) < 0.05 ? Math.random() * Math.PI * 2 : Math.atan2(dx, dy);
  const to = { x: target.x + Math.sin(angle) * SLAP_PUSH, y: target.y + Math.cos(angle) * SLAP_PUSH };
  return { angle, ...moveWithCollision(target, to) };
}
