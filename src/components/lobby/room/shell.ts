import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three";
import { FURNITURE, ROOM_HALF_HEIGHT as HALF_D, ROOM_HALF_WIDTH as HALF_W, WARDROBE_ZONE, type FurnitureKind } from "@/shared/lobby";
import { oud } from "./jordan";
import { seeded, type Kit, type Vec3 } from "./kit";
import { BRASS, CREAM, SADU } from "./palette";

const WALL_HEIGHT = 2.8;
const WALL_Z = -HALF_D;
const PLANKS = ["#b8804f", "#ad7547", "#c08a58", "#a56e42", "#b57b4c"];
const OAK = "#7a4c2c";

/** Rugs, pictures and clutter go with a piece of furniture, so they move along with it. */
export function spotOf(kind: FurnitureKind): { x: number; y: number } {
  return FURNITURE.find((f) => f.kind === kind) ?? { x: 0, y: 0 };
}

/** Staggered planks running across the room. */
function floor(k: Kit): void {
  const random = seeded(7);
  k.floorRect(HALF_W * 2, HALF_D * 2, 0, { at: [0, -0.012, 0], color: "#8a5a36" });
  const depth = 0.5;
  for (let z = -HALF_D; z < HALF_D - 0.01; z += depth) {
    let x = -HALF_W;
    while (x < HALF_W - 0.01) {
      const length = Math.min(2 + random() * 3, HALF_W - x);
      k.floorRect(length - 0.022, depth - 0.022, 0, {
        at: [x + length / 2, 0, z + depth / 2],
        color: PLANKS[Math.floor(random() * PLANKS.length)],
      });
      x += length;
    }
  }
}

