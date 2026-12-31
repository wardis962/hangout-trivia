import { ExtrudeGeometry, SphereGeometry, type BufferGeometry } from "three";
import type { Facing, Furniture } from "@/shared/lobby";
import { brazier, chess, coffeeTray, lantern, majlis, stool } from "./jordan";
import { roundedRect, seeded, type Kit, type Vec3 } from "./kit";
import { BRASS, CREAM, DARK_OAK, FEET, HONEY, OAK, SADU } from "./palette";

const BOOKS = ["#c4545a", "#3d7f8c", "#5b9a68", "#e0a83a", "#7a5aa8", "#e8dcc0", "#d9774a", "#34506e"];

/** For pieces drawn facing +x, and for those drawn facing the viewer. */
const FROM_SIDE: Record<Facing, number> = { right: 0, up: Math.PI / 2, left: Math.PI, down: -Math.PI / 2 };
const FROM_FRONT: Record<Facing, number> = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };

/** Rounded tabletop lying flat, its top at y = 0. */
function slab(w: number, d: number, h: number, r: number): BufferGeometry {
  const bevel = Math.min(0.035, h / 3);
  return new ExtrudeGeometry(roundedRect(w - bevel * 2, d - bevel * 2, r), {
    depth: h - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  })
    .rotateX(-Math.PI / 2)
    .translate(0, bevel - h, 0);
}

/** Grows along +y from its base and curls toward +z. */
function leaf(sides: number, rings: number): BufferGeometry {
  const geo = new SphereGeometry(1, sides, rings);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const up = (pos.getY(i) + 1) / 2;
    pos.setXYZ(i, pos.getX(i) * 0.24 * (1.2 - up * 0.5), up, pos.getZ(i) * 0.04 + up * up * 0.35);
  }
  geo.computeVertexNormals();
  return geo;
}
const LEAF = leaf(8, 7);
/** For trees that need a hundred of them. */
const SMALL_LEAF = leaf(5, 3);

function mug(k: Kit, at: Vec3, color: string, turn: number): void {
  k.within({ at, turn: [0, turn, 0] }, () => {
    k.tube(0.13, 0.115, 0.22, { at: [0, 0.11, 0], color }, 16);
    k.disc(0.11, { at: [0, 0.223, 0], turn: [-Math.PI / 2, 0, 0], color: "#5a3018" }, 16);
    k.ring(0.12, 0.018, { at: [0, 0.22, 0], turn: [Math.PI / 2, 0, 0], color: CREAM }, 16);
    k.ring(0.07, 0.022, { at: [0.15, 0.11, 0], color }, 12);
  });
}

/** A row of books standing between x0 and x1, some leaning, some with a gold band. */
function bookRow(k: Kit, random: () => number, x0: number, x1: number, y: number, z: number, tallest: number): void {
  let x = x0;
  let previous = -1;
  while (x < x1 - 0.06) {
    const w = 0.07 + random() * 0.07;
    if (x + w > x1) break;
    const h = tallest * (0.68 + random() * 0.32);
    let c = Math.floor(random() * BOOKS.length);
    if (c === previous) c = (c + 1) % BOOKS.length;
    previous = c;
    const lean = random() < 0.12 ? 0.16 : 0;
    k.within({ at: [x + w / 2 + lean * h * 0.5, y, z], turn: [0, 0, -lean] }, () => {
      k.box([w - 0.008, h, 0.26], { at: [0, h / 2, 0], color: BOOKS[c] });
      if (random() < 0.45) k.box([w - 0.004, 0.022, 0.262], { at: [0, h * 0.78, 0.002], color: "#f0d79a" });
    });
    x += w + lean * h;
  }
}

function bookStack(k: Kit, random: () => number, at: Vec3, count: number): void {
  for (let i = 0; i < count; i++) {
    k.soft([0.36 - i * 0.03, 0.07, 0.25], { at: [at[0], at[1] + 0.035 + i * 0.07, at[2]], turn: [0, (random() - 0.5) * 0.5, 0], color: BOOKS[(i * 3 + 1) % BOOKS.length] }, 0.015, 1);
  }
}

