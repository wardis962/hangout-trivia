// The Jordanian side of the lounge: majlis, coffee, brazier, lantern, chess and the oud.
import { CylinderGeometry, SphereGeometry, type BufferGeometry } from "three";
import type { Furniture } from "@/shared/lobby";
import { seeded, type Kit, type Vec3 } from "./kit";
import { BRASS, CREAM, DARK_OAK, FEET, HONEY, OAK, SADU } from "./palette";

const COPPER = "#c8784a";
const PALE_BRASS = "#f0cd7c";

/** A woven band with triangles, on something that faces up. */
function band(k: Kit, length: number, width: number, at: Vec3, seedShift: number): void {
  const n = Math.round(length / 0.3);
  k.floorRect(length, width, 0, { at, color: SADU.dark });
  for (let i = 0; i < n; i++) {
    const x = at[0] - length / 2 + ((i + 0.5) / n) * length;
    k.floorRect(width * 0.62, width * 0.62, 0, { at: [x, at[1] + 0.003, at[2]], turn: [0, Math.PI / 4, 0], color: [SADU.white, SADU.orange][(i + seedShift) % 2] });
    k.floorRect(width * 0.26, width * 0.26, 0, { at: [x, at[1] + 0.006, at[2]], turn: [0, Math.PI / 4, 0], color: SADU.red });
  }
}

/** Low floor seats against a wall, drawn facing +z. */
export function majlis(k: Kit, item: Furniture): void {
  const long = Math.max(item.halfW, item.halfH) * 2;
  const deep = Math.min(item.halfW, item.halfH) * 2;
  const seats = Math.max(1, Math.round(long / 1.3));
  const w = long / seats;
  for (let i = 0; i < seats; i++) {
    const x = -long / 2 + w * (i + 0.5);
    k.soft([w - 0.03, 0.3, deep - 0.06], { at: [x, 0.16, 0.02], color: SADU.red }, 0.09, 2);
    k.soft([w - 0.07, 0.62, 0.26], { at: [x, 0.52, -deep / 2 + 0.17], turn: [-0.14, 0, 0], color: "#8d2a33", top: SADU.red }, 0.11, 2);
    // The woven stripe runs over the back rest too.
    for (const [y, h, color] of [[0.62, 0.14, SADU.dark], [0.62, 0.05, SADU.white]] as const) {
      k.box([w - 0.16, h, 0.02], { at: [x, y, -deep / 2 + 0.292 - (y - 0.52) * 0.14 + (color === SADU.white ? 0.006 : 0)], turn: [-0.14, 0, 0], color });
    }
  }
  band(k, long - 0.12, 0.26, [0, 0.314, 0.12], 0);
  // Arm cushions where people lean, one of them out of place.
  const rest = (x: number, turn: number, body: string, stripe: string): void =>
    k.within({ at: [x, 0.46, 0.04], turn: [0, turn, 0] }, () => {
      k.soft([0.3, 0.34, 0.66], { at: [0, 0, 0], color: body }, 0.1, 2);
      for (const z of [-0.18, 0.18]) k.soft([0.315, 0.35, 0.07], { at: [0, 0, z], color: stripe }, 0.1, 2);
    });
  rest(long / 2 - 0.2, 0, SADU.dark, SADU.white);
  rest(-long / 2 + w + 0.02, 0.22, "#c9702f", SADU.dark);
}

/** Dallah: the long-beaked coffee pot. About half a unit tall at scale 1. */
export function dallah(k: Kit, at: Vec3, turn: number, size = 1, color = BRASS): void {
  k.within({ at, turn: [0, turn, 0], scale: [size, size, size] }, () => {
    k.spin([[0, 0], [0.13, 0], [0.16, 0.05], [0.13, 0.16], [0.065, 0.25], [0.075, 0.29], [0.1, 0.33]], { color, top: PALE_BRASS }, 18);
    k.spin([[0.105, 0.33], [0.07, 0.38], [0.025, 0.43], [0.022, 0.47], [0.036, 0.5], [0, 0.53]], { color: PALE_BRASS }, 14);
    k.ring(0.135, 0.012, { at: [0, 0.15, 0], turn: [Math.PI / 2, 0, 0], color: PALE_BRASS }, 18);
    // Beak and handle.
    k.add(BEAK, { at: [0.07, 0.27, 0], turn: [0, 0, -0.95], color, top: PALE_BRASS });
    for (const [x, y, a, l] of [[-0.14, 0.31, 1.2, 0.13], [-0.215, 0.22, 0.12, 0.2], [-0.17, 0.12, -0.75, 0.12]] as const) {
      k.tube(0.016, 0.016, l, { at: [x, y, 0], turn: [0, 0, a], color }, 7);
    }
  });
}
const BEAK: BufferGeometry = new CylinderGeometry(0.012, 0.05, 0.26, 8).translate(0, 0.11, 0);

