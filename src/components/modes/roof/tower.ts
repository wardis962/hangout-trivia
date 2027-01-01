// The building everybody flies through, cut open like a doll's house. Still things are merged into two meshes.
import { BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, PlaneGeometry, TorusGeometry } from "three";
import { Kit, seeded, type Vec3 } from "@/components/lobby/room/kit";
import { COLUMN, FLOOR_Y, SLAB } from "./flight";

const OAK = "#7a4c2c";
const CREAM = "#f3e3c6";
const STONE = ["#e3d2b0", "#d8c4a0", "#cdb892", "#e8dabd"];
/** One of the pigeons on the edge of the roof. It has a mesh of its own, because it does not stay. */
export const PIGEON = (() => {
  const k = new Kit();
  k.ball(0.13, { at: [0, 0.1, 0], scale: [1.3, 0.9, 0.9], color: "#8d95a8", top: "#c2c9d8" }, 10);
  k.ball(0.075, { at: [0.14, 0.23, 0.02], color: "#6d7690" }, 8);
  k.ball(0.05, { at: [-0.19, 0.12, 0], scale: [1.6, 0.4, 0.8], color: "#6d7690" }, 6);
  k.ball(0.014, { at: [0.18, 0.25, 0.085], color: "#ff9a3c" }, 5);
  k.ball(0.025, { at: [0.22, 0.22, 0.03], scale: [1.5, 0.6, 0.6], color: "#f2b84b" }, 5);
  return k.build();
})();
export const LID = (() => {
  const k = new Kit();
  k.tube(0.24, 0.26, 0.09, { at: [0, 0.045, 0], color: "#17151b", top: "#3a3742" }, 18);
  k.box([0.3, 0.05, 0.07], { at: [0, 0.11, 0], color: "#2a2830" });
  return k.build();
})();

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
  const geo = new PlaneGeometry(120, 80, 1, 160).translate(0, 32, -16);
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
      // Tanks and dishes as far as you can see. The ones far away are only shapes.
      const shade = 0.55 + row * 0.15;
      const dim = (c: string): string => `#${new Color(c).multiplyScalar(shade).getHexString()}`;
      const tanks = Math.floor(random() * 3);
      for (let i = 0; i < tanks; i++) {
        const tx = x + 0.4 + i * 0.52;
        const dark = random() < 0.25;
        k.box([0.36, 0.16, 0.3], { at: [tx, top + 0.08, z + 0.3], color: dim("#6b6f7c") });
        k.tube(0.2, 0.2, 0.44, { at: [tx, top + 0.38, z + 0.3], color: dim(dark ? "#2a2830" : "#cfd5e2"), top: dim(dark ? "#4a4754" : "#ffffff") }, 12);
        k.tube(0.07, 0.17, 0.08, { at: [tx, top + 0.64, z + 0.3], color: dim(dark ? "#4a4754" : "#e8ecf6") }, 12);
      }
      if (random() < 0.6) {
        const size = 0.2 + random() * 0.14;
        k.within({ at: [x + w - 0.35, top + 0.34, z + 0.4], turn: [1.05, 0, -0.35] }, () => k.spin([[size, 0.12], [size * 0.6, 0.03], [0, 0]], { color: dim("#b9bfcc"), top: dim("#ffffff") }, 14));
        k.tube(0.02, 0.02, 0.36, { at: [x + w - 0.35, top + 0.18, z + 0.38], color: dim("#6b6f7c") }, 4);
      }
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