function bookshelf(k: Kit, item: Furniture): void {
  const random = seeded(136);
  const w = item.halfW * 2;
  const front = item.halfH;
  const H = 1.95;
  k.box([w, H, 0.06], { at: [0, H / 2, -front + 0.03], color: "#54331f" });
  for (const s of [-1, 1]) k.soft([0.09, H, item.halfH * 2], { at: [s * (item.halfW - 0.045), H / 2, 0], color: OAK }, 0.025, 1);
  for (const y of [0.1, 0.7, 1.3]) k.soft([w - 0.1, 0.07, item.halfH * 2 - 0.02], { at: [0, y, 0], color: HONEY }, 0.02, 1);
  k.soft([w + 0.14, 0.1, item.halfH * 2 + 0.1], { at: [0, H, 0.02], color: OAK }, 0.035);
  const left = -item.halfW + 0.12;
  const right = item.halfW - 0.12;
  const z = front - 0.19;
  bookRow(k, random, left, right - 0.55, 0.135, z, 0.46);
  bookStack(k, random, [right - 0.28, 0.135, z], 4);
  bookRow(k, random, left + 0.55, right, 0.735, z, 0.46);
  k.ball(0.17, { at: [left + 0.26, 0.98, z], color: "#3d8fa8" }, 14);
  k.ring(0.2, 0.014, { at: [left + 0.26, 0.98, z], turn: [0, 0.4, 0.3], color: BRASS }, 18);
  k.tube(0.03, 0.12, 0.08, { at: [left + 0.26, 0.775, z], color: BRASS }, 12);
  bookRow(k, random, left, right, 1.335, z, 0.46);
  // On top, where the camera looks straight at it.
  bookStack(k, random, [-0.65, H + 0.05, 0.05], 3);
  k.within({ at: [0.55, H + 0.05, 0.02] }, () => {
    k.spin([[0, 0], [0.13, 0], [0.18, 0.12], [0.15, 0.24], [0.17, 0.27]], { color: "#e0a83a" });
    for (let i = 0; i < 8; i++) {
      k.add(LEAF, { at: [0, 0.22, 0], turn: [0.7 + (i % 3) * 0.25, (i / 8) * Math.PI * 2, 0], scale: [0.45, 0.42, 0.5], color: "#357a4c", top: "#7cc47a" });
    }
  });
}

function fireplace(k: Kit, lit: Kit, item: Furniture): void {
  const random = seeded(31);
  const STONES = ["#a39a92", "#8f867f", "#b5aaa0", "#998b80", "#857c78"];
  const stone = (size: Vec3, at: Vec3, tilt = 0): void =>
    k.soft(size, { at, turn: [0, 0, tilt], color: STONES[Math.floor(random() * STONES.length)] }, 0.06);
  const front = item.halfH - 0.12;
  // Mortar behind the stones, and a sooty opening.
  for (const s of [-1, 1]) k.box([0.72, 1.6, 0.9], { at: [s * 1.12, 0.8, front - 0.52], color: "#5d534d" });
  k.box([2.9, 0.4, 0.9], { at: [0, 1.42, front - 0.52], color: "#5d534d" });
  k.box([1.6, 1.4, 0.06], { at: [0, 0.7, -0.4], color: "#1d110d", top: "#2c1a14" });
  k.box([1.55, 0.03, 0.9], { at: [0, 0.16, 0], color: "#2c1a14" });
  // Pillars, laid in uneven courses.
  for (const s of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const y = 0.29 + row * 0.27;
      const split = row % 2 ? 0.42 : 0.26;
      stone([split - 0.02, 0.25, 0.2], [s * (0.77 + split / 2), y, front]);
      stone([0.68 - split, 0.25, 0.2], [s * (0.77 + split + (0.7 - split) / 2), y, front + 0.01]);
    }
  }
  // Arch.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * ((i + 0.5) / 9);
    stone([0.24, 0.3, 0.24], [Math.cos(a) * 0.86, 0.66 + Math.sin(a) * 0.76, front + 0.03], a - Math.PI / 2);
  }
  for (const s of [-1, 1]) stone([0.42, 0.26, 0.2], [s * 1.0, 1.52, front - 0.01]);
  // Hearth, mantel and chimney.
  for (let i = 0; i < 5; i++) stone([0.63, 0.15, 0.62], [-1.28 + i * 0.64, 0.075, item.halfH - 0.12]);
  k.soft([3.35, 0.17, 1.0], { at: [0, 1.74, -0.02], color: OAK, top: HONEY }, 0.05);
  for (const s of [-1, 1]) k.soft([0.2, 0.26, 0.5], { at: [s * 1.3, 1.56, 0.12], color: DARK_OAK }, 0.05);
  k.box([2.0, 1.0, 0.5], { at: [0, 2.32, -0.35], color: "#5d534d" });
  for (let row = 0; row < 4; row++) {
    let x = -1;
    while (x < 0.95) {
      const w = Math.min(0.3 + random() * 0.25, 1 - x);
      stone([w - 0.02, 0.23, 0.14], [x + w / 2, 1.95 + row * 0.25, -0.09]);
      x += w;
    }
  }
  // Logs.
  for (const [x, y, z, tilt] of [[-0.05, 0.25, 0.28, 0.12], [0.08, 0.25, 0.05, -0.18], [0, 0.4, 0.17, 0.5]]) {
    k.tube(0.09, 0.09, 0.95, { at: [x, y, z], turn: [0, tilt, Math.PI / 2], color: "#54331f" }, 9);
  }
  // On the mantel: candles, a clock and a small plant.
  for (const [x, h] of [[-1.35, 0.3], [-1.14, 0.2], [1.3, 0.26]]) {
    k.tube(0.1, 0.11, 0.03, { at: [x, 1.84, 0.2], color: BRASS }, 12);
    k.tube(0.06, 0.06, h, { at: [x, 1.85 + h / 2, 0.2], color: "#fff3dc" }, 10);
    lit.ball(0.04, { at: [x, 1.92 + h, 0.2], scale: [0.8, 1.9, 0.8], color: "#ff9a3c", top: "#fff0b8" }, 8);
  }
  k.soft([0.42, 0.42, 0.16], { at: [0, 2.03, 0.18], color: DARK_OAK }, 0.09);
  k.disc(0.16, { at: [0, 2.04, 0.265], color: CREAM });
  k.box([0.02, 0.11, 0.01], { at: [0, 2.09, 0.27], color: "#3a241a" });
  k.box([0.08, 0.02, 0.01], { at: [0.035, 2.04, 0.27], color: "#3a241a" });
  k.within({ at: [0.75, 1.83, 0.18] }, () => {
    k.tube(0.12, 0.09, 0.15, { at: [0, 0.075, 0], color: "#3d7f8c" }, 12);
    for (let i = 0; i < 6; i++) k.add(LEAF, { at: [0, 0.13, 0], turn: [0.6, i * 1.05, 0], scale: [0.35, 0.28, 0.35], color: "#357a4c", top: "#8fd08a" });
  });
}