function finjan(k: Kit, at: Vec3): void {
  k.spin([[0, 0], [0.032, 0], [0.058, 0.075], [0.05, 0.075]], { at, color: "#fffaf0" }, 12);
  k.ring(0.052, 0.007, { at: [at[0], at[1] + 0.05, at[2]], turn: [Math.PI / 2, 0, 0], color: "#c0392f" }, 12);
  k.disc(0.047, { at: [at[0], at[1] + 0.06, at[2]], turn: [-Math.PI / 2, 0, 0], color: "#7a4a1c" }, 12);
}

/** Big brass tray on folding legs, set for guests. */
export function coffeeTray(k: Kit): void {
  for (const [sx, sz] of FEET) k.tube(0.03, 0.03, 0.5, { at: [sx * 0.24, 0.22, sz * 0.24], turn: [sz * 0.35, 0, -sx * 0.35], color: DARK_OAK }, 7);
  k.spin([[0, 0.42], [0.54, 0.42], [0.6, 0.47], [0.62, 0.5], [0.58, 0.48], [0.53, 0.445], [0, 0.445]], { color: BRASS, top: PALE_BRASS }, 36);
  for (const [r, color] of [[0.46, PALE_BRASS], [0.3, "#b98330"], [0.27, PALE_BRASS]] as const) {
    k.ring(r, 0.008, { at: [0, 0.448, 0], turn: [Math.PI / 2, 0, 0], color }, 36);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    k.floorRect(0.05, 0.05, 0, { at: [Math.cos(a) * 0.38, 0.449, Math.sin(a) * 0.38], turn: [0, Math.PI / 4 - a, 0], color: "#b98330" });
  }
  const top = 0.448;
  dallah(k, [-0.1, top, -0.16], 0.5);
  for (const [x, z] of [[0.24, 0.18], [0.36, 0.0], [0.08, 0.3], [-0.42, 0.16]]) finjan(k, [x, top, z]);
  // Dates.
  k.spin([[0, 0], [0.1, 0], [0.17, 0.05], [0.18, 0.06]], { at: [-0.18, top, 0.26], color: "#2f6b68" }, 18);
  const random = seeded(12);
  for (let i = 0; i < 11; i++) {
    const a = random() * 6.3;
    const r = Math.sqrt(random()) * 0.11;
    k.ball(0.034, { at: [-0.18 + Math.cos(a) * r, top + 0.06 + (0.12 - r) * 0.25, 0.26 + Math.sin(a) * r], turn: [0, a * 2, 0], scale: [1.5, 0.9, 0.9], color: i % 3 ? "#5a2a18" : "#7c3d1e" }, 6);
  }
}

/** Charcoal in a brass pan, with a second pot keeping warm. */
export function brazier(k: Kit, lit: Kit): void {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.5;
    k.tube(0.035, 0.05, 0.3, { at: [Math.cos(a) * 0.24, 0.14, Math.sin(a) * 0.24], color: COPPER }, 8);
  }
  k.spin([[0, 0.24], [0.26, 0.24], [0.36, 0.36], [0.38, 0.4], [0.33, 0.38], [0.24, 0.3], [0, 0.3]], { color: COPPER, top: "#e6a06c" }, 24);
  const random = seeded(77);
  for (let i = 0; i < 20; i++) {
    const a = random() * 6.3;
    const r = Math.sqrt(random()) * 0.26;
    const hot = random() < 0.45;
    (hot ? lit : k).ball(0.055 + random() * 0.025, { at: [Math.cos(a) * r, 0.34 + random() * 0.05, Math.sin(a) * r], scale: [1.1, 0.8, 1], color: hot ? "#ff5a1f" : "#3a2b28", top: hot ? "#ffb347" : "#7a6a62" }, 5);
  }
  dallah(k, [-0.05, 0.37, -0.06], -0.4, 0.95, COPPER);
}

