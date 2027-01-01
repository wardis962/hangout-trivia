// The floors of the tower: pale stone, warm windows, and shutters in the color of whoever brought them.
import { Color, CylinderGeometry, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import { Kit, seeded } from "@/components/lobby/room/kit";
import { DEEP, FLOOR } from "@/shared/tower";

const STONES = ["#eadbc0", "#e6d0b4", "#efe2cb", "#e2cdb6", "#ead2c0", "#dfd3c6"];
const GOLD = "#d8a650";
const LEAVES = ["#4f8a55", "#6aa35c", "#3f7350"];

const shade = (color: string, k: number): string => `#${new Color(color).multiplyScalar(k).getHexString()}`;

/** A window with a round top, [x, y] around its middle. */
function arch(w: number, h: number): [number, number][] {
  const r = w / 2;
  const points: [number, number][] = [[-r, -h / 2], [r, -h / 2]];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    points.push([Math.cos(a) * r, h / 2 - r + Math.sin(a) * r]);
  }
  return points;
}

/** The windows of one wall, drawn facing the viewer. */
function wall(k: Kit, lit: Kit, width: number, style: number, color: string, random: () => number): void {
  const count = Math.floor((width - 0.16) / 0.6);
  if (count < 1) {
    if (width > 0.42) {
      k.poly(arch(0.26, 0.56), { at: [0, 0.47, 0.006], color: "#fff3dc" });
      lit.poly(arch(0.18, 0.46), { at: [0, 0.46, 0.012], color: "#ffb44d", top: "#ffe3a0" });
    }
    return;
  }
  const step = Math.min(0.72, (width - 0.1) / count);
  const balcony = style === 2 && count > 1;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * step;
    const h = balcony ? 0.6 : 0.5;
    const y = balcony ? 0.46 : 0.49;
    const warm = random();
    k.poly(arch(0.36, h + 0.09), { at: [x, y + 0.005, 0.006], color: "#fff3dc" });
    lit.poly(arch(0.26, h), { at: [x, y - 0.01, 0.014], color: warm < 0.2 ? "#e8823a" : "#ffae45", top: warm < 0.2 ? "#ffbe6a" : "#ffe7a8" });
    // The bars of the window.
    k.box([0.018, h * 0.94, 0.012], { at: [x, y - 0.02, 0.02], color: shade(color, 0.45) });
    k.box([0.25, 0.018, 0.012], { at: [x, y + 0.02, 0.02], color: shade(color, 0.45) });
    if (style !== 2 && step > 0.56) {
      for (const s of [-1, 1]) {
        k.soft([0.1, h - 0.08, 0.03], { at: [x + s * 0.225, y - 0.05, 0.025], turn: [0, s * 0.3, 0], color: shade(color, 0.72), top: color }, 0.012);
        for (let n = 0; n < 4; n++) k.box([0.07, 0.012, 0.008], { at: [x + s * 0.225, y - 0.2 + n * 0.1, 0.045], turn: [0, s * 0.3, 0], color: shade(color, 0.5) });
      }
    }
    if (!balcony) {
      k.soft([0.42, 0.045, 0.12], { at: [x, y - h / 2 - 0.045, 0.05], color: "#fff3dc" }, 0.015);
      if (style === 3) {
        k.soft([0.34, 0.07, 0.09], { at: [x, y - h / 2 + 0.01, 0.08], color: "#b0633d" }, 0.02);
        for (let n = 0; n < 6; n++) {
          k.ball(0.045 + random() * 0.02, { at: [x - 0.14 + n * 0.056, y - h / 2 + 0.07 + random() * 0.03, 0.09], color: LEAVES[n % 3] }, 5);
          if (n % 2) k.ball(0.02, { at: [x - 0.14 + n * 0.056, y - h / 2 + 0.12, 0.12], color: "#ff7fa0" }, 5);
        }
      }
    }
  }
  if (balcony) {
    const long = count * step + 0.06;
    k.soft([long, 0.05, 0.3], { at: [0, 0.14, 0.15], color: "#fff3dc" }, 0.02);
    for (let i = 0; i < count; i++) k.soft([0.06, 0.09, 0.2], { at: [(i - (count - 1) / 2) * step, 0.08, 0.1], color: "#d9c5a2" }, 0.02);
    k.box([long, 0.022, 0.022], { at: [0, 0.37, 0.28], color: GOLD });
    const bars = Math.round(long / 0.085);
    for (let i = 0; i <= bars; i++) k.box([0.012, 0.2, 0.012], { at: [-long / 2 + 0.01 + (i / bars) * (long - 0.02), 0.265, 0.28], color: shade(color, 0.55) });
  }
}