function rugs(k: Kit): void {
  // Main rug: border, stripe, diamonds and a fringe at both ends.
  const z = 0.45;
  const middle = 0.25;
  k.floorRect(7.6, 5.6, 0.5, { at: [middle, 0.006, z], color: "#25304f" });
  k.floorRect(7.2, 5.2, 0.4, { at: [middle, 0.009, z], color: "#ecd2a0" });
  k.floorRect(7.0, 5.0, 0.36, { at: [middle, 0.012, z], color: "#b5613f" });
  k.floorRect(6.1, 4.1, 0.28, { at: [middle, 0.015, z], color: "#ecd2a0" });
  k.floorRect(5.94, 3.94, 0.24, { at: [middle, 0.018, z], color: "#35507a" });
  const diamond = (x: number, dz: number, size: number, color: string, y: number): void =>
    k.floorRect(size, size, 0, { at: [middle + x, y, z + dz], turn: [0, Math.PI / 4, 0], color });
  for (let i = 0; i < 13; i++) {
    for (const s of [-1, 1]) diamond(-3.12 + i * 0.52, s * 2.27, 0.2, i % 2 ? "#f2b84b" : "#ecd2a0", 0.016);
  }
  for (let i = 0; i < 7; i++) {
    for (const s of [-1, 1]) diamond(s * 3.27, -1.56 + i * 0.52, 0.2, i % 2 ? "#ecd2a0" : "#f2b84b", 0.016);
  }
  for (const x of [-2.3, 2.3]) {
    for (const dz of [-1.25, 0, 1.25]) {
      diamond(x, dz, 0.52, "#ecd2a0", 0.02);
      diamond(x, dz, 0.4, "#25304f", 0.022);
      diamond(x, dz, 0.18, "#f2b84b", 0.0235);
    }
  }
  for (let i = 0; i < 26; i++) {
    for (const s of [-1, 1]) k.floorRect(0.2, 0.07, 0, { at: [middle + s * 3.87, 0.004, z - 2.38 + i * 0.19], color: "#ecd2a0" });
  }

  const oval = (x: number, oz: number, rx: number, rz: number, colors: string[], step = 0.13): void =>
    colors.forEach((color, i) => k.floorOval(rx - i * step, rz - i * step, { at: [x, 0.006 + i * 0.002, oz], color }));
  oval(WARDROBE_ZONE.x, WARDROBE_ZONE.y, WARDROBE_ZONE.halfW + 0.1, WARDROBE_ZONE.halfH, ["#ecd2a0", "#7a55c7", "#8d69d8", "#7a55c7"]);

  // Sheepskin in front of the fire.
  const fire = spotOf("fireplace");
  for (const [dx, dz, rx, rz, y] of [[-0.55, 0, 0.72, 0.5, 0.006], [0.5, 0.06, 0.8, 0.55, 0.007], [0, -0.02, 0.9, 0.5, 0.008], [1.22, 0.16, 0.24, 0.2, 0.006], [-1.2, -0.2, 0.2, 0.17, 0.006], [-1.12, 0.3, 0.2, 0.15, 0.006], [1.12, -0.26, 0.22, 0.15, 0.006]]) {
    k.floorOval(rx, rz, { at: [fire.x + 0.1 + dx, y, fire.y + 1.55 + dz], color: "#c3ad90" });
  }
  k.floorOval(0.95, 0.3, { at: [fire.x + 0.1, 0.01, fire.y + 1.57], color: "#d8c5a8" });

  // Braided rug at the reading chair.
  const chair = spotOf("armchair");
  oval(chair.x + 0.1, chair.y + 0.05, 1.42, 1.3, ["#d9774a", "#f3e3c6", "#3d8480", "#f3e3c6", "#d9a441", "#f3e3c6", "#c4545a", "#f3e3c6"], 0.15);

  // Striped one between sofa and TV, put down in a hurry.
  const tv = spotOf("tv");
  k.within({ at: [tv.x - 0.3, 0, tv.y + 2.15], turn: [0, 0.045, 0] }, () => {
    k.floorRect(4.3, 2.5, 0.3, { at: [0, 0.006, 0], color: "#ecd2a0" });
    k.floorRect(4.1, 2.3, 0.24, { at: [0, 0.009, 0], color: "#34506e" });
    for (const [x, w, color] of [[-1.5, 0.34, "#e0a83a"], [-1.05, 0.12, "#ecd2a0"], [-0.2, 0.5, "#c4545a"], [0.3, 0.12, "#ecd2a0"], [1.0, 0.24, "#3d8480"], [1.5, 0.34, "#e0a83a"]] as const) {
      k.floorRect(w, 2.3, 0, { at: [x, 0.012, 0], color });
    }
  });

  // Bedouin rug of the majlis: woven bands from end to end.
  const tray = spotOf("coffee");
  k.within({ at: [tray.x - 0.35, 0, tray.y + 0.05] }, () => {
    const W = 5;
    const D = 4.5;
    k.floorRect(W, D, 0, { at: [0, 0.006, 0], color: SADU.dark });
    k.floorRect(W, D - 0.3, 0, { at: [0, 0.008, 0], color: SADU.red });
    const teeth = (dz: number, size: number, color: string, count: number, y: number): void => {
      for (let i = 0; i < count; i++) k.floorRect(size, size, 0, { at: [((i + 0.5) / count - 0.5) * (W - 0.1), y, dz], turn: [0, Math.PI / 4, 0], color });
    };
    for (const s of [-1, 1]) {
      k.floorRect(W, 0.44, 0, { at: [0, 0.01, s * 1.72], color: SADU.dark });
      teeth(s * 1.72, 0.28, SADU.white, 13, 0.012);
      teeth(s * 1.72, 0.13, SADU.red, 13, 0.014);
      k.floorRect(W, 0.09, 0, { at: [0, 0.01, s * 1.36], color: SADU.orange });
      k.floorRect(W, 0.05, 0, { at: [0, 0.01, s * 1.22], color: SADU.white });
      k.floorRect(W, 0.3, 0, { at: [0, 0.01, s * 0.86], color: SADU.green });
      teeth(s * 0.86, 0.17, SADU.orange, 17, 0.012);
    }
    k.floorRect(W, 0.86, 0, { at: [0, 0.01, 0], color: SADU.dark });
    teeth(0, 0.52, SADU.orange, 7, 0.012);
    teeth(0, 0.38, SADU.dark, 7, 0.014);
    teeth(0, 0.2, SADU.white, 7, 0.016);
    for (let i = 0; i < 30; i++) {
      for (const s of [-1, 1]) {
        k.floorRect(0.22, 0.05, 0, { at: [s * (W / 2 + 0.1), 0.006, -D / 2 + 0.08 + i * 0.1496], color: i % 2 ? SADU.white : SADU.red });
      }
    }
  });

  // Straw mat under the chess table.
  const board = spotOf("chess");
  oval(board.x, board.y, 2.0, 1.45, ["#c99a5e", "#e3bd80", "#c99a5e", "#e3bd80", "#c99a5e", "#e3bd80"], 0.11);
}