function seatFeet(k: Kit, x: number, z: number): void {
  for (const [sx, sz] of FEET) k.tube(0.06, 0.04, 0.16, { at: [sx * x, 0.08, sz * z], color: DARK_OAK }, 8);
}

/** Drawn facing +x. */
function sofa(k: Kit, item: Furniture): void {
  const half = Math.max(item.halfW, item.halfH);
  const BODY = "#c2524e";
  const SEAT = "#dc6e62";
  k.within({ turn: [0, FROM_SIDE[item.facing ?? "right"], 0] }, () => {
    const long = half * 2;
    seatFeet(k, 0.52, half - 0.25);
    k.soft([1.3, 0.34, long - 0.1], { at: [0, 0.32, 0], color: BODY }, 0.1);
    k.soft([0.4, 0.98, long - 0.06], { at: [-0.47, 0.64, 0], color: BODY }, 0.18, 2);
    for (const s of [-1, 1]) {
      const z = s * (half - 0.22);
      k.soft([1.24, 0.5, 0.36], { at: [0.03, 0.45, z], color: BODY }, 0.12);
      k.tube(0.2, 0.2, 1.24, { at: [0.03, 0.72, z], turn: [0, 0, Math.PI / 2], color: "#cc5b55" }, 16);
      k.disc(0.12, { at: [0.655, 0.72, z], turn: [0, Math.PI / 2, 0], color: SEAT }, 14);
      k.soft([0.92, 0.26, 1.36], { at: [0.16, 0.58, s * 0.69], color: SEAT }, 0.11, 2);
      k.soft([0.3, 0.62, 1.28], { at: [-0.2, 0.93, s * 0.69], turn: [0, 0, 0.16], color: SEAT }, 0.14, 2);
    }
    k.soft([0.2, 0.5, 0.5], { at: [0.02, 0.93, -1.08], turn: [0.2, 0.3, 0.35], color: "#f2b84b" }, 0.1, 2);
    k.soft([0.2, 0.46, 0.46], { at: [0.06, 0.91, 1.12], turn: [-0.25, -0.3, 0.35], color: "#3d8480" }, 0.1, 2);
    // Buttons and piping on the back, which is what you see when it faces the TV.
    for (const s of [-1, 1]) {
      k.soft([0.05, 0.5, long / 2 - 0.34], { at: [-0.665, 0.62, s * (long / 4 - 0.02)], color: "#cc5b55" }, 0.02);
      for (const dz of [-0.36, 0.36]) k.ball(0.035, { at: [-0.695, 0.68, s * (long / 4 - 0.02) + dz], color: "#8f3338" }, 8);
    }
    // Knitted blanket thrown over the back.
    for (let i = 0; i < 6; i++) {
      const z = 0.5 + i * 0.12;
      const color = i % 2 ? "#8fb8b0" : CREAM;
      k.soft([0.5, 0.06, 0.13], { at: [-0.46, 1.14, z], color }, 0.025);
      k.soft([0.06, 0.62 - (i % 3) * 0.03, 0.13], { at: [-0.7, 0.85, z], turn: [0, 0, 0.03], color }, 0.025);
      k.soft([0.05, 0.4, 0.13], { at: [-0.21, 1.0, z], turn: [0, 0, 0.2], color }, 0.02);
    }
  });
}