/** A pierced floor lantern. */
export function lantern(k: Kit, lit: Kit): void {
  for (const [x, z, s] of [[0, 0, 1], [0.24, 0.27, 0.55]] as const) {
    k.within({ at: [x, 0, z], scale: [s, s, s] }, () =>
      lit.within({ at: [x, 0, z], scale: [s, s, s] }, () => {
        k.tube(0.2, 0.24, 0.07, { at: [0, 0.035, 0], color: BRASS }, 8);
        const COLORS = ["#ffc861", "#ff8f4a", "#ffc861", "#5fc7b8"];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          lit.within({ turn: [0, a, 0] }, () => lit.poly([[-0.065, 0], [0.065, 0], [0.065, 0.36], [0, 0.44], [-0.065, 0.36]], { at: [0, 0.09, 0.18], color: COLORS[i % 4], top: "#fff0c0" }));
          k.tube(0.014, 0.014, 0.5, { at: [Math.sin(a + 0.39) * 0.195, 0.31, Math.cos(a + 0.39) * 0.195], color: BRASS }, 5);
        }
        k.tube(0.21, 0.21, 0.04, { at: [0, 0.56, 0], color: BRASS }, 8);
        k.spin([[0.2, 0.57], [0.17, 0.68], [0.08, 0.76], [0.03, 0.82], [0.04, 0.86], [0, 0.89]], { color: BRASS, top: PALE_BRASS }, 8);
        k.ring(0.06, 0.012, { at: [0, 0.94, 0], color: BRASS }, 12);
      }),
    );
  }
}

/** Turned pieces, [radius, height] from the bottom up. What is on top is added by hand. */
const PIECES: Record<string, [number, number][]> = {
  p: [[0, 0], [0.034, 0], [0.034, 0.014], [0.016, 0.03], [0.013, 0.056], [0.021, 0.06], [0.013, 0.064], [0.021, 0.078], [0.014, 0.095], [0, 0.099]],
  r: [[0, 0], [0.039, 0], [0.039, 0.018], [0.023, 0.034], [0.021, 0.084], [0.032, 0.09], [0.032, 0.115], [0.018, 0.115], [0.018, 0.1], [0, 0.1]],
  n: [[0, 0], [0.039, 0], [0.039, 0.018], [0.025, 0.034], [0, 0.036]],
  b: [[0, 0], [0.038, 0], [0.038, 0.018], [0.018, 0.036], [0.014, 0.086], [0.026, 0.092], [0.015, 0.098], [0.024, 0.118], [0.013, 0.144], [0.007, 0.15], [0, 0.158]],
  q: [[0, 0], [0.041, 0], [0.041, 0.02], [0.02, 0.04], [0.015, 0.116], [0.028, 0.122], [0.018, 0.128], [0.031, 0.164], [0.02, 0.166], [0.01, 0.182], [0, 0.186]],
  k: [[0, 0], [0.042, 0], [0.042, 0.02], [0.022, 0.04], [0.017, 0.126], [0.03, 0.132], [0.019, 0.138], [0.029, 0.176], [0.012, 0.188], [0, 0.19]],
};
/** The Italian game, four moves in. Black sits on the right, small letters are black. */
const POSITION = ["r.bqk..r", "pppp.ppp", "..n..n..", "..b.p...", "..B.P...", "..PP.N..", "PP...PPP", "RNBQK..R"];

/** A game somebody walked away from. */
export function chess(k: Kit, item: Furniture): void {
  k.spin([[0, 0], [0.34, 0], [0.3, 0.06], [0.08, 0.1], [0.07, 0.5], [0.16, 0.58]], { color: DARK_OAK }, 14);
  k.soft([item.halfW * 2, 0.08, item.halfH * 2], { at: [0, 0.62, 0], color: OAK, top: HONEY }, 0.035);
  const top = 0.665;
  const CELL = 0.112;
  k.within({ at: [-0.05, top, 0], turn: [0, 0.05, 0] }, () => {
    k.soft([CELL * 8 + 0.1, 0.05, CELL * 8 + 0.1], { at: [0, 0.025, 0], color: "#4a2413" }, 0.018);
    POSITION.forEach((line, row) => {
      [...line].forEach((letter, column) => {
        const x = (3.5 - row) * CELL;
        const z = (column - 3.5) * CELL;
        k.floorRect(CELL, CELL, 0, { at: [x, 0.052, z], color: (row + column) % 2 ? "#8a4f2c" : "#f2dcb0" });
        if (letter === ".") return;
        const kind = letter.toLowerCase();
        const white = letter !== kind;
        const color = white ? "#fff3da" : "#2b1a17";
        const light = white ? "#ffffff" : "#5c3a31";
        k.within({ at: [x, 0.053, z] }, () => {
          k.spin(PIECES[kind], { color, top: light }, 10);
          if (kind === "k") {
            k.box([0.01, 0.036, 0.01], { at: [0, 0.205, 0], color: light });
            k.box([0.01, 0.01, 0.028], { at: [0, 0.208, 0], color: light });
          } else if (kind === "n") {
            // A horse's head, looking at the other side.
            const ahead = white ? 1 : -1;
            k.soft([0.03, 0.082, 0.028], { at: [-ahead * 0.004, 0.07, 0], turn: [0, 0, -ahead * 0.18], color, top: light }, 0.01);
            k.soft([0.056, 0.03, 0.026], { at: [ahead * 0.017, 0.104, 0], turn: [0, 0, -ahead * 0.35], color, top: light }, 0.01);
            for (const s of [-1, 1]) k.tube(0, 0.007, 0.02, { at: [-ahead * 0.006, 0.128, s * 0.008], color }, 4);
          }
        });
      });
    });
  });
  // A glass of mint tea for the one who is losing.
  k.within({ at: [0.62, top, 0.36] }, () => {
    k.tube(0.05, 0.04, 0.12, { at: [0, 0.065, 0], color: "#b5541e", top: "#e0913f" }, 12);
    k.disc(0.085, { at: [0, 0.004, 0], turn: [-Math.PI / 2, 0, 0], color: CREAM }, 16);
    for (const a of [0, 2.2]) k.ball(0.03, { at: [Math.cos(a) * 0.02, 0.135, Math.sin(a) * 0.02], scale: [1.2, 0.5, 0.8], color: "#5fb36a" }, 6);
  });
}