/** Things people left lying around. Flat, so nobody trips over them. */
function clutter(k: Kit): void {
  const tray = spotOf("coffee");
  const tv = spotOf("tv");
  const chair = spotOf("armchair");
  // Shoes come off before the majlis.
  const shoe = (x: number, z: number, turn: number, color: string, strap: string): void =>
    k.within({ at: [x, 0.02, z], turn: [0, turn, 0] }, () => {
      k.soft([0.15, 0.05, 0.34], { at: [0, 0.02, 0], color }, 0.024, 2);
      k.soft([0.17, 0.05, 0.12], { at: [0, 0.055, -0.05], color: strap }, 0.024, 2);
    });
  const door = tray.x + 2.5;
  shoe(door, tray.y - 0.62, 1.5, "#8a5230", "#5e341d");
  shoe(door + 0.03, tray.y - 0.4, 1.65, "#8a5230", "#5e341d");
  shoe(door + 0.06, tray.y + 0.2, 1.3, "#3d7f8c", "#f3e3c6");
  shoe(door - 0.03, tray.y + 0.46, 1.95, "#3d7f8c", "#f3e3c6");
  // A controller with its cable on the way to the TV.
  k.within({ at: [tv.x - 0.85, 0.03, tv.y + 1.9], turn: [0, 0.5, 0] }, () => {
    k.soft([0.36, 0.06, 0.18], { at: [0, 0.02, 0], color: "#ece6da" }, 0.028, 2);
    for (const s of [-1, 1]) k.ball(0.07, { at: [s * 0.15, 0.02, 0.07], scale: [0.9, 0.6, 1.2], color: "#ece6da" }, 8);
    for (const [x, z, color] of [[0.1, -0.03, "#ef4b4b"], [0.14, 0.01, "#3fbf6b"], [-0.12, -0.01, "#2b2b33"]] as const) k.ball(0.022, { at: [x, 0.055, z], color }, 6);
  });
  const cable = new CatmullRomCurve3([[-0.85, 1.8], [-0.7, 1.45], [-0.25, 1.4], [-0.3, 1.05], [0.05, 0.9], [-0.05, 0.6]].map(([x, z]) => new Vector3(tv.x + x, 0.022, tv.y + z)));
  k.add(new TubeGeometry(cable, 40, 0.013, 4), { color: "#2b2b33" });
  // A book, face down where somebody stopped reading.
  k.within({ at: [chair.x - 1.0, 0.015, chair.y + 0.75], turn: [0, 0.6, 0] }, () => {
    for (const s of [-1, 1]) {
      k.box([0.2, 0.015, 0.28], { at: [s * 0.095, 0.035, 0], turn: [0, 0, -s * 0.3], color: "#7a5aa8" });
      k.box([0.18, 0.02, 0.26], { at: [s * 0.09, 0.02, 0], turn: [0, 0, -s * 0.3], color: "#f8efdd" });
    }
  });
  // Firewood in a basket, in the gap next to the fireplace.
  const fire = spotOf("fireplace");
  k.within({ at: [fire.x + 1.77, 0, fire.y - 0.05] }, () => {
    k.tube(0.24, 0.19, 0.34, { at: [0, 0.17, 0], color: "#b5854b", top: "#d3a467" }, 14);
    k.ring(0.24, 0.025, { at: [0, 0.34, 0], turn: [Math.PI / 2, 0, 0], color: "#c99a5e" }, 16);
    for (const [x, z, tilt, h] of [[-0.09, 0.04, 0.12, 0.62], [0.07, 0.07, -0.16, 0.55], [0.02, -0.08, 0.04, 0.72]]) {
      k.tube(0.06, 0.06, h, { at: [x, h / 2 + 0.06, z], turn: [0, 0, tilt], color: "#6b4226" }, 8);
      k.disc(0.055, { at: [x - Math.sin(tilt) * h * 0.5, h + 0.062, z], turn: [-Math.PI / 2, 0, 0], color: "#e3bd80" }, 8);
    }
  });
}