/** The sitting room of every family in Amman, in winter: a heater with the teapot on it, a rug, and tea. */
function livingRoom(k: Kit, lit: Kit, half: number): void {
  const h = FLOOR_Y[1] - SLAB;
  k.box([half * 2, h, 0.2], { at: [0, h / 2, BACK - 0.1], color: "#2f6f78", top: "#3f8c90" });
  k.box([half * 2, 1.05, 0.06], { at: [0, 0.52, BACK + 0.02], color: "#e9d8b4", top: "#f4e6c8" });
  k.box([half * 2, 0.02, FRONT - BACK], { at: [0, -0.005, (FRONT + BACK) / 2], color: "#c9a878" });
  // Floor tiles, two colors, like every flat from the eighties.
  for (let x = -half, i = 0; x < half - 0.01; x += 0.62, i++) {
    for (let z = BACK, j = 0; z < FRONT - 0.01; z += 0.6, j++) {
      const w = Math.min(0.62, half - x);
      if ((i + j) % 2) k.box([w, 0.012, Math.min(0.6, FRONT - z)], { at: [x + w / 2, 0.004, z + 0.3], color: "#e8d3a8" });
    }
  }
  // A woven band runs around the room.
  k.box([half * 2, 0.3, 0.03], { at: [0, 1.2, BACK + 0.03], color: "#8c2338" });
  for (let x = -half + 0.18, i = 0; x < half - 0.1; x += 0.36, i++) {
    k.poly([[-0.15, 0], [0, -0.12], [0.15, 0], [0, 0.12]], { at: [x, 1.2, BACK + 0.05], color: i % 2 ? "#f2b84b" : "#f4e6c8" });
    k.poly([[-0.06, 0], [0, -0.05], [0.06, 0], [0, 0.05]], { at: [x, 1.2, BACK + 0.055], color: "#1f1a24" });
  }
  k.box([half * 2, 0.16, 0.12], { at: [0, h - 0.08, BACK + 0.06], color: CREAM });

  // An arched window with the hills outside, and curtains.
  const wx = -half + 1.2;
  const arch = (r: number, low: number): [number, number][] => [[-r, low], [r, low], ...Array.from({ length: 13 }, (_, i): [number, number] => [Math.cos((i / 12) * Math.PI) * r, Math.sin((i / 12) * Math.PI) * r])];
  k.poly(arch(0.72, -1.06), { at: [wx, 2.62, BACK + 0.02], color: CREAM });
  const evening = (r: number, low: number, z: number, color: string, top: string): void => lit.poly(arch(r, low), { at: [wx, 2.62, z], color, top });
  evening(0.6, -0.94, BACK + 0.035, "#ffb066", "#5c4a9a");
  const houses: [number, number, number][] = [[-0.45, 0.24, 0.42], [-0.2, 0.26, 0.6], [0.08, 0.3, 0.36], [0.37, 0.28, 0.54]];
  for (const [x, w, tall] of houses) {
    k.box([w, tall, 0.01], { at: [wx + x, 1.68 + tall / 2, BACK + 0.045], color: "#7c5a58", top: "#a8786a" });
    lit.box([0.05, 0.07, 0.01], { at: [wx + x, 1.6 + tall, BACK + 0.052], color: "#ffd98a" });
  }
  k.box([0.045, 1.52, 0.03], { at: [wx, 2.45, BACK + 0.06], color: CREAM });
  k.box([1.2, 0.045, 0.03], { at: [wx, 2.55, BACK + 0.06], color: CREAM });
  k.tube(0.03, 0.03, 1.95, { at: [wx, 3.5, BACK + 0.2], turn: [0, 0, Math.PI / 2], color: "#d9a441" }, 8);
  for (const side of [-1, 1]) {
    k.ball(0.06, { at: [wx + side * 0.98, 3.5, BACK + 0.2], color: "#f2c866" }, 8);
    for (let i = 0; i < 4; i++) k.tube(0.06, 0.085, 2, { at: [wx + side * (0.62 + i * 0.1), 2.48, BACK + 0.17 + (i % 2) * 0.03], color: "#a32a3d", top: "#c9505a" }, 8);
  }

  // The rocket poster. Somebody already knew how this would end.
  k.within({ at: [half - 0.85, 2.55, BACK + 0.05], turn: [0, 0, -0.05] }, () => {
    k.soft([0.95, 1.15, 0.07], { color: "#d9a441" }, 0.03);
    k.box([0.77, 0.97, 0.01], { at: [0, 0, 0.04], color: "#243b6b", top: "#4a3f8c" });
    k.poly([[-0.09, -0.28], [0.09, -0.28], [0.09, 0.12], [0, 0.32], [-0.09, 0.12]], { at: [0, 0.02, 0.05], color: CREAM });
    k.poly([[-0.2, -0.34], [-0.09, -0.2], [-0.09, -0.02]], { at: [0, 0.02, 0.051], color: "#e2475a" });
    k.poly([[0.2, -0.34], [0.09, -0.02], [0.09, -0.2]], { at: [0, 0.02, 0.051], color: "#e2475a" });
    k.disc(0.05, { at: [0, 0.1, 0.055], color: "#3bb4c9" }, 14);
    lit.poly([[-0.07, -0.26], [0.07, -0.26], [0, -0.44]], { at: [0, 0, 0.056], color: "#ffb347" });
  });
  // A clock.
  k.tube(0.3, 0.3, 0.07, { at: [0.1, 3.05, BACK + 0.05], turn: [Math.PI / 2, 0, 0], color: "#d9a441" }, 28);
  k.disc(0.25, { at: [0.1, 3.05, BACK + 0.095], color: "#fffaf0" }, 26);
  k.box([0.03, 0.17, 0.01], { at: [0.1, 3.12, BACK + 0.1], color: "#1f1a24" });
  k.box([0.12, 0.03, 0.01], { at: [0.15, 3.05, BACK + 0.101], color: "#1f1a24" });

  // The heater: orange glow behind bars, and the teapot on top.
  k.within({ at: [half - 0.62, 0, BACK + 1.25], turn: [0, -0.35, 0] }, () => {
    k.soft([0.86, 0.12, 0.5], { at: [0, 0.1, 0], color: "#4a4650" }, 0.04);
    k.soft([0.8, 0.86, 0.42], { at: [0, 0.6, -0.03], color: "#5d4a3a", top: "#7a6248" }, 0.07, 2);
    k.box([0.62, 0.5, 0.02], { at: [0, 0.64, 0.18], color: "#2a1a16" });
    for (let i = 0; i < 3; i++) lit.soft([0.15, 0.42, 0.03], { at: [(i - 1) * 0.19, 0.64, 0.195], color: "#ff5a1f", top: "#ffc04a" }, 0.05, 2);
    for (let i = 0; i < 5; i++) k.box([0.62, 0.014, 0.014], { at: [0, 0.46 + i * 0.09, 0.225], color: "#d5dae6" });
    k.box([0.7, 0.03, 0.4], { at: [0, 1.05, -0.03], color: "#8d95a8" });
    k.ball(0.17, { at: [-0.12, 1.2, -0.02], scale: [1, 0.85, 1], color: "#aab2c2", top: "#f1f4fa" }, 16);
    k.tube(0.09, 0.11, 0.04, { at: [-0.12, 1.34, -0.02], color: "#d5dae6" }, 14);
    k.ball(0.03, { at: [-0.12, 1.385, -0.02], color: "#1f1a24" }, 8);
    k.tube(0.02, 0.035, 0.2, { at: [0.08, 1.26, -0.02], turn: [0, 0, -0.9], color: "#c2c9d8" }, 8);
    k.ring(0.09, 0.016, { at: [-0.3, 1.22, -0.02], color: "#1f1a24" }, 14);
    // Chestnuts, roasting.
    for (const [x, z] of [[0.18, 0.05], [0.26, -0.06], [0.28, 0.08]]) k.ball(0.045, { at: [x, 1.09, z], scale: [1, 0.8, 1], color: "#5a2f1a", top: "#8a4a26" }, 8);
  });
  // Tea for everybody on a small brass table.
  k.within({ at: [-half + 0.55, 0, BACK + 1.35] }, () => {
    k.tube(0.4, 0.4, 0.04, { at: [0, 0.62, 0], color: "#c98a2b", top: "#f2c866" }, 24);
    for (const a of [0.4, 2.5, 4.6]) k.tube(0.022, 0.022, 0.64, { at: [Math.cos(a) * 0.22, 0.31, Math.sin(a) * 0.22], turn: [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25], color: "#6b4226" }, 6);
    for (const [x, z] of [[-0.17, 0.1], [0.05, 0.2], [0.19, 0]]) {
      k.tube(0.058, 0.045, 0.14, { at: [x, 0.71, z], color: "#a8420f", top: "#e88a3c" }, 10);
      k.ball(0.024, { at: [x, 0.785, z], color: "#4fa565" }, 6);
    }
    k.ball(0.12, { at: [-0.05, 0.74, -0.14], scale: [1, 0.55, 1], color: "#f4e6c8" }, 12);
    k.ball(0.09, { at: [-0.05, 0.79, -0.14], scale: [1, 0.6, 1], color: "#c98a3c", top: "#f2c866" }, 8);
  });
  // The rug under it all.
  const wide = half * 2 - 0.9;
  k.floorRect(wide, 1.5, 0.06, { at: [0, 0.02, 0.15], color: "#8c2338" });
  k.floorRect(wide - 0.2, 1.3, 0.05, { at: [0, 0.024, 0.15], color: "#1f1a24" });
  k.floorRect(wide - 0.3, 1.2, 0.05, { at: [0, 0.028, 0.15], color: "#b83a48" });
  for (let x = -wide / 2 + 0.45, i = 0; x < wide / 2 - 0.3; x += 0.5, i++) {
    k.add(new CircleGeometry(0.2, 4).rotateX(-Math.PI / 2), { at: [x, 0.032, 0.5], color: i % 2 ? "#f2b84b" : "#f4e6c8" });
    k.add(new CircleGeometry(0.09, 4).rotateX(-Math.PI / 2), { at: [x, 0.036, 0.5], color: "#2f6f78" });
  }

  const bulbs = ["#ffd166", "#ff8a7a", "#9be8ab", "#8fcaff"];
  for (let i = 0; i <= 16; i++) {
    const x = -half + 0.1 + (i / 16) * (half * 2 - 0.2);
    lit.ball(0.055, { at: [x, 3.78 - Math.abs(Math.sin((i / 16) * Math.PI * 4)) * 0.2, BACK + 0.24], scale: [0.9, 1.25, 0.9], color: bulbs[i % 4], top: "#fff3d6" }, 8);
  }
}