function armchair(k: Kit, item: Furniture): void {
  const BODY = "#37766e";
  const SEAT = "#4f968b";
  // Not quite square to the room, so you see the seat and not only the side.
  k.within({ turn: [0, FROM_FRONT[item.facing ?? "down"] * 0.73, 0] }, () => {
    seatFeet(k, 0.42, 0.4);
    k.soft([1.06, 0.32, 1.0], { at: [0, 0.32, 0], color: BODY }, 0.1);
    k.soft([1.04, 1.02, 0.34], { at: [0, 0.72, -0.4], turn: [-0.08, 0, 0], color: BODY }, 0.16, 2);
    for (const s of [-1, 1]) {
      k.soft([0.25, 0.46, 0.94], { at: [s * 0.44, 0.45, 0.04], color: BODY }, 0.1);
      k.tube(0.14, 0.14, 0.94, { at: [s * 0.44, 0.68, 0.04], turn: [Math.PI / 2, 0, 0], color: "#418278" }, 14);
      k.disc(0.085, { at: [s * 0.44, 0.68, 0.515], color: SEAT }, 12);
      for (const y of [0.85, 1.05]) k.ball(0.03, { at: [s * 0.17, y, -0.225 - (y - 0.7) * 0.08], color: BRASS }, 8);
    }
    k.soft([0.64, 0.24, 0.82], { at: [0, 0.56, 0.09], color: SEAT }, 0.1, 2);
    k.soft([0.44, 0.42, 0.17], { at: [0.08, 0.86, -0.1], turn: [-0.3, 0, 0.12], color: "#f2b84b" }, 0.08, 2);
  });
}

function lamp(k: Kit, lit: Kit): void {
  k.spin([[0, 0], [0.26, 0], [0.26, 0.04], [0.12, 0.09], [0.045, 0.16], [0.035, 0.5], [0.06, 0.55], [0.035, 0.6], [0.03, 1.7]], { color: BRASS });
  lit.tube(0.22, 0.42, 0.48, { at: [0, 1.85, 0], color: "#ffd993", top: "#e79a4b" }, 22, true);
  lit.disc(0.22, { at: [0, 2.05, 0], turn: [-Math.PI / 2, 0, 0], color: "#fff0c4" });
  k.ring(0.42, 0.02, { at: [0, 1.61, 0], turn: [Math.PI / 2, 0, 0], color: "#c4545a" }, 24);
  k.ring(0.22, 0.018, { at: [0, 2.09, 0], turn: [Math.PI / 2, 0, 0], color: "#c4545a" }, 20);
}

function table(k: Kit): void {
  k.add(slab(3.2, 2, 0.14, 0.4), { at: [0, 0.825, 0], color: OAK });
  k.add(slab(2.9, 1.7, 0.02, 0.3), { at: [0, 0.832, 0], color: HONEY });
  k.add(slab(2.6, 1.4, 0.07, 0.25), { at: [0, 0.3, 0], color: DARK_OAK });
  for (const [sx, sz] of FEET) {
    k.spin([[0, 0], [0.07, 0], [0.09, 0.08], [0.05, 0.16], [0.1, 0.3], [0.1, 0.38], [0.055, 0.46], [0.11, 0.62], [0.11, 0.7]], { at: [sx * 1.25, 0, sz * 0.68], color: OAK }, 12);
  }
  const top = 0.832;
  mug(k, [-1.2, top, -0.45], "#e0a83a", 2.6);
  mug(k, [1.22, top, 0.42], "#3d8fa8", 0.4);
  // Popcorn.
  k.spin([[0, 0], [0.12, 0], [0.24, 0.16], [0.26, 0.17]], { at: [1.12, top, -0.42], color: "#c4545a" });
  k.ring(0.26, 0.03, { at: [1.12, top + 0.17, -0.42], turn: [Math.PI / 2, 0, 0], color: "#c4545a" }, 20);
  const random = seeded(5);
  for (let i = 0; i < 22; i++) {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 0.17;
    k.ball(0.045 + random() * 0.02, { at: [1.12 + Math.cos(a) * r, top + 0.16 + (0.18 - r) * 0.4, -0.42 + Math.sin(a) * r], color: i % 3 ? "#fff3d0" : "#f6d98a" }, 5);
  }
  // Cookies.
  k.tube(0.27, 0.2, 0.035, { at: [-1.1, top + 0.018, 0.4], color: CREAM }, 22);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    const at: Vec3 = i === 4 ? [-1.1, top + 0.085, 0.4] : [-1.1 + Math.cos(a) * 0.12, top + 0.05, 0.4 + Math.sin(a) * 0.12];
    k.tube(0.085, 0.09, 0.035, { at, color: "#c98d4e" }, 12);
    for (let c = 0; c < 3; c++) k.ball(0.014, { at: [at[0] + Math.cos(c * 2.1) * 0.045, at[1] + 0.018, at[2] + Math.sin(c * 2.1) * 0.045], color: "#4a2816" }, 5);
  }
}

