// The building everybody flies through, cut open like a doll's house. Still things are merged into two meshes.
import { BufferGeometry, Color, Float32BufferAttribute, PlaneGeometry, TorusGeometry } from "three";
import { Kit, seeded, type Vec3 } from "@/components/lobby/room/kit";
import { COLUMN, FLOOR_Y, SLAB } from "./flight";

const OAK = "#7a4c2c";
const CREAM = "#f3e3c6";
const STONE = ["#e3d2b0", "#d8c4a0", "#cdb892", "#e8dabd"];
/** Of the two floors that break. */
export const FLOOR_COLORS = ["#a8763f", "#cbb48c"];
/** Where the rooms end at the back and at the front. */
export const BACK = -3.2;
export const FRONT = 1;

/** Dusk over Amman, getting darker until it is space. One tall sheet behind everything. */
export const SKY = (() => {
  const stops: [number, string][] = [
    [-8, "#3a2440"], [5, "#7c4257"], [9.5, "#f08a55"], [12.5, "#d9688a"], [16, "#6f5bb8"], [19, "#2f3f8f"], [22, "#121a4a"], [26, "#080a1e"], [40, "#05060f"],
  ];
  const geo = new PlaneGeometry(120, 48, 1, 96).translate(0, 16, -16);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const c = new Color();
  const next = new Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let s = 0;
    while (s < stops.length - 2 && stops[s + 1][0] < y) s++;
    const k = Math.min(1, Math.max(0, (y - stops[s][0]) / (stops[s + 1][0] - stops[s][0])));
    c.set(stops[s][1]).lerp(next.set(stops[s + 1][1]), k).toArray(colors, i * 3);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
})();

/** Square stone houses on hills, with a few windows lit. */
function skyline(k: Kit, lit: Kit): void {
  const random = seeded(12);
  for (let row = 0; row < 3; row++) {
    const z = -13 + row * 2.6;
    for (let x = -26; x < 26; ) {
      const w = 1.6 + random() * 2;
      const hill = Math.sin(x * 0.18 + row * 2) * 1.2;
      const top = 9.3 - row * 1.1 + hill + random() * 1.3;
      const color = new Color(STONE[Math.floor(random() * 4)]).multiplyScalar(0.42 + row * 0.12);
      k.box([w, 18, 1.4], { at: [x + w / 2, top - 9, z], color: `#${color.getHexString()}` });
      for (let wy = top - 0.6; wy > 0; wy -= 0.85) {
        for (let wx = 0.35; wx < w - 0.3; wx += 0.6) {
          if (random() < 0.32) lit.box([0.2, 0.32, 0.02], { at: [x + wx, wy, z + 0.71], color: random() < 0.6 ? "#ffcf7a" : "#ffe9b8" });
        }
      }
      if (random() < 0.5) k.tube(0.2, 0.2, 0.35, { at: [x + w * 0.4, top + 0.17, z], color: "#c9ccd4" }, 10);
      x += w + 0.12;
    }
  }
}

/** `front` is where the part of the floor starts that can break. */
function room(k: Kit, half: number, y: number, front: number, wall: string, stripe: string, floor: string, panel: string): void {
  const h = FLOOR_Y[1] - SLAB;
  k.box([half * 2, h, 0.2], { at: [0, y + h / 2, BACK - 0.1], color: wall });
  for (let x = -half + 0.3; x < half - 0.1; x += 0.7) k.box([0.32, h - 1.1, 0.01], { at: [x, y + 1.1 + (h - 1.1) / 2, BACK + 0.006], color: stripe });
  k.box([half * 2, 1, 0.08], { at: [0, y + 0.5, BACK + 0.03], color: panel });
  k.soft([half * 2, 0.1, 0.14], { at: [0, y + 1.04, BACK + 0.06], color: OAK }, 0.03);
  k.box([half * 2, 0.02, front - BACK], { at: [0, y - 0.005, (front + BACK) / 2], color: floor });
}