function walls(k: Kit): void {
  k.box([HALF_W * 2 + 0.6, WALL_HEIGHT, 0.3], { at: [0, WALL_HEIGHT / 2, WALL_Z - 0.16], color: "#5f7d74" });
  // Wallpaper stripes, then wood panels below.
  for (let x = -HALF_W + 0.25; x < HALF_W; x += 0.8) {
    k.box([0.4, 1.75, 0.01], { at: [x, 1.9, WALL_Z - 0.004], color: "#6a8a80" });
  }
  for (let x = -HALF_W + 0.25; x < HALF_W; x += 0.5) {
    k.soft([0.47, 1.0, 0.06], { at: [x, 0.5, WALL_Z + 0.01], color: "#9a6540" }, 0.02, 1);
  }
  k.soft([HALF_W * 2, 0.1, 0.12], { at: [0, 1.04, WALL_Z + 0.03], color: OAK }, 0.03);
  k.soft([HALF_W * 2, 0.16, 0.1], { at: [0, 0.08, WALL_Z + 0.05], color: OAK }, 0.03);
  k.soft([HALF_W * 2 + 0.6, 0.16, 0.44], { at: [0, WALL_HEIGHT + 0.02, WALL_Z - 0.1], color: OAK }, 0.04);
  for (const s of [-1, 1]) {
    k.box([0.3, WALL_HEIGHT, HALF_D * 2], { at: [s * (HALF_W + 0.15), WALL_HEIGHT / 2, 0], color: "#5f7d74" });
    k.soft([0.4, 0.14, HALF_D * 2 + 0.3], { at: [s * (HALF_W + 0.15), WALL_HEIGHT + 0.02, 0], color: OAK }, 0.04);
  }
  // Low front rail, so it never hides players.
  k.box([HALF_W * 2 + 0.6, 0.3, 0.3], { at: [0, 0.15, HALF_D + 0.15], color: "#6b4226" });
  k.soft([HALF_W * 2 + 0.6, 0.1, 0.42], { at: [0, 0.34, HALF_D + 0.15], color: "#8f5c36" }, 0.04);
}