/** The brass tray the coffee stands on. */
function trayBase(k: Kit): void {
  const brass = { color: "#a86f1d", top: "#f0c25a" };
  k.spin([[0, 0], [0.66, 0], [0.74, 0.03], [0.79, 0.085], [0.77, 0.085], [0.72, 0.045], [0, 0.04]], { at: [0, 0.835, 0], ...brass }, 40);
  k.ring(0.78, 0.018, { at: [0, 0.92, 0], turn: [Math.PI / 2, 0, 0], color: "#ffd873" }, 40);
  for (const r of [0.36, 0.44]) k.ring(r, 0.008, { at: [0, 0.877, 0], turn: [Math.PI / 2, 0, 0], color: "#8a5a17" }, 36);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    k.box([0.045, 0.008, 0.045], { at: [Math.sin(a) * 0.4, 0.878, Math.cos(a) * 0.4], turn: [0, a + Math.PI / 4, 0], color: "#8a5a17" });
  }
}

function wardrobe(k: Kit, item: Furniture): void {
  const w = item.halfW * 2;
  const d = item.halfH * 2;
  k.box([w - 0.1, 2.0, 0.06], { at: [0, 1.05, -item.halfH + 0.03], color: "#54331f" });
  for (const s of [-1, 1]) k.soft([0.1, 2.0, d - 0.06], { at: [s * (item.halfW - 0.05), 1.05, -0.03], color: OAK }, 0.03, 1);
  k.soft([w, 0.16, d - 0.06], { at: [0, 0.14, -0.03], color: DARK_OAK }, 0.04);
  k.soft([w + 0.16, 0.13, d + 0.12], { at: [0, 2.1, 0], color: OAK, top: HONEY }, 0.05);
  k.tube(0.02, 0.02, w - 0.2, { at: [0, 1.78, -0.05], turn: [0, 0, Math.PI / 2], color: BRASS }, 6);
  ["#c4545a", "#4f7cff", "#5b9a68", "#f2b84b", "#9b5de5", "#f3e3c6"].forEach((color, i) => {
    const x = -0.95 + i * 0.38;
    k.soft([0.28, 0.78 + (i % 2) * 0.14, 0.2], { at: [x, 1.3 - (i % 2) * 0.07, 0], color }, 0.07);
    for (const s of [-1, 1]) k.soft([0.1, 0.42, 0.14], { at: [x + s * 0.15, 1.45, 0], turn: [0, 0, s * 0.18], color }, 0.045, 1);
  });
  for (const [x, color] of [[-0.75, "#c4545a"], [-0.45, "#c4545a"], [0.35, "#3d7f8c"], [0.65, "#3d7f8c"]] as const) {
    k.soft([0.2, 0.14, 0.32], { at: [x, 0.29, 0.1], color }, 0.06);
  }
  // Suitcase and hat box on top.
  k.soft([0.95, 0.34, 0.6], { at: [-0.55, 2.34, -0.05], color: "#a8623a" }, 0.08);
  for (const x of [-0.8, -0.3]) k.soft([0.08, 0.36, 0.62], { at: [x, 2.34, -0.05], color: "#6b3f26" }, 0.03, 1);
  k.tube(0.3, 0.3, 0.3, { at: [0.6, 2.31, -0.05], color: "#8d69d8" }, 24);
  k.tube(0.33, 0.33, 0.09, { at: [0.6, 2.48, -0.05], color: CREAM }, 24);
}