/** Straw stool, like the ones outside every coffee house. */
export function stool(k: Kit, item: Furniture): void {
  const r = item.halfW - 0.05;
  for (const [sx, sz] of FEET) k.tube(0.03, 0.035, 0.44, { at: [sx * (r - 0.03), 0.22, sz * (r - 0.03)], color: DARK_OAK }, 7);
  for (const s of [-1, 1]) {
    k.tube(0.018, 0.018, r * 2 - 0.06, { at: [0, 0.16, s * (r - 0.03)], turn: [0, 0, Math.PI / 2], color: OAK }, 6);
    k.tube(0.018, 0.018, r * 2 - 0.06, { at: [s * (r - 0.03), 0.22, 0], turn: [Math.PI / 2, 0, 0], color: OAK }, 6);
  }
  k.soft([r * 2, 0.08, r * 2], { at: [0, 0.44, 0], color: "#d8b06a" }, 0.03);
  // Woven from four sides.
  for (let i = 1; i < 5; i++) {
    const s = (r * 2 * i) / 5;
    const flat = Math.PI / 2;
    for (const turn of [0, flat]) {
      for (const e of [-1, 1]) {
        k.within({ at: [0, 0.482 + i * 0.0005, 0], turn: [0, turn, 0] }, () => k.floorRect(s, 0.018, 0, { at: [0, 0, (e * s) / 2], color: i % 2 ? "#b5854b" : "#f0d49a" }));
      }
    }
  }
}

const BOWL = new SphereGeometry(1, 22, 14);

/** Hangs on the wall, its face to the room. About 1.4 tall. */
export function oud(k: Kit, at: Vec3, lean: number): void {
  k.within({ at, turn: [0, 0, lean] }, () => {
    k.add(BOWL, { at: [0, -0.28, 0.03], scale: [0.31, 0.4, 0.12], color: "#6b3a1f" });
    // Soundboard: round below, narrowing to the neck.
    const edge: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI + (i / 24) * Math.PI;
      edge.push([Math.cos(a) * 0.3, -0.34 + Math.sin(a) * 0.31]);
    }
    edge.push([0.27, -0.16], [0.16, 0.06], [0.05, 0.2], [-0.05, 0.2], [-0.16, 0.06], [-0.27, -0.16]);
    k.poly(edge, { at: [0, 0, 0.155], color: "#e3ae66", top: "#f0c98a" });
    for (const [x, y, r] of [[0, -0.14, 0.085], [-0.12, -0.32, 0.04], [0.12, -0.32, 0.04]] as const) {
      k.disc(r, { at: [x, y, 0.158], color: "#3b1f14" });
      k.ring(r, 0.012, { at: [x, y, 0.16], color: "#7c4524" }, 20);
      for (let i = 0; i < 6; i++) k.box([r * 1.7, 0.007, 0.004], { at: [x, y, 0.16], turn: [0, 0, (i * Math.PI) / 6], color: "#b5793f" });
    }
    k.box([0.2, 0.03, 0.02], { at: [0, -0.5, 0.165], color: "#4a2816" });
    k.soft([0.085, 0.52, 0.05], { at: [0, 0.38, 0.13], color: "#2e1912" }, 0.015);
    for (let i = 0; i < 5; i++) k.box([0.005, 1.08, 0.003], { at: [-0.026 + i * 0.013, 0.05, 0.175], color: "#fff4d8" });
    // The peg box bends back.
    k.soft([0.075, 0.27, 0.05], { at: [0.05, 0.71, 0.11], turn: [0, 0, -0.5], color: "#4a2816" }, 0.015);
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) k.tube(0.011, 0.011, 0.075, { at: [0.012 + i * 0.026 + s * 0.05, 0.64 + i * 0.046 + s * 0.03, 0.12], turn: [0, 0, Math.PI / 2 - 0.5], color: CREAM }, 5);
    }
  });
}