/** Where the lids of the water tanks are. They come off when somebody lands up here. */
export const tankLids = (half: number): Vec3[] => [
  [-half + 0.72, FLOOR_Y[2] + 3.42, BACK + 0.62],
  [half - 1.62, FLOOR_Y[2] + 2.5, BACK + 0.62],
];

/** A plastic water tank with its ribs, standing up. The lid is a mesh of its own, because it flies. */
function tank(k: Kit, at: Vec3, radius: number, height: number, color: string, top: string): void {
  const ribs = 7;
  const profile: [number, number][] = [[0, 0], [radius * 0.96, 0]];
  for (let i = 0; i < ribs; i++) {
    const y = (i / ribs) * height;
    const step = height / ribs;
    profile.push([radius * 0.95, y + step * 0.12], [radius * 1.02, y + step * 0.3], [radius * 1.02, y + step * 0.7], [radius * 0.95, y + step * 0.88]);
  }
  profile.push([radius * 0.96, height], [radius * 0.78, height + radius * 0.24], [radius * 0.42, height + radius * 0.36], [radius * 0.42, height + radius * 0.46], [0, height + radius * 0.46]);
  k.spin(profile, { at, color, top }, 26);
  // The tap and its pipe.
  k.tube(0.025, 0.025, 0.16, { at: [at[0] + radius * 0.55, at[1] + 0.1, at[2] + radius * 0.92], turn: [Math.PI / 2, 0, 0], color: "#d9a441" }, 6);
  k.ball(0.04, { at: [at[0] + radius * 0.55, at[1] + 0.1, at[2] + radius * 0.92 + 0.08], color: "#e2475a" }, 6);
}