/** A retro set, because this is that kind of living room. */
function tv(k: Kit, lit: Kit, item: Furniture): void {
  const w = item.halfW * 2;
  for (const [sx, sz] of FEET) k.tube(0.05, 0.035, 0.2, { at: [sx * 1.25, 0.1, sz * 0.35], color: DARK_OAK }, 8);
  k.soft([w, 0.5, item.halfH * 2], { at: [0, 0.43, 0], color: OAK, top: HONEY }, 0.07);
  for (const x of [-0.98, 0, 0.98]) {
    k.soft([0.88, 0.34, 0.04], { at: [x, 0.42, item.halfH], color: HONEY }, 0.02, 1);
    k.ball(0.035, { at: [x, 0.42, item.halfH + 0.04], color: BRASS }, 8);
  }
  k.soft([1.75, 1.1, 0.7], { at: [-0.2, 1.27, -0.05], color: "#d9774a" }, 0.16, 2);
  k.soft([1.2, 0.86, 0.06], { at: [-0.38, 1.28, 0.3], color: "#3a241a" }, 0.03);
  lit.poly([[-0.52, -0.35], [0.52, -0.35], [0.52, 0.35], [-0.52, 0.35]], { at: [-0.38, 1.28, 0.34], color: "#2f8fa8", top: "#8fe3e0" });
  // A paused game: ground, a hill and a hero.
  lit.poly([[-0.52, -0.35], [0.52, -0.35], [0.52, -0.2], [-0.52, -0.2]], { at: [-0.38, 1.28, 0.343], color: "#5b9a68" });
  lit.disc(0.2, { at: [-0.12, 1.08, 0.342], scale: [1, 0.8, 1], color: "#7cc47a" });
  lit.disc(0.07, { at: [-0.62, 1.15, 0.345], color: "#ffb347" }, 12);
  lit.disc(0.05, { at: [-0.05, 1.47, 0.345], color: "#fff6d8" }, 12);
  for (const y of [1.5, 1.28]) k.tube(0.07, 0.07, 0.05, { at: [0.48, y, 0.31], turn: [Math.PI / 2, 0, 0], color: CREAM }, 14);
  for (let i = 0; i < 3; i++) k.box([0.2, 0.02, 0.02], { at: [0.48, 1.08 - i * 0.05, 0.3], color: "#7a3a22" });
  for (const s of [-1, 1]) {
    k.tube(0.012, 0.012, 0.6, { at: [-0.2 + s * 0.17, 2.06, -0.05], turn: [0, 0, -s * 0.55], color: "#c9c4bb" }, 5);
    k.ball(0.035, { at: [-0.2 + s * 0.33, 2.32, -0.05], color: "#c4545a" }, 8);
  }
  bookStack(k, seeded(9), [1.12, 0.68, 0.05], 3);
}

function plant(k: Kit, item: Furniture): void {
  const random = seeded(40);
  if (item.plant === "monstera") {
    // Big floppy leaves in a woven basket.
    for (let i = 0; i < 6; i++) {
      k.ring(0.29 + Math.sin((i / 5) * Math.PI) * 0.06, 0.05, { at: [0, 0.06 + i * 0.085, 0], turn: [Math.PI / 2, 0, 0], color: i % 2 ? "#c99a5e" : "#b5854b" }, 18);
    }
    k.tube(0.3, 0.3, 0.04, { at: [0, 0.48, 0], color: "#4a2b18" });
    for (let i = 0; i < 13; i++) {
      const low = i < 7;
      const reach = low ? 1.05 : 0.5;
      k.add(LEAF, {
        at: [0, 0.48, 0],
        turn: [reach + random() * 0.25, i * (low ? 0.9 : 1.05) + random() * 0.3, 0],
        scale: [1.05, 0.75 + random() * 0.25, 0.9],
        color: "#2a6b45",
        top: low ? "#4fa565" : "#8fd08a",
      });
    }
  } else if (item.plant === "snake") {
    // Snake plant: tall striped blades.
    k.tube(0.36, 0.27, 0.5, { at: [0, 0.25, 0], color: "#ecd2a0" }, 20);
    k.tube(0.38, 0.38, 0.09, { at: [0, 0.5, 0], color: "#3d8480" }, 20);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const r = 0.05 + (i / 12) * 0.2;
      k.add(LEAF, {
        at: [Math.cos(a) * r, 0.5, Math.sin(a) * r],
        turn: [0.05 + r * 0.9, Math.PI / 2 - a, 0],
        scale: [0.42, 1.15 - r * 1.6 + random() * 0.2, 0.3],
        color: "#2f7a52",
        top: "#cfe08a",
      });
    }
  } else {
    // Little tree with a round, leafy crown.
    k.tube(0.36, 0.26, 0.5, { at: [0, 0.25, 0], color: "#c4664a" }, 20);
    k.tube(0.4, 0.38, 0.1, { at: [0, 0.5, 0], color: "#d67c5c" }, 20);
    k.tube(0.05, 0.07, 0.8, { at: [0, 0.85, 0], turn: [0, 0, 0.06], color: "#6b4226" }, 8);
    for (let i = 0; i < 46; i++) {
      const y = 1 - (i / 45) * 1.5;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * 2.4;
      k.add(LEAF, {
        at: [Math.cos(a) * r * 0.36, 1.45 + y * 0.34, Math.sin(a) * r * 0.36],
        turn: [Math.acos(Math.max(-1, Math.min(1, y))) * 0.9, Math.PI / 2 - a, 0],
        scale: [0.62, 0.34, 0.4],
        color: "#2f7a4c",
        top: i % 3 ? "#5fb36a" : "#93d487",
      });
    }
  }
}