/** Tayta, who only wanted to watch her series. She gets her own mesh, because she jumps. */
export const TAYTA = (() => {
  const k = new Kit();
  k.soft([1.15, 0.36, 0.95], { at: [0, 0.34, 0], color: "#7b5aa6" }, 0.12, 2);
  k.soft([1.15, 1.25, 0.32], { at: [0, 0.8, -0.42], color: "#6a4a94" }, 0.14, 2);
  for (const s of [-1, 1]) k.soft([0.24, 0.58, 0.95], { at: [s * 0.52, 0.5, 0], color: "#8b69b8" }, 0.1, 2);
  return k.build();
})();
export const TAYTA_BODY = (() => {
  const k = new Kit();
  k.ball(0.42, { at: [0, 0.78, 0.02], scale: [0.95, 1.05, 0.85], color: "#2f4a6b", top: "#47698f" }, 16);
  for (const s of [-1, 1]) k.ball(0.14, { at: [s * 0.36, 0.86, 0.22], scale: [0.8, 1.3, 1], color: "#47698f" }, 10);
  // White scarf, round face, glasses and a smile that is about to go.
  k.ball(0.37, { at: [0, 1.38, 0], scale: [1, 1.04, 0.95], color: "#e9e2d6", top: "#ffffff" }, 18);
  k.ball(0.28, { at: [0, 1.36, 0.16], scale: [0.95, 1, 0.8], color: "#f0c49c" }, 16);
  for (const s of [-1, 1]) {
    k.ring(0.085, 0.014, { at: [s * 0.105, 1.41, 0.39], color: "#3a2a22" }, 16);
    k.ball(0.03, { at: [s * 0.105, 1.41, 0.375], color: "#1c1218" }, 8);
    k.ball(0.05, { at: [s * 0.19, 1.3, 0.34], scale: [1, 0.7, 0.4], color: "#ea9b86" }, 8);
  }
  k.ball(0.04, { at: [0, 1.34, 0.41], color: "#e3ad84" }, 8);
  k.add(new TorusGeometry(0.06, 0.013, 5, 10, Math.PI), { at: [0, 1.27, 0.385], turn: [0, 0, Math.PI], color: "#a2503f" });
  // Tea with mint.
  k.tube(0.075, 0.06, 0.17, { at: [0.33, 1, 0.42], color: "#b8541e", top: "#e08a3c" }, 12);
  k.ball(0.035, { at: [0.33, 1.1, 0.42], color: "#4fa565" }, 6);
  return k.build();
})();

function flat(k: Kit, lit: Kit, half: number, front: number): void {
  const y = FLOOR_Y[1];
  room(k, half, y, front, "#c98a80", "#d49a8f", "#a8763f", "#8a5a3c");
  // Her television, right of the middle, with the series on.
  const tv = half - 1.1;
  k.soft([1.5, 0.6, 0.7], { at: [tv, y + 0.32, BACK + 0.5], color: OAK }, 0.06);
  k.soft([1.35, 0.95, 0.18], { at: [tv, y + 1.12, BACK + 0.45], color: "#2a2230" }, 0.06);
  lit.box([1.18, 0.78, 0.02], { at: [tv, y + 1.12, BACK + 0.55], color: "#4a6fb8", top: "#9fd0ff" });
  lit.disc(0.17, { at: [tv - 0.2, y + 1.12, BACK + 0.565], color: "#f0c49c" });
  lit.disc(0.17, { at: [tv + 0.22, y + 1.08, BACK + 0.566], color: "#d99c78" });
  lit.box([1.18, 0.1, 0.01], { at: [tv, y + 0.78, BACK + 0.567], color: "#c4384a" });
  // Family pictures in gold frames, never quite straight.
  [[-0.9, 2.6, 0.62, 0.05], [0, 2.75, 0.8, -0.03], [0.85, 2.55, 0.55, 0.07]].forEach(([x, up, size, tilt], i) => {
    k.within({ at: [x, y + up, BACK + 0.05], turn: [0, 0, tilt] }, () => {
      k.soft([size, size * 1.15, 0.07], { color: "#d9a441" }, 0.03);
      k.box([size * 0.8, size * 0.95, 0.01], { at: [0, 0, 0.04], color: ["#8fb8b0", "#f0d9a8", "#b8a0d0"][i] });
      k.disc(size * 0.17, { at: [0, size * 0.12, 0.05], color: "#e8b48c" });
      k.disc(size * 0.28, { at: [0, -size * 0.28, 0.048], scale: [1, 0.7, 1], color: ["#7a3c4a", "#34506e", "#3d7f5c"][i] });
    });
  });
  // A lamp from the ceiling, as in every grandmother's living room.
  k.tube(0.012, 0.012, 0.7, { at: [0, y + 3.7, BACK + 1], color: "#3a2a22" }, 5);
  lit.spin([[0.05, 0.25], [0.34, 0], [0.3, 0]], { at: [0, y + 3.1, BACK + 1], color: "#ffcf7a", top: "#fff0c4" }, 20);
  k.floorRect(half * 1.5, 1.5, 0.2, { at: [0, y + 0.02, -2.05], color: "#8c2338" });
  k.floorRect(half * 1.5 - 0.3, 1.2, 0.15, { at: [0, y + 0.024, -2.05], color: "#d9a441" });
  k.floorRect(half * 1.5 - 0.45, 1.05, 0.12, { at: [0, y + 0.028, -2.05], color: "#a32a3d" });
}

