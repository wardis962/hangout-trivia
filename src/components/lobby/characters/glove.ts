import { Kit } from "../room/kit";

/** A white cartoon glove, about 0.25 high. It claps on the podium and slaps in the lounge. */
export const GLOVE = (() => {
  const kit = new Kit();
  kit.ball(0.125, { color: "#fff6e6", scale: [0.62, 1.1, 1] }, 12);
  kit.ball(0.055, { at: [0, 0.07, 0.1], color: "#fff6e6", scale: [0.8, 1.3, 1] }, 8);
  kit.ring(0.085, 0.03, { at: [0, -0.12, 0], turn: [Math.PI / 2, 0, 0], color: "#e2475a" }, 12);
  return kit.build();
})();