/** Under the window: a place to sit and look at Amman. */
function bench(k: Kit, item: Furniture): void {
  const w = item.halfW * 2;
  const d = item.halfH * 2;
  k.soft([w, 0.36, d - 0.06], { at: [0, 0.2, 0], color: OAK }, 0.04);
  for (const x of [-0.72, 0, 0.72]) {
    k.soft([0.64, 0.24, 0.03], { at: [x, 0.2, d / 2 - 0.02], color: HONEY }, 0.015);
    k.ball(0.025, { at: [x, 0.27, d / 2 + 0.01], color: BRASS }, 8);
  }
  k.soft([w - 0.06, 0.16, d - 0.1], { at: [0, 0.45, 0], color: "#4f968b" }, 0.07, 2);
  k.soft([0.44, 0.42, 0.18], { at: [-0.82, 0.7, -0.16], turn: [-0.25, 0.12, 0.08], color: "#f2b84b" }, 0.08, 2);
  k.soft([0.36, 0.34, 0.16], { at: [-0.5, 0.66, -0.02], turn: [-0.4, -0.2, -0.15], color: SADU.red }, 0.07, 2);
  bookStack(k, seeded(14), [0.78, 0.53, 0.05], 2);
}

const FRUIT = ["#e2574c", "#f2a93b"];

/** Round table with a reading glass of tea. */
function sideTable(k: Kit, item: Furniture): void {
  k.spin([[0, 0], [0.18, 0], [0.16, 0.04], [0.04, 0.08], [0.035, 0.52]], { color: DARK_OAK }, 14);
  k.tube(item.halfW, item.halfW, 0.05, { at: [0, 0.54, 0], color: OAK, top: HONEY }, 22);
  mug(k, [-0.08, 0.565, 0.06], "#c4545a", 2.4);
  FRUIT.forEach((color, i) => k.ball(0.06, { at: [0.1 + i * 0.02, 0.62, -0.08 + i * 0.12], color }, 9));
}

function beanbag(k: Kit): void {
  const DEEP = "#6a47b5";
  const SOFT = "#a98be6";
  k.ball(0.6, { at: [0, 0.2, 0.04], scale: [1.02, 0.42, 0.92], color: DEEP, top: SOFT }, 22);
  // Slumped back, dented where somebody sat.
  k.within({ at: [0, 0.42, -0.2], turn: [-0.3, 0, 0] }, () => k.ball(0.46, { scale: [1.12, 0.86, 0.62], color: DEEP, top: "#b99bf0" }, 20));
  for (const s of [-1, 0, 1]) k.within({ at: [0, 0.42, -0.2], turn: [-0.3, s * 0.62, 0] }, () => k.ring(0.4, 0.012, { turn: [0, Math.PI / 2, 0], scale: [0.72, 1, 1], color: "#5b3b9e" }, 26));
}

/** Cabinet, frame and what grows on the sand. The fish swim in moving.tsx. */
function aquarium(k: Kit, lit: Kit, item: Furniture): void {
  const w = item.halfW * 2;
  const d = item.halfH * 2;
  k.soft([w, 0.55, d], { at: [0, 0.29, 0], color: "#34506e", top: "#4a6c8f" }, 0.04);
  for (const s of [-1, 1]) {
    k.soft([w / 2 - 0.1, 0.4, 0.03], { at: [(s * w) / 4, 0.29, d / 2], color: "#5b7fa4" }, 0.015);
    k.ball(0.03, { at: [s * 0.09, 0.33, d / 2 + 0.03], color: BRASS }, 8);
  }
  const low = AQUARIUM.floor;
  const high = low + AQUARIUM.height;
  const back = AQUARIUM.back;
  k.soft([w + 0.04, 0.07, d + 0.02], { at: [0, low - 0.03, 0], color: "#22303f" }, 0.02);
  // The lid only covers the back half, so the camera above can look in.
  k.soft([w + 0.04, 0.09, 0.44], { at: [0, high + 0.04, back - 0.16], color: "#22303f", top: "#3d556e" }, 0.03);
  for (const s of [-1, 1]) {
    k.box([0.035, AQUARIUM.height, 0.035], { at: [s * (w / 2 - 0.02), low + AQUARIUM.height / 2, d / 2 - 0.02], color: "#22303f" });
    lit.poly([[-0.24, 0], [0.24, 0], [0.24, AQUARIUM.height], [-0.24, AQUARIUM.height]], { at: [s * (w / 2 - 0.03), low, 0.18], turn: [0, (-s * Math.PI) / 2, 0], color: "#1d6fa0", top: "#58c8dc" });
  }
  k.box([w, 0.03, 0.03], { at: [0, high, d / 2 - 0.02], color: "#22303f" });
  lit.poly([[-w / 2 + 0.03, 0], [w / 2 - 0.03, 0], [w / 2 - 0.03, AQUARIUM.height], [-w / 2 + 0.03, AQUARIUM.height]], { at: [0, low, back], color: "#1a5f94", top: "#6fdcea" });
  // Red Sea reef: sand, corals, a rock with a hole, weed.
  k.box([w - 0.02, AQUARIUM.height, 0.36], { at: [0, low + AQUARIUM.height / 2, back - 0.19], color: "#22303f" });
  lit.box([w - 0.06, 0.05, 0.46], { at: [0, low + 0.025, 0.18], color: "#8f7440", top: "#c79f5c" });
  const branch = (x: number, z: number, color: string, top: string, size: number): void => {
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.36;
      lit.tube(0.016 * size, 0.03 * size, 0.3 * size, { at: [x + Math.sin(a) * 0.13 * size, low + 0.06 + Math.cos(a) * 0.15 * size, z + (i % 2) * 0.03], turn: [0, 0, -a], color, top }, 6);
    }
  };
  branch(-0.62, 0.06, "#e0466a", "#ff9ab0", 1.1);
  branch(0.3, 0.2, "#ff8a3c", "#ffd08a", 0.7);
  for (const [x, z, r, color] of [[0.64, 0.12, 0.17, "#8d69d8"], [0.44, 0.04, 0.12, "#a98be6"], [-0.3, 0.26, 0.07, "#ffd166"]] as const) {
    lit.ball(r, { at: [x, low + 0.05, z], scale: [1.1, 0.85, 1], color, top: "#e6d6ff" }, 10);
  }
  for (let i = 0; i < 5; i++) lit.add(LEAF, { at: [-0.12 + i * 0.05, low + 0.05, 0.0 + (i % 2) * 0.05], turn: [0, i, (i - 2) * 0.1], scale: [0.16, 0.34 + (i % 3) * 0.09, 0.3], color: "#1f7a4d", top: "#8fe08a" });
}
/** Inside of the tank, for the fish. */
export const AQUARIUM = { floor: 0.63, height: 0.8, back: -0.06 };