function lounge(k: Kit, lit: Kit, half: number): void {
  room(k, half, 0, FRONT, "#5f7d74", "#6a8a80", "#ad7547", "#9a6540");
  // A window with the evening in it, and the string lights everybody knows from downstairs.
  k.soft([1.5, 1.5, 0.1], { at: [-half + 1.25, 2.45, BACK + 0.04], color: CREAM }, 0.04);
  lit.box([1.26, 1.26, 0.02], { at: [-half + 1.25, 2.45, BACK + 0.09], color: "#f08a55", top: "#5c4a9a" });
  k.box([0.06, 1.3, 0.04], { at: [-half + 1.25, 2.45, BACK + 0.11], color: CREAM });
  k.box([1.3, 0.06, 0.04], { at: [-half + 1.25, 2.5, BACK + 0.11], color: CREAM });
  k.within({ at: [half - 1.15, 2.45, BACK + 0.05], turn: [0, 0, -0.04] }, () => {
    k.soft([1, 1.15, 0.08], { color: "#d9a441" }, 0.03);
    k.box([0.8, 0.95, 0.01], { at: [0, 0, 0.045], color: "#2f6b68" });
    // Somebody already knew how this would end.
    k.poly([[-0.09, -0.3], [0.09, -0.3], [0.09, 0.12], [0, 0.3], [-0.09, 0.12]], { at: [0, 0.02, 0.055], color: CREAM });
    k.poly([[-0.2, -0.34], [-0.09, -0.2], [-0.09, -0.02]], { at: [0, 0.02, 0.056], color: "#c4545a" });
    k.poly([[0.2, -0.34], [0.09, -0.02], [0.09, -0.2]], { at: [0, 0.02, 0.056], color: "#c4545a" });
  });
  const bulbs = ["#ffd166", "#ff8a7a", "#9be8ab", "#8fcaff"];
  for (let i = 0; i <= 16; i++) {
    const x = -half + 0.1 + (i / 16) * (half * 2 - 0.2);
    const y = 3.75 - Math.abs(Math.sin((i / 16) * Math.PI * 4)) * 0.2;
    lit.ball(0.06, { at: [x, y, BACK + 0.2], scale: [0.9, 1.25, 0.9], color: bulbs[i % 4], top: "#fff3d6" }, 8);
  }
}