/** A wide window over Amman at night: white stone houses stacked up the hills. `lit` holds everything that shines on its own. */
function cityWindow(k: Kit, lit: Kit, x: number): void {
  const random = seeded(248);
  const W = 1.24;
  const H = 0.7;
  const at = (dx: number, y: number, dz: number): Vec3 => [x + dx, 1.84 + y, WALL_Z + dz];
  k.soft([W * 2 + 0.2, H * 2 + 0.18, 0.1], { at: at(0, 0, 0.02), color: CREAM }, 0.04);
  lit.poly([[-W, -H], [W, -H], [W, H], [-W, H]], { at: at(0, 0, 0.075), color: "#55589f", top: "#131c4c" });
  for (let i = 0; i < 34; i++) {
    lit.disc(0.007 + random() * 0.011, { at: at((random() * 2 - 1) * (W - 0.05), 0.02 + random() * (H - 0.08), 0.077), color: "#fff6d8" }, 6);
  }
  // Crescent: a second disc in the color of the sky covers most of the moon.
  lit.disc(0.15, { at: at(0.78, 0.38, 0.078), color: "#fff2c0" }, 24);
  lit.disc(0.135, { at: at(0.71, 0.42, 0.079), color: "#222a60" }, 24);
  // Three hills, the nearest one brightest.
  const hill = (px: number, layer: number): number =>
    [-0.1 + Math.sin(px * 2.2 + 0.6) * 0.13, -0.3 + Math.sin(px * 2.6 + 3.4) * 0.12, -0.5 + Math.sin(px * 1.9 + 1.2) * 0.1][layer];
  const STONE = [["#4a4d8c", "#424580"], ["#7a6f96", "#6b628c"], ["#b8a08e", "#a08a80"]];
  const LAMPS = ["#ffd98a", "#ffc25e", "#fff0c0"];
  for (let layer = 0; layer < 3; layer++) {
    const z = 0.08 + layer * 0.004;
    let px = -W;
    while (px < W - 0.02) {
      const w = Math.min(0.1 + random() * 0.09 + layer * 0.02, W - px);
      const top = hill(px, layer) + (random() - 0.4) * 0.12;
      lit.poly([[0, -H], [w, -H], [w, top], [0, top]], { at: at(px, 0, z), color: STONE[layer][0], top: STONE[layer][Math.floor(random() * 2)] });
      // A lighter roof edge keeps neighbors apart.
      lit.poly([[0, top - 0.012], [w, top - 0.012], [w, top], [0, top]], { at: at(px, 0, z + 0.001), color: layer === 2 ? "#dcc5ac" : layer === 1 ? "#9489ab" : "#5b5f9e" });
      const s = 0.014 + layer * 0.005;
      for (let wy = top - 0.06; wy > hill(px, layer) - 0.3 && wy > -H + 0.03; wy -= 0.075 + layer * 0.012) {
        for (let wx = 0.03 + s; wx < w - 0.02; wx += 0.05 + layer * 0.014) {
          if (random() < 0.5) lit.poly([[-s, -s * 1.3], [s, -s * 1.3], [s, s * 1.3], [-s, s * 1.3]], { at: at(px + wx, wy, z + 0.002), color: LAMPS[Math.floor(random() * 3)] });
        }
      }
      px += w;
    }
  }
  // A minaret with its green light.
  lit.poly([[-0.03, -H], [0.03, -H], [0.026, 0.12], [-0.026, 0.12]], { at: at(-0.62, 0, 0.0865), color: "#cbb6a0" });
  lit.poly([[-0.045, 0.1], [0.045, 0.1], [0.045, 0.13], [-0.045, 0.13]], { at: at(-0.62, 0, 0.087), color: "#e6d3ba" });
  lit.poly([[-0.022, 0.13], [0.022, 0.13], [0.018, 0.21], [0, 0.29], [-0.018, 0.21]], { at: at(-0.62, 0, 0.087), color: "#cbb6a0" });
  lit.disc(0.02, { at: at(-0.62, 0.17, 0.088), color: "#7dffb0" }, 10);
  for (const dx of [-W / 3, W / 3]) k.box([0.045, H * 2, 0.04], { at: at(dx, 0, 0.11), color: CREAM });
  k.soft([W * 2 + 0.34, 0.09, 0.3], { at: at(0, -H - 0.1, 0.14), color: CREAM }, 0.03);
  // Curtains: soft folds on a rod, one side pulled open further than the other.
  k.tube(0.025, 0.025, W * 2 + 0.6, { at: at(0, H + 0.13, 0.2), turn: [0, 0, Math.PI / 2], color: BRASS }, 8);
  for (const [s, folds] of [[-1, 3], [1, 5]]) {
    k.ball(0.055, { at: at(s * (W + 0.32), H + 0.13, 0.2), color: BRASS }, 10);
    for (let i = 0; i < folds; i++) {
      k.tube(0.06, 0.05, 1.55, { at: at(s * (W + 0.22 - i * 0.09), 0.04, 0.18 + (i % 2) * 0.03), color: i % 2 ? "#b0444c" : "#c4545a" }, 8);
    }
  }
}

/** A framed picture. Shapes in `draw` are placed from its middle, in room units. */
function picture(k: Kit, x: number, y: number, w: number, h: number, tilt: number, frame: string, draw: () => void): void {
  k.within({ at: [x, y, WALL_Z], turn: [0, 0, tilt] }, () => {
    k.soft([w, h, 0.08], { at: [0, 0, 0.04], color: frame }, 0.03);
    k.box([w - 0.12, h - 0.12, 0.02], { at: [0, 0, 0.08], color: CREAM });
    k.within({ at: [0, 0, 0.092] }, draw);
  });
}