/** Four legs, a frame and a cross: what every tank in Amman stands on. */
function stand(k: Kit, x: number, y: number, z: number, w: number, h: number): void {
  const d = 0.72;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box([0.06, h, 0.06], { at: [x + (sx * w) / 2, y + h / 2, z + (sz * d) / 2], color: "#5b6070" });
  k.box([w + 0.12, 0.07, d + 0.12], { at: [x, y + h, z], color: "#767c8d" });
  const long = Math.hypot(w, h);
  for (const s of [-1, 1]) k.box([long, 0.035, 0.03], { at: [x, y + h / 2, z + d / 2 + 0.02], turn: [0, 0, s * Math.atan2(h, w)], color: "#6b7080" });
}

/** All of them look for the same channel. */
function dish(k: Kit, at: Vec3, size: number, pole: number, turn = -0.35, color = "#b9bfcc"): void {
  const [x, y, z] = at;
  k.tube(0.035, 0.035, pole, { at: [x, y + pole / 2, z], color: "#6b6f7c" }, 6);
  k.within({ at: [x, y + pole + size * 0.35, z + 0.08], turn: [1.05, 0, turn] }, () => {
    const bowl: [number, number][] = [[0, 0], [size * 0.5, 0.05], [size * 0.85, 0.16], [size, 0.27]];
    // Once from behind and once from inside: a spun shape only shows one side.
    k.spin(bowl, { color, top: "#d5dae6" }, 26);
    k.spin(bowl.map(([r, h]): [number, number] => [r, h + 0.012]).reverse(), { color: "#dfe4ee", top: "#ffffff" }, 26);
    k.add(new TorusGeometry(size, 0.022, 6, 28).rotateX(Math.PI / 2), { at: [0, 0.275, 0], color: "#9aa2b4" });
    for (const a of [0.5, 2.6, 4.7]) k.tube(0.011, 0.011, size * 1.05, { at: [Math.cos(a) * size * 0.42, 0.42 * size + 0.14, Math.sin(a) * size * 0.42], turn: [Math.sin(a) * -0.95, 0, Math.cos(a) * 0.95], color: "#6b6f7c" }, 4);
    k.tube(0.05, 0.05, 0.11, { at: [0, size * 0.78 + 0.1, 0], color: "#e2475a" }, 8);
  });
}