function roofTop(k: Kit, lit: Kit, half: number, front: number): void {
  const y = FLOOR_Y[2];
  k.box([half * 2 + 0.7, 0.02, front - BACK], { at: [0, y - 0.005, (front + BACK) / 2], color: "#cbb48c" });
  k.box([half * 2 + 0.7, 0.55, 0.22], { at: [0, y + 0.27, BACK - 0.05], color: "#d8c4a0", top: "#eadbb8" });
  for (const s of [-1, 1]) k.box([0.22, 0.55, FRONT - BACK], { at: [s * (half + 0.24), y + 0.27, (FRONT + BACK) / 2], color: "#d8c4a0", top: "#eadbb8" });
  // White water tanks on legs. No roof in Amman without them.
  for (const [x, r] of [[-half + 0.75, 0.5], [-half + 1.85, 0.42]] as const) {
    k.tube(r, r, 1.05, { at: [x, y + 0.95, BACK + 0.65], color: "#c5cad6", top: "#f4f6fb" }, 20);
    k.tube(r * 0.4, r, 0.16, { at: [x, y + 1.55, BACK + 0.65], color: "#e4e8f2" }, 20);
    for (const sx of [-0.28, 0.28]) k.box([0.07, 0.45, 0.07], { at: [x + sx, y + 0.22, BACK + 0.85], color: "#6b6f7c" });
  }
  // Satellite dishes, all looking for the same channel.
  for (const [x, size] of [[half - 0.55, 0.52], [half - 1.45, 0.4]] as const) {
    k.tube(0.035, 0.035, 0.8, { at: [x, y + 0.4, BACK + 0.7], color: "#6b6f7c" }, 6);
    k.within({ at: [x, y + 0.95, BACK + 0.75], turn: [1.15, 0, -0.35] }, () => {
      k.spin([[0, 0], [size * 0.5, 0.05], [size * 0.85, 0.16], [size, 0.27]], { color: "#b9bfcc", top: "#f1f4fa" }, 20);
      k.tube(0.014, 0.014, 0.5, { at: [0, 0.28, 0], color: "#6b6f7c" }, 5);
      k.ball(0.055, { at: [0, 0.52, 0], color: "#c4545a" }, 8);
    });
  }
  // Laundry.
  const from = -half + 2.5;
  const to = half - 2;
  if (to - from > 0.8) {
    for (const x of [from, to]) k.tube(0.03, 0.03, 1.9, { at: [x, y + 0.95, BACK + 0.6], color: "#6b4226" }, 6);
    k.box([to - from, 0.015, 0.015], { at: [(from + to) / 2, y + 1.82, BACK + 0.6], color: "#efe6d2" });
    const cloth = ["#c4545a", "#f3e3c6", "#3d7f8c", "#f2b84b", "#5b9a68", "#8d69d8"];
    for (let x = from + 0.32, i = 0; x < to - 0.2; x += 0.52, i++) {
      k.box([0.36, 0.5 + (i % 2) * 0.16, 0.02], { at: [x, y + 1.55 - (i % 2) * 0.08, BACK + 0.6], turn: [0.08, 0, (i % 3) * 0.05 - 0.05], color: cloth[i % 6] });
      if (i % 2 === 0) for (const s of [-1, 1]) k.box([0.14, 0.17, 0.02], { at: [x + s * 0.21, y + 1.72, BACK + 0.6], turn: [0, 0, s * 0.5], color: cloth[i % 6] });
    }
  }
  // Pigeons on the edge.
  for (const x of [-0.7, -0.25, 1.3]) {
    k.ball(0.13, { at: [x, y + 0.66, BACK - 0.02], scale: [1.3, 0.9, 0.9], color: "#8d95a8", top: "#c2c9d8" }, 10);
    k.ball(0.075, { at: [x + 0.14, y + 0.79, BACK], color: "#6d7690" }, 8);
    lit.ball(0.014, { at: [x + 0.18, y + 0.81, BACK + 0.065], color: "#ff9a3c" }, 5);
  }
}

function heavens(k: Kit, lit: Kit, half: number): void {
  const random = seeded(77);
  const puff = (x: number, y: number, z: number, size: number, low = "#b9a6dd"): void => {
    for (const [dx, dy, r] of [[0, 0, 0.62], [-0.62, -0.1, 0.44], [0.64, -0.08, 0.48], [0.25, 0.22, 0.44], [-0.28, 0.18, 0.4]]) {
      k.ball(r * size, { at: [x + dx * size, y + dy * size, z], scale: [1, 0.8, 0.8], color: low, top: "#ffffff" }, 14);
    }
  };
  // One long bank to stand on, flat enough that nobody sinks into it.
  for (let x = -half + 0.3; x < half; x += 0.85) {
    for (const z of [-1.7, -0.3, 0.6]) puff(x + random() * 0.3, FLOOR_Y[3] - 0.62 - random() * 0.12, z, 0.95);
  }
  for (let i = 0; i < 9; i++) puff((random() - 0.5) * 24, 12.4 + random() * 8, -7 - random() * 4, 1 + random() * 1.1, "#8f7fc4");
  // A balloon that got away from Wadi Rum.
  k.within({ at: [half * 0.62, 17.7, -4.5] }, () => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.ball(0.5, { at: [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], scale: [0.8, 2.5, 0.8], color: i % 2 ? "#e8743f" : "#f7d08a", top: i % 2 ? "#ff9a5c" : "#fff0c8" }, 10);
    }
    k.soft([0.5, 0.36, 0.5], { at: [0, -1.75, 0], color: "#8f6433" }, 0.06);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.tube(0.012, 0.012, 0.7, { at: [sx * 0.26, -1.3, sz * 0.26], turn: [sz * 0.12, 0, -sx * 0.12], color: "#5a3c20" }, 4);
  });

  // Space.
  for (let i = 0; i < 260; i++) {
    const y = 18 + random() ** 0.8 * 16;
    lit.disc(0.02 + random() ** 4 * 0.07, { at: [(random() - 0.5) * 34, y, -11 - random() * 3], color: random() < 0.8 ? "#ffffff" : random() < 0.5 ? "#ffd9a0" : "#a8c8ff" }, 6);
  }
  const moon: Vec3 = [-half * 0.55, 26, -6];
  k.ball(1.55, { at: moon, color: "#b7b2c9", top: "#fffbe8" }, 28);
  for (const [x, y, r] of [[-0.55, 0.45, 0.3], [0.4, -0.3, 0.22], [0.15, 0.75, 0.16], [-0.35, -0.6, 0.18]]) {
    k.disc(r, { at: [moon[0] + x, moon[1] + y, moon[2] + Math.sqrt(1.55 ** 2 - x * x - y * y) + 0.02], turn: [-y * 0.6, x * 0.6, 0], color: "#a8a2be" }, 18);
  }
  k.ball(0.62, { at: [half * 0.75, 27, -7], color: "#c4545a", top: "#ffb27a" }, 20);
  k.ring(1.02, 0.07, { at: [half * 0.75, 27, -7], turn: [1.25, 0.25, 0], color: "#f2d28a" }, 36);
  k.ring(1.2, 0.035, { at: [half * 0.75, 27, -7], turn: [1.25, 0.25, 0], color: "#d9a441" }, 36);
}