function decor(k: Kit, lit: Kit): void {
  cityWindow(k, lit, spotOf("bench").x);
  const wardrobe = spotOf("wardrobe");
  const fire = spotOf("fireplace");
  oud(k, [(wardrobe.x + fire.x) / 2 - 0.18, 1.88, WALL_Z + 0.02], -0.12);

  // Pictures over the aquarium: the Treasury in Petra, a camel in Wadi Rum and a very important coffee pot.
  const tank = spotOf("aquarium").x;
  picture(k, tank - 0.38, 2.12, 0.66, 0.84, 0, BRASS, () => {
    k.poly([[-0.24, -0.33], [0.24, -0.33], [0.24, 0.33], [-0.24, 0.33]], { color: "#c96f4a", top: "#e79a6a" });
    k.poly([[-0.17, -0.33], [0.17, -0.33], [0.17, 0.2], [-0.17, 0.2]], { at: [0, 0, 0.003], color: "#e8a878", top: "#f5c79c" });
    k.poly([[-0.17, 0], [0.17, 0], [0, 0.07]], { at: [0, -0.02, 0.006], color: "#c9764e" });
    for (const px of [-0.14, -0.07, 0.07, 0.14]) {
      k.box([0.022, 0.28, 0.004], { at: [px, -0.18, 0.007], color: "#c9764e" });
      k.box([0.018, 0.12, 0.004], { at: [px, 0.1, 0.007], color: "#c9764e" });
    }
    k.box([0.07, 0.19, 0.004], { at: [0, -0.235, 0.007], color: "#5b2a22" });
    k.poly([[-0.05, 0.04], [0.05, 0.04], [0.05, 0.15], [0, 0.21], [-0.05, 0.15]], { at: [0, 0, 0.007], color: "#b8633f" });
    k.disc(0.022, { at: [0, 0.225, 0.008], color: "#f5c79c" }, 10);
  });
  picture(k, tank + 0.28, 2.28, 0.5, 0.42, 0.05, "#7a4c2c", () => {
    k.poly([[-0.18, -0.14], [0.18, -0.14], [0.18, 0.14], [-0.18, 0.14]], { color: "#f2a35e", top: "#f8d49a" });
    k.disc(0.045, { at: [0.09, 0.06, 0.003], color: "#fff3d0" }, 14);
    k.poly([[-0.18, -0.14], [0.18, -0.14], [0.18, -0.05], [0.02, -0.09], [-0.18, -0.03]], { at: [0, 0, 0.004], color: "#c4633f" });
    for (const [px, py, w, h] of [[-0.05, -0.01, 0.1, 0.035], [-0.085, -0.06, 0.012, 0.09], [-0.02, -0.06, 0.012, 0.09], [0.012, 0.02, 0.014, 0.07], [0.028, 0.055, 0.04, 0.018]]) {
      k.box([w, h, 0.004], { at: [px, py, 0.008], color: "#4a241c" });
    }
    k.disc(0.026, { at: [-0.05, 0.015, 0.009], color: "#4a241c" }, 10);
  });
  picture(k, tank + 0.26, 1.83, 0.38, 0.38, -0.03, "#3d8480", () => {
    k.disc(0.12, { color: "#2f6b68" }, 20);
    k.poly([[-0.045, -0.075], [0.045, -0.075], [0.055, -0.03], [0.02, 0.02], [0.03, 0.055], [0, 0.085], [-0.03, 0.055], [-0.02, 0.02], [-0.055, -0.03]], { at: [0, 0, 0.004], color: "#f2b84b" });
    k.poly([[0.03, 0.01], [0.1, 0.045], [0.04, 0.035]], { at: [0, 0, 0.005], color: "#f2b84b" });
  });

  // String lights on a real sagging wire.
  const points: Vector3[] = [];
  const spans = 8;
  const dip = (t: number): number => 2.72 - Math.sin(t * Math.PI) * 0.22;
  for (let s = 0; s < spans; s++) {
    for (let i = 0; i < 4; i++) points.push(new Vector3(-HALF_W + ((s + i / 4) / spans) * HALF_W * 2, dip(i / 4), WALL_Z + 0.26));
  }
  points.push(new Vector3(HALF_W, 2.72, WALL_Z + 0.26));
  k.add(new TubeGeometry(new CatmullRomCurve3(points), 96, 0.012, 4), { color: "#2f3b36" });
  const bulbs = ["#ffd166", "#ff8a7a", "#9be8ab", "#8fcaff"];
  points.forEach((p, i) => {
    k.tube(0.025, 0.025, 0.05, { at: [p.x, p.y - 0.03, p.z], color: "#2f3b36" }, 6);
    lit.ball(0.06, { at: [p.x, p.y - 0.1, p.z], scale: [0.9, 1.25, 0.9], color: bulbs[i % 4], top: "#fff3d6" }, 8);
  });
}

/** Everything that is not furniture: floor, rugs, walls and what hangs on them. */
export function addShell(k: Kit, lit: Kit): void {
  floor(k);
  rugs(k);
  clutter(k);
  walls(k);
  decor(k, lit);
}