export interface Storey {
  solid: BufferGeometry;
  /** Its windows. They come on once it stands. */
  lit: BufferGeometry;
}

/** `w` wide, with its bottom at 0. The same `index` always gives the same house. */
export function buildStorey(w: number, index: number, color: string): Storey {
  const k = new Kit();
  const lit = new Kit();
  const random = seeded(index * 31 + 7);
  const stone = STONES[index % STONES.length];
  const style = [0, 2, 1, 3][index % 4];
  k.soft([w, FLOOR - 0.08, DEEP], { at: [0, FLOOR / 2 - 0.01, 0], color: shade(stone, 0.84), top: stone }, 0.035, 2);
  k.soft([w + 0.05, 0.09, DEEP + 0.05], { at: [0, 0.045, 0], color: shade(stone, 0.72) }, 0.02);
  k.soft([w + 0.13, 0.085, DEEP + 0.13], { at: [0, FLOOR - 0.0435, 0], color: "#f6ead2", top: "#fff8e8" }, 0.025, 2);
  k.soft([w + 0.06, 0.04, DEEP + 0.06], { at: [0, FLOOR - 0.105, 0], color: shade(stone, 0.9) }, 0.012);
  // A thin line of gold under the edge.
  k.box([w + 0.075, 0.014, DEEP + 0.075], { at: [0, FLOOR - 0.13, 0], color: GOLD });
  const front = { at: [0, 0, DEEP / 2] as [number, number, number] };
  k.within(front, () => lit.within(front, () => wall(k, lit, w, style, color, random)));
  const side = { at: [w / 2, 0, 0] as [number, number, number], turn: [0, Math.PI / 2, 0] as [number, number, number] };
  k.within(side, () => lit.within(side, () => wall(k, lit, DEEP, style === 2 ? 0 : style, color, random)));
  // A sliver has no window, but every mesh needs something to draw.
  lit.box([0.001, 0.001, 0.001], { at: [0, 0.4, 0], color: "#000000" });
  return { solid: k.build(), lit: lit.build() };
}

const UP = new Vector3(0, 1, 0);
function rope(k: Kit, a: Vector3, b: Vector3, r: number, color: string): void {
  const way = b.clone().sub(a);
  const geo = new CylinderGeometry(r, r, way.length(), 6).applyMatrix4(
    new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(UP, way.normalize()), new Vector3(1, 1, 1)),
  );
  k.add(geo, { color });
  geo.dispose();
}

export const HOOK = 3.3;
/** What it hangs from. Drawn from the top of the floor, with the rider standing between the ropes. */
export function buildSling(w: number): BufferGeometry {
  const k = new Kit();
  const hook = new Vector3(0, HOOK, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const foot = new Vector3((x * w) / 2 - x * 0.07, 0, (z * DEEP) / 2 - z * 0.09);
    rope(k, foot, hook, 0.014, "#f0d9a8");
    k.ring(0.05, 0.016, { at: [foot.x, 0.05, foot.z], color: GOLD }, 12);
  }
  rope(k, hook, new Vector3(0, 26, 0), 0.02, "#f0d9a8");
  k.spin([[0, -0.14], [0.07, -0.1], [0.1, 0], [0.07, 0.1], [0.03, 0.2], [0, 0.22]], { at: [0, HOOK, 0], color: "#a87632", top: "#ffdf9a" }, 16);
  return k.build();
}

/** The little round platforms everybody waits on. */
export const PLATFORM = (() => {
  const k = new Kit();
  k.spin([[0, -0.34], [0.1, -0.3], [0.3, -0.17], [0.56, -0.11], [0.6, -0.06], [0.6, -0.015], [0.57, 0], [0, 0]], { color: "#a58a6a", top: "#f5e8cf" }, 32);
  k.ring(0.585, 0.02, { at: [0, -0.02, 0], turn: [Math.PI / 2, 0, 0], color: "#ffd98a" }, 40);
  k.ring(0.38, 0.007, { at: [0, 0.002, 0], turn: [Math.PI / 2, 0, 0], color: GOLD }, 32);
  return k.build();
})();