/** Walls between inside and outside, and the edges of the floors that never break. */
function shell(k: Kit, half: number, rows: number, columns: number): void {
  for (const s of [-1, 1]) {
    k.box([0.35, FLOOR_Y[2] + 8, FRONT - BACK + 0.2], { at: [s * (half + 0.175), (FLOOR_Y[2] - 8) / 2, (FRONT + BACK) / 2], color: "#d8c4a0", top: "#e3d2b0" });
  }
  k.box([half * 2, 7, FRONT - BACK], { at: [0, -3.52, (FRONT + BACK) / 2], color: "#4a3040" });
  const hole = holeDepth(rows);
  for (const floor of [1, 2]) {
    const back = FRONT - hole;
    k.box([half * 2, SLAB, back - BACK], { at: [0, FLOOR_Y[floor] - SLAB / 2, (back + BACK) / 2], color: "#b8a480" });
    // Beside the seats nothing ever breaks.
    const side = half - (columns * COLUMN) / 2;
    for (const s of [-1, 1]) k.box([side, SLAB, hole], { at: [s * (half - side / 2), FLOOR_Y[floor] - SLAB / 2, FRONT - hole / 2], color: FLOOR_COLORS[floor - 1] });
  }
}

/** How much of a floor can break, measured from the front. */
export const holeDepth = (rows: number): number => 1.9 + (rows - 1) * 1.3;

export function buildTower(half: number, rows: number, columns: number): { solid: BufferGeometry; lit: BufferGeometry } {
  const solid = new Kit();
  const lit = new Kit();
  skyline(solid, lit);
  shell(solid, half, rows, columns);
  lounge(solid, lit, half);
  flat(solid, lit, half, FRONT - holeDepth(rows));
  roofTop(solid, lit, half, FRONT - holeDepth(rows));
  heavens(solid, lit, half);
  return { solid: solid.build(), lit: lit.build() };
}

export interface SofaParts {
  base: BufferGeometry;
  cushion: BufferGeometry;
  springs: BufferGeometry;
}

/** One long sofa with nothing but springs under its seat. The springs are 1 high, so scaling sets their length. */
export function buildSofa(width: number): SofaParts {
  const base = new Kit();
  base.soft([width, 0.3, 1.1], { at: [0, 0.2, 0], color: "#8e3a3c", top: "#b04a48" }, 0.1, 2);
  base.soft([width, 1.25, 0.32], { at: [0, 0.8, -0.62], color: "#a84646", top: "#c9605a" }, 0.15, 2);
  for (const s of [-1, 1]) base.soft([0.34, 0.85, 1.25], { at: [s * (width / 2 + 0.1), 0.48, -0.05], color: "#a84646", top: "#cc6660" }, 0.14, 2);
  const cushion = new Kit();
  const seats = Math.max(1, Math.round(width / 1.25));
  for (let i = 0; i < seats; i++) {
    cushion.soft([width / seats - 0.03, 0.24, 1], { at: [(i - (seats - 1) / 2) * (width / seats), -0.12, 0.02], color: "#cc5b55", top: "#ee8a78" }, 0.1, 2);
  }
  const springs = new Kit();
  for (let i = 0; i < seats * 2; i++) {
    const x = (i - (seats * 2 - 1) / 2) * (width / (seats * 2));
    for (let turn = 0; turn < 5; turn++) springs.ring(0.17, 0.028, { at: [x, turn / 4, 0.25], turn: [Math.PI / 2 + 0.16, 0, 0], color: turn % 2 ? "#c9ced8" : "#eef1f6" }, 14);
  }
  return { base: base.build(), cushion: cushion.build(), springs: springs.build() };
}
