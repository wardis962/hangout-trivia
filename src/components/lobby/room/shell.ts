import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three";
import { ROOM_HALF_HEIGHT as HALF_D, ROOM_HALF_WIDTH as HALF_W, WARDROBE_ZONE } from "@/shared/lobby";
import { seeded, type Kit } from "./kit";

const WALL_HEIGHT = 2.8;
const WALL_Z = -HALF_D;
const PLANKS = ["#b8804f", "#ad7547", "#c08a58", "#a56e42", "#b57b4c"];
const OAK = "#7a4c2c";
const CREAM = "#f3e3c6";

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
  const z = 0.4;
  k.floorRect(7.6, 5.6, 0.5, { at: [0, 0.006, z], color: "#7c2f3e" });
  k.floorRect(7.2, 5.2, 0.4, { at: [0, 0.009, z], color: "#ecd2a0" });
  k.floorRect(7.0, 5.0, 0.36, { at: [0, 0.012, z], color: "#2f6b68" });
  k.floorRect(6.1, 4.1, 0.28, { at: [0, 0.015, z], color: "#ecd2a0" });
  k.floorRect(5.94, 3.94, 0.24, { at: [0, 0.018, z], color: "#b0444c" });
  const diamond = (x: number, dz: number, size: number, color: string, y: number): void =>
    k.floorRect(size, size, 0, { at: [x, y, z + dz], turn: [0, Math.PI / 4, 0], color });
  for (let i = 0; i < 13; i++) {
    for (const s of [-1, 1]) diamond(-3.12 + i * 0.52, s * 2.27, 0.2, i % 2 ? "#f2b84b" : "#ecd2a0", 0.016);
  }
  for (let i = 0; i < 7; i++) {
    for (const s of [-1, 1]) diamond(s * 3.27, -1.56 + i * 0.52, 0.2, i % 2 ? "#ecd2a0" : "#f2b84b", 0.016);
  }
  for (const x of [-2.3, 2.3]) {
    for (const dz of [-1.25, 0, 1.25]) {
      diamond(x, dz, 0.52, "#ecd2a0", 0.02);
      diamond(x, dz, 0.4, "#8e323f", 0.022);
      diamond(x, dz, 0.18, "#f2b84b", 0.0235);
    }
  }
  for (let i = 0; i < 26; i++) {
    for (const s of [-1, 1]) k.floorRect(0.2, 0.07, 0, { at: [s * 3.87, 0.006, z - 2.38 + i * 0.19], color: "#ecd2a0" });
  }

  // Hearth rug, wardrobe mat and TV mat.
  const oval = (x: number, oz: number, rx: number, rz: number, colors: string[]): void =>
    colors.forEach((color, i) => k.floorOval(rx - i * 0.13, rz - i * 0.13, { at: [x, 0.006 + i * 0.003, oz], color }));
  oval(0, -4.9, 1.7, 0.75, ["#ecd2a0", "#8e323f", "#a8464f"]);
  oval(WARDROBE_ZONE.x, WARDROBE_ZONE.y, WARDROBE_ZONE.halfW + 0.1, WARDROBE_ZONE.halfH, ["#ecd2a0", "#7a55c7", "#8d69d8", "#7a55c7"]);
  oval(7, -4.5, 1.5, 0.9, ["#ecd2a0", "#2f6b68", "#3d8480"]);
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