function roofTop(k: Kit, lit: Kit, half: number, front: number): void {
  const y = FLOOR_Y[2];
  k.box([half * 2 + 0.7, 0.02, front - BACK], { at: [0, y - 0.005, (front + BACK) / 2], color: "#cbb48c" });
  k.box([half * 2 + 0.7, 0.55, 0.22], { at: [0, y + 0.27, BACK - 0.05], color: "#d8c4a0", top: "#eadbb8" });
  for (const s of [-1, 1]) k.box([0.22, 0.55, FRONT - BACK], { at: [s * (half + 0.24), y + 0.27, (FRONT + BACK) / 2], color: "#d8c4a0", top: "#eadbb8" });
  // The little house on top of the stairs, with the big white tank everybody can see from the street.
  const stairs = -half + 0.72;
  k.box([1.5, 1.75, 1.1], { at: [stairs, y + 0.87, BACK + 0.6], color: "#cdb58a", top: "#ead9b4" });
  k.box([1.66, 0.1, 1.26], { at: [stairs, y + 1.78, BACK + 0.6], color: "#b8a27a", top: "#d8c4a0" });
  k.box([0.62, 1.25, 0.04], { at: [stairs + 0.22, y + 0.63, BACK + 1.16], color: "#2f6f94", top: "#4a93b8" });
  for (let i = 0; i < 3; i++) k.box([0.5, 0.03, 0.02], { at: [stairs + 0.22, y + 0.35 + i * 0.32, BACK + 1.19], color: "#235672" });
  k.ball(0.035, { at: [stairs + 0.45, y + 0.62, BACK + 1.2], color: "#f2c866" }, 6);
  lit.ball(0.07, { at: [stairs + 0.22, y + 1.47, BACK + 1.2], color: "#ffcf7a", top: "#fff0c4" }, 8);
  tank(k, [stairs, y + 1.86, BACK + 0.62], 0.56, 1.3, "#c3c9d6", "#ffffff");
  dish(k, [stairs - 0.5, y + 1.83, BACK + 1], 0.3, 0.3, 0.3);

  // A black one on a stand.
  const dark = half - 1.62;
  stand(k, dark, y, BACK + 0.62, 0.86, 0.98);
  tank(k, [dark, y + 1.02, BACK + 0.62], 0.48, 1.26, "#1d1b22", "#4a4754");
  k.box([0.5, 0.17, 0.02], { at: [dark, y + 1.72, BACK + 1.115], color: "#f1f4fa" });
  k.box([0.4, 0.05, 0.022], { at: [dark, y + 1.72, BACK + 1.118], color: "#3b7fc4" });
  // A lying one, white with blue, on its feet.
  const lying = half - 0.52;
  stand(k, lying, y, BACK + 0.6, 0.72, 0.5);
  k.within({ at: [lying, y + 0.98, BACK + 0.6], turn: [Math.PI / 2, 0, 0] }, () => {
    k.tube(0.4, 0.4, 0.9, { color: "#e4e8f2" }, 24);
    for (const at of [-0.4, -0.14, 0.14, 0.4]) k.tube(0.42, 0.42, 0.09, { at: [0, at, 0], color: at === -0.4 || at === 0.4 ? "#3b7fc4" : "#ffffff" }, 24);
    k.ball(0.36, { at: [0, 0.45, 0], scale: [1, 0.3, 1], color: "#ffffff" }, 18);
  });
  k.tube(0.13, 0.13, 0.08, { at: [lying, y + 1.42, BACK + 0.62], color: "#1f1a24" }, 14);
  dish(k, [lying + 0.1, y + 0.5, BACK + 0.05], 0.44, 1.35, -0.2);
  dish(k, [dark - 0.86, y + 0.5, BACK + 0.05], 0.62, 0.55, -0.45);
  // An old antenna that nobody ever took down.
  const mast = stairs + 1.02;
  k.tube(0.022, 0.022, 2.6, { at: [mast, y + 1.75, BACK], color: "#6b6f7c" }, 5);
  for (let i = 0; i < 5; i++) k.box([0.7 - i * 0.1, 0.022, 0.022], { at: [mast, y + 2.35 + i * 0.16, BACK + 0.02], color: "#8d95a8" });

  // Laundry, when there is room for it.
  const from = stairs + 1.2;
  const to = dark - 1.4;
  if (to - from > 0.7) {
    for (const x of [from, to]) k.tube(0.03, 0.03, 1.9, { at: [x, y + 0.95, BACK + 0.6], color: "#6b4226" }, 6);
    k.box([to - from, 0.015, 0.015], { at: [(from + to) / 2, y + 1.82, BACK + 0.6], color: "#efe6d2" });
    const cloth = ["#c4545a", "#f3e3c6", "#3d7f8c", "#f2b84b", "#5b9a68", "#8d69d8"];
    for (let x = from + 0.32, i = 0; x < to - 0.2; x += 0.52, i++) {
      k.box([0.36, 0.5 + (i % 2) * 0.16, 0.02], { at: [x, y + 1.55 - (i % 2) * 0.08, BACK + 0.6], turn: [0.08, 0, (i % 3) * 0.05 - 0.05], color: cloth[i % 6] });
      if (i % 2 === 0) for (const s of [-1, 1]) k.box([0.14, 0.17, 0.02], { at: [x + s * 0.21, y + 1.72, BACK + 0.6], turn: [0, 0, s * 0.5], color: cloth[i % 6] });
    }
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
    // Deep enough to hide whoever waits in it on the way to space.
    puff(x + random() * 0.3, FLOOR_Y[3] - 1.25, 0.5, 0.95);
  }
  for (let i = 0; i < 9; i++) puff((random() - 0.5) * 24, 12.4 + random() * 8, -7 - random() * 4, 1 + random() * 1.1, "#8f7fc4");
  // A balloon that got away from Wadi Rum.
  k.within({ at: [half * 1.2, 18.9, -6.5] }, () => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.ball(0.5, { at: [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], scale: [0.8, 2.5, 0.8], color: i % 2 ? "#e8743f" : "#f7d08a", top: i % 2 ? "#ff9a5c" : "#fff0c8" }, 10);
    }
    k.soft([0.5, 0.36, 0.5], { at: [0, -1.75, 0], color: "#8f6433" }, 0.06);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.tube(0.012, 0.012, 0.7, { at: [sx * 0.26, -1.3, sz * 0.26], turn: [sz * 0.12, 0, -sx * 0.12], color: "#5a3c20" }, 4);
  });

  // Space.
  for (let i = 0; i < 380; i++) {
    const y = 18 + random() ** 0.9 * 30;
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
  livingRoom(solid, lit, half);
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