/** Old and twisted, with silvery leaves and olives. */
function olive(k: Kit): void {
  k.spin([[0, 0], [0.28, 0], [0.36, 0.2], [0.33, 0.42], [0.26, 0.5], [0.3, 0.54], [0.24, 0.5]], { color: "#b9704a", top: "#d99a6c" }, 18);
  for (const [x, y, a, l, r] of [[0, 0.68, 0.12, 0.42, 0.07], [-0.08, 0.98, 0.45, 0.36, 0.045], [0.08, 0.98, -0.5, 0.36, 0.04]]) {
    k.tube(r * 0.75, r, l, { at: [x, y, 0], turn: [0, 0, a], color: "#6e5a48" }, 7);
  }
  const random = seeded(61);
  for (const [cx, cy, cz, r] of [[-0.18, 1.22, 0, 0.34], [0.22, 1.26, 0.03, 0.32], [0.02, 1.45, -0.05, 0.3]]) {
    k.ball(r * 0.72, { at: [cx, cy, cz], color: "#4f6b4a" }, 8);
    for (let i = 0; i < 34; i++) {
      const y = 1 - (i / 33) * 1.8;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * 2.4;
      k.add(SMALL_LEAF, { at: [cx + Math.cos(a) * ring * r * 0.7, cy + y * r * 0.7, cz + Math.sin(a) * ring * r * 0.7], turn: [Math.acos(Math.max(-1, y)) * 0.9, Math.PI / 2 - a, random() - 0.5], scale: [0.3, 0.24, 0.3], color: "#5d7d55", top: i % 3 ? "#a3b98a" : "#c9d6b4" });
      if (i % 6 === 1) k.ball(0.032, { at: [cx + Math.cos(a) * ring * r, cy + y * r * 0.9, cz + Math.sin(a) * ring * r], color: "#3c3a2a" }, 6);
    }
  }
}

/** Adds one piece inside its collision rectangle. `lit` takes the parts that shine on their own. */
export function addFurniture(k: Kit, lit: Kit, item: Furniture): void {
  k.within({ at: [item.x, 0, item.y] }, () =>
    lit.within({ at: [item.x, 0, item.y] }, () => {
      switch (item.kind) {
        case "bookshelf":
          return bookshelf(k, item);
        case "fireplace":
          return fireplace(k, lit, item);
        case "sofa":
          return sofa(k, item);
        case "armchair":
          return armchair(k, item);
        case "lamp":
          return lamp(k, lit);
        case "table":
          table(k);
          return trayBase(k);
        case "wardrobe":
          return wardrobe(k, item);
        case "tv":
          return tv(k, lit, item);
        case "plant":
          return item.plant === "olive" ? olive(k) : plant(k, item);
        case "bench":
          return bench(k, item);
        case "aquarium":
          return aquarium(k, lit, item);
        case "sidetable":
          return sideTable(k, item);
        case "majlis":
          return k.within({ turn: [0, FROM_FRONT[item.facing ?? "down"], 0] }, () => majlis(k, item));
        case "coffee":
          return coffeeTray(k);
        case "brazier":
          return brazier(k, lit);
        case "lantern":
          return lantern(k, lit);
        case "chess":
          return chess(k, item);
        case "stool":
          return stool(k, item);
        case "beanbag":
          return beanbag(k);
      }
    }),
  );
}