/** A tall window onto a snowy night. `lit` holds everything that shines on its own. */
function nightWindow(k: Kit, lit: Kit, x: number, moon: boolean): void {
  const random = seeded(Math.round(x * 10) + 200);
  const at = (dx: number, y: number, dz: number): [number, number, number] => [x + dx, 1.78 + y, WALL_Z + dz];
  k.soft([1.2, 1.5, 0.1], { at: at(0, 0, 0.02), color: CREAM }, 0.04);
  lit.poly([[-0.51, -0.66], [0.51, -0.66], [0.51, 0.66], [-0.51, 0.66]], { at: at(0, 0, 0.075), color: "#3f5fa8", top: "#101d4a" });
  for (let i = 0; i < 12; i++) {
    lit.disc(0.008 + random() * 0.012, { at: at(-0.46 + random() * 0.92, -0.05 + random() * 0.66, 0.078), color: "#fff6d8" }, 6);
  }
  if (moon) {
    lit.disc(0.16, { at: at(0.24, 0.36, 0.08), color: "#fff2c0" });
    lit.disc(0.035, { at: at(0.2, 0.4, 0.082), color: "#ecd79a" }, 10);
    lit.disc(0.025, { at: at(0.29, 0.31, 0.082), color: "#ecd79a" }, 10);
  }
  // Hills, then pines with snow on their branches.
  lit.disc(0.5, { at: at(-0.12, -0.62, 0.081), scale: [0.78, 0.42, 1], color: "#8fa9d8" });
  for (const [px, size] of [[-0.32, 0.62], [0.05, 0.42], [0.31, 0.56]]) {
    for (let tier = 0; tier < 3; tier++) {
      const half = size * (0.26 - tier * 0.06);
      const y = -0.58 + size * tier * 0.27;
      lit.poly([[-half, 0], [half, 0], [0, size * 0.42]], { at: at(px, y, 0.083 + tier * 0.002), color: "#17443f" });
      lit.poly([[-half * 0.42, size * 0.24], [half * 0.42, size * 0.24], [0, size * 0.42]], { at: at(px, y, 0.084 + tier * 0.002), color: "#e6f0ff" });
    }
  }
  lit.poly([[-0.51, -0.66], [0.51, -0.66], [0.51, -0.52], [0.1, -0.56], [-0.51, -0.5]], { at: at(0, 0, 0.092), color: "#dfeaff" });
  k.box([0.05, 1.36, 0.04], { at: at(0, 0, 0.11), color: CREAM });
  k.box([1.06, 0.05, 0.04], { at: at(0, 0.12, 0.11), color: CREAM });
  k.soft([1.36, 0.09, 0.3], { at: at(0, -0.77, 0.14), color: CREAM }, 0.03);
  // Curtains: soft folds on a rod, tied so the view stays open.
  k.tube(0.025, 0.025, 1.75, { at: at(0, 0.86, 0.2), turn: [0, 0, Math.PI / 2], color: "#d9a441" }, 8);
  for (const s of [-1, 1]) {
    k.ball(0.055, { at: at(s * 0.88, 0.86, 0.2), color: "#d9a441" }, 10);
    for (let i = 0; i < 4; i++) {
      k.tube(0.06, 0.05, 1.62, { at: at(s * (0.52 + i * 0.09), 0.03, 0.18 + (i % 2) * 0.03), color: i % 2 ? "#b0444c" : "#c4545a" }, 8);
    }
  }
}

function picture(k: Kit, x: number, draw: (at: (dx: number, dy: number, dz: number) => [number, number, number]) => void): void {
  const at = (dx: number, dy: number, dz: number): [number, number, number] => [x + dx, 1.95 + dy, WALL_Z + dz];
  k.soft([0.72, 0.84, 0.08], { at: at(0, 0, 0.04), color: "#d9a441" }, 0.03);
  k.box([0.58, 0.7, 0.02], { at: at(0, 0, 0.08), color: CREAM });
  draw(at);
}

function decor(k: Kit, lit: Kit): void {
  nightWindow(k, lit, -5.2, true);
  nightWindow(k, lit, 5.2, false);
  // A mountain at sunset, and a portrait of a very important mug.
  picture(k, -2.05, (at) => {
    k.box([0.48, 0.58, 0.01], { at: at(0, 0, 0.092), color: "#f0a35e" });
    k.disc(0.09, { at: at(0.08, 0.1, 0.1), color: "#fff1c9" });
    k.poly([[-0.24, -0.29], [0.24, -0.29], [0.1, 0.0], [0.0, -0.1], [-0.1, 0.08]], { at: at(0, 0, 0.102), color: "#5b4a78" });
    k.poly([[-0.24, -0.29], [0.24, -0.29], [0.24, -0.14], [0.02, -0.21], [-0.24, -0.12]], { at: at(0, 0, 0.104), color: "#2f6b68" });
  });
  picture(k, 2.05, (at) => {
    k.box([0.48, 0.58, 0.01], { at: at(0, 0, 0.092), color: "#2f6b68" });
    k.poly([[-0.12, -0.16], [0.1, -0.16], [0.12, 0.08], [-0.14, 0.08]], { at: at(0, 0, 0.1), color: "#f2b84b" });
    k.ring(0.07, 0.018, { at: at(0.14, -0.03, 0.1), color: "#f2b84b" }, 14);
    for (const s of [-0.05, 0.04]) k.disc(0.018, { at: at(s, -0.03, 0.104), color: "#2a1a16" }, 8);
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
  walls(k);
  decor(k, lit);
}
