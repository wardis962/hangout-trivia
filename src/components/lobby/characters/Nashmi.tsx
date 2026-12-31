"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import { Hat } from "../Accessories";
import { Kit } from "../room/kit";
import { Cloth, type Sheet } from "./cloth";
import { ADD_LIGHT, Glow, Particles } from "./effects";
import { LEAN, WALK_RATE, ease, type Motion } from "./motion";
import { Face, type CharacterProps } from "./parts";

const SKIN = "#d99f73";
const HAIR = "#2a1a14";
/** Keeps the dishdasha white in the warm light of the lounge. */
const CLOTH_GLOW = "#3a3c48";
const RED = [200, 30, 46];
const WHITE = [255, 250, 243];

const HEAD_Y = 1.12;
const HEAD_R = 0.4;
const SHOULDER_X = 0.3;
const SHOULDER_Y = 0.66;
const SLEEVE = 0.34;

// ---- The shemagh ----

/** The red and white check. `border` adds the striped edge at the bottom. */
function weave(width: number, height: number, border: boolean): DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const across = (x >> 2) & 1;
      const down = (y >> 2) & 1;
      let red = across + down === 2 || (across + down === 1 && ((x + y) & 3) < 2);
      if (border && y < 26) red = (y >= 4 && y < 8) || (y >= 11 && y < 19) || (y >= 22 && y < 24);
      data.set([...(red ? RED : WHITE), 255], (y * width + x) * 4);
    }
  }
  const texture = new DataTexture(data, width, height);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
const CHECK = weave(16, 16, false);
const CHECK_BORDER = weave(16, 128, true);

type Point = [number, number, number];

/** Every point of a grid made by `cloth` knows its row, and so how freely it hangs. */
const sheetOf = (columns: number, rows: number, repeat: number, at: (u: number, v: number) => Point): Sheet => ({
  geometry: cloth(columns, rows, repeat, at),
  hang: Float32Array.from({ length: (columns + 1) * (rows + 1) }, (_, i) => Math.floor(i / (columns + 1)) / rows),
});

/** A sheet of cloth. `at` places every point: u goes across, v from the top (0) to the hem (1). */
function cloth(columns: number, rows: number, repeat: number, at: (u: number, v: number) => Point): BufferGeometry {
  const points: number[] = [];
  const uvs: number[] = [];
  const faces: number[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= columns; c++) {
      points.push(...at(c / columns, r / rows));
      uvs.push((c / columns) * repeat, 1 - r / rows);
      if (r === rows || c === columns) continue;
      const i = r * (columns + 1) + c;
      faces.push(i, i + columns + 1, i + 1, i + 1, i + columns + 1, i + columns + 2);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(points, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

/** Half of the gap for the face, in radians. */
const OPENING = 1.08;
/**
 * Around the sides and the back. It falls straight along the cheeks, lies on the shoulders in deep
 * folds, and ends in a point on the back, like a square cloth folded over.
 */
const drapeAt = (u: number, v: number): Point => {
  const a = OPENING + u * (Math.PI * 2 - OPENING * 2);
  const back = (1 - Math.cos(a)) / 2;
  const onShoulder = Math.max(0, v - 0.55) ** 2 * Math.abs(Math.sin(a)) * 0.42;
  const folds = Math.sin(a * 8 + v * 0.8) * 0.034 * v ** 1.3 + Math.sin(a * 3 + 1) * 0.012 * v;
  const r = 0.405 + 0.055 * Math.sqrt(v) + onShoulder + folds;
  return [Math.sin(a) * r, 0.19 - v * (0.5 + 0.34 * back ** 4), Math.cos(a) * r];
};
/** The end that hangs down in front, rolled in at its edges. */
const tailAt = (u: number, v: number): Point => [
  0.23 + (u - 0.5) * (0.24 - v * 0.05) + 0.1 + v * 0.02,
  -0.02 - v * (0.62 + 0.05 * Math.sin(u * 3)),
  0.33 + v * 0.1 - (u - 0.4) ** 2 * 0.45 + Math.sin(u * 11) * 0.02 * v,
];
const CAP = new SphereGeometry(0.45, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.37);
const DRAPE = sheetOf(56, 8, 12, drapeAt);
const TAIL = sheetOf(10, 10, 2, tailAt);
const tassels = (count: number, at: (u: number) => Point): Sheet => {
  const kit = new Kit();
  for (let i = 0; i < count; i++) {
    const [x, y, z] = at((i + 0.5) / count);
    kit.ball(0.02, { at: [x, y - 0.025, z], scale: [0.8, 1.9, 0.8], color: "#fffaf3" }, 6);
  }
  const geometry = kit.build();
  return { geometry, hang: new Float32Array(geometry.attributes.position.count).fill(1) };
};
const DRAPE_TASSELS = tassels(26, (u) => drapeAt(u, 1));
const TAIL_TASSELS = tassels(6, (u) => tailAt(u, 1));

/** Two rings of black cord, one on the other. */
const AGAL = (() => {
  const kit = new Kit();
  const turn: Point = [Math.PI / 2, 0, 0];
  kit.ring(0.408, 0.045, { turn, color: "#17131a", top: "#3a3340" }, 30);
  kit.ring(0.365, 0.043, { at: [0, 0.078, -0.01], turn, color: "#17131a", top: "#3a3340" }, 30);
  return kit.build();
})();

// ---- The man himself ----

/** Chest and shoulders, wider than the waist. The skirt below is loose cloth. */
const ROBE = (() => {
  const kit = new Kit();
  const white = { color: "#eeeaf0", top: "#ffffff" };
  kit.spin([[0.275, 0.38], [0.29, 0.47], [0.312, 0.56], [0.315, 0.63], [0.28, 0.71], [0.2, 0.765], [0.02, 0.79]], { ...white, scale: [1.12, 1, 0.92] }, 28);
  kit.ring(0.215, 0.032, { at: [0, 0.745, 0.03], turn: [Math.PI / 2 + 0.15, 0, 0], color: "#ffffff" });
  // The placket, with its buttons.
  kit.soft([0.07, 0.25, 0.02], { at: [0, 0.58, 0.283], turn: [0.06, 0, 0], color: "#e6dfd0" }, 0.01);
  for (const y of [0.67, 0.59, 0.51]) kit.ball(0.015, { at: [0, y, 0.296], color: "#c9a34f" }, 6);
  // A pocket with a pen in it: he always has one.
  kit.within({ at: [-0.165, 0.57, 0.255], turn: [0.02, -0.55, 0] }, () => {
    kit.soft([0.12, 0.11, 0.018], { color: "#e6dfd0", top: "#f4efe6" }, 0.008);
    kit.tube(0.011, 0.011, 0.09, { at: [0.025, 0.05, 0.004], color: "#2458c9" }, 8);
    kit.box([0.007, 0.05, 0.008], { at: [0.025, 0.055, 0.018], color: "#ffc62e" });
  });
  return kit.build();
})();
const SKIRT = sheetOf(48, 6, 1, (u, v) => {
  const a = u * Math.PI * 2;
  const r = 0.275 + 0.065 * v ** 0.8 + Math.sin(a * 9) * 0.02 * v;
  return [Math.sin(a) * r * 1.12, 0.385 - v * 0.29, Math.cos(a) * r * 0.95];
});

/** The beard: a shell along the jaw, high at the ears and low under the mouth. */
const BEARD = (() => {
  const wide = 1.2;
  return cloth(26, 7, 1, (u, v) => {
    const a = (u * 2 - 1) * wide;
    const side = Math.abs(a) / wide;
    const high = -0.46 + 0.5 * side ** 1.7;
    const low = -0.98 + 0.42 * side ** 2;
    const up = high + (low - high) * v;
    // Thicker in the middle, and it grows out of the skin at its edges.
    const r = HEAD_R + 0.004 + 0.034 * Math.sin(v * Math.PI) ** 0.6 * (1 - side * 0.5);
    return [Math.sin(a) * Math.cos(up) * r * 1.05, Math.sin(up) * r, Math.cos(a) * Math.cos(up) * r];
  });
})();
/** With his nose. In face space, like the items people wear on their face. */
const MOUSTACHE = (() => {
  const kit = new Kit();
  for (const s of [-1, 1]) kit.ball(0.05, { at: [s * 0.05, -0.078, 0.02], turn: [0, 0, s * -0.28], scale: [1.25, 0.34, 0.5], color: HAIR }, 10);
  // The ends are twirled up.
  for (const s of [-1, 1]) {
    kit.ball(0.024, { at: [s * 0.115, -0.079, 0.012], turn: [0, 0, s * 0.5], scale: [1.4, 0.7, 0.7], color: HAIR }, 8);
    kit.ball(0.017, { at: [s * 0.143, -0.058, 0.004], scale: [0.75, 1.3, 0.7], color: HAIR }, 8);
  }
  kit.ball(0.05, { at: [0, -0.03, 0.035], scale: [0.85, 0.95, 0.9], color: "#cd8f62", top: "#e0aa80" }, 12);
  return kit.build();
})();
const BROW = (() => {
  const kit = new Kit();
  kit.ball(0.07, { scale: [1.2, 0.33, 0.5], color: HAIR }, 10);
  return kit.build();
})();
const ARM = (() => {
  const kit = new Kit();
  // Points down from the shoulder, wider at the cuff.
  kit.tube(0.075, 0.115, SLEEVE, { at: [0, -SLEEVE / 2, 0], color: "#eeeaf0", top: "#ffffff" }, 12);
  kit.ball(0.078, { color: "#ffffff" }, 10);
  return kit.build();
})();
const HAND = new SphereGeometry(0.082, 12, 9);

const BEADS = 15;
const BEAD_RING = (() => {
  const kit = new Kit();
  for (let i = 0; i < BEADS; i++) {
    const a = (i / BEADS) * Math.PI * 2;
    kit.ball(0.027, { at: [Math.sin(a) * 0.09, -0.13 + Math.cos(a) * 0.13, 0], color: "#ffffff" }, 7);
  }
  kit.ball(0.024, { at: [0, -0.32, 0], scale: [0.8, 2.2, 0.8], color: "#ffffff" }, 7);
  return kit.build();
})();

const GRAIN = new IcosahedronGeometry(1, 0);
const PAPER = new BoxGeometry(1.5, 1, 0.25);
/** Black, white, green and red, like the flag. */
const FLAG = ["#17131a", "#ffffff", "#0f8f4b", "#d3212f"];

const walkRate = (m: Motion): number => (m.moving ? 13 : 0);
const cheering = (m: Motion): boolean => !m.moving && m.pose === "cheer";
const sandRate = (m: Motion): number => (cheering(m) ? 16 : 0);
const flagRate = (m: Motion): number => (cheering(m) ? 9 : 0);

const ENTRANCE = 0.85;
/** One dabke step. Every third one is a stomp. */
const STEP = 0.36;
/** How often he straightens his shemagh, and how long that takes. */
const FIX_EVERY = 6.5;
const FIX_FOR = 1.5;

const DOWN = new Vector3(0, -1, 0);
const reach = new Vector3();

/** Points a sleeve from the shoulder to the hand and makes it just long enough. */
function stretchArm(arm: Group | null, hand: Vector3, side: number): void {
  if (!arm) return;
  reach.set(hand.x - side * SHOULDER_X, hand.y - SHOULDER_Y, hand.z);
  const length = reach.length();
  arm.quaternion.setFromUnitVectors(DOWN, reach.divideScalar(length || 1));
  arm.scale.set(1, Math.max(0.6, (length - 0.03) / SLEEVE), 1);
}

/** Jordan special. A nashmi in shemagh and dishdasha who swings his beads, strokes his beard and dances dabke. */
export default function Nashmi({ color, hat, face, motion }: CharacterProps) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const head = useRef<Group>(null);
  /** His hand on the cloth: what it gets pushed by. */
  const drapeFlick = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const tailFlick = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const flicked = useRef(-1);
  const lastStep = useRef(-1);
  const agal = useRef<Group>(null);
  const brows = useRef<Group>(null);
  const feet = useRef<Group>(null);
  const arms = useRef<(Group | null)[]>([null, null]);
  const hands = useRef<(Mesh | null)[]>([null, null]);
  const beads = useRef<Group>(null);
  const wave = useRef<Mesh>(null);
  const waveMat = useRef<MeshBasicMaterial>(null);
  const aura = useRef<MeshBasicMaterial>(null);
  const born = useRef(0);
  const cheerFor = useRef(0);
  const spin = useRef(0);
  // Where the hands are, and where they want to be. Left on the screen first.
  const now = useRef([new Vector3(-0.45, 0.4, 0.1), new Vector3(0.45, 0.4, 0.1)]);
  const want = useRef([new Vector3(), new Vector3()]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    const pose = m.moving ? "idle" : m.pose;
    born.current += dt;
    cheerFor.current = pose === "cheer" ? cheerFor.current + dt : 0;

    // Entrance: twirls up out of the sand.
    const age = born.current;
    const inn = Math.min(1, age / ENTRANCE);
    const arrive = 1 - (1 - inn) ** 3;

    // Dabke: two light steps and a stomp, to one side and then to the other.
    const beat = cheerFor.current / STEP;
    const step = Math.floor(beat);
    const part = beat - step;
    const dance = pose === "cheer";
    const stomp = dance && step % 3 === 2;
    const side = Math.floor(step / 3) % 2 === 0 ? 1 : -1;
    const hop = dance ? Math.sin(part * Math.PI) * (stomp ? 0.3 : 0.12) : 0;
    const strut = Math.sin(t * WALK_RATE);

    const clapping = pose === "idle" && !m.moving && m.clapping === true;
    const fixing = pose === "idle" && !m.moving && !clapping ? t % FIX_EVERY : FIX_FOR;
    const gesture = fixing < FIX_FOR ? Math.sin((fixing / FIX_FOR) * Math.PI) : 0;
    // By turns he straightens his agal and throws the end of his shemagh.
    const round = Math.floor(t / FIX_EVERY);
    const tossing = round % 2 === 0;
    const fix = tossing ? 0 : gesture;
    const toss = tossing ? gesture : 0;

    if (root.current) {
      root.current.position.y = hop + (m.moving ? Math.abs(strut) * 0.07 : 0);
      root.current.position.x = ease(root.current.position.x, dance ? side * (((step % 3) + part) / 3 - 0.5) * 0.4 : 0, dt, 14);
      root.current.rotation.y = (1 - arrive) * Math.PI * 5;
      root.current.scale.setScalar(0.15 + 0.85 * Math.min(1, arrive * 1.05));
    }
    if (body.current) {
      const breathe = 1 + Math.sin(t * 2.6) * 0.012 + (pose === "slump" ? -0.08 : pose === "panic" ? 0.06 : 0);
      const s = ease(body.current.scale.y, breathe, dt, 14);
      body.current.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      body.current.rotation.x = ease(body.current.rotation.x, pose === "slump" ? -0.12 : LEAN, dt, 8);
      const tilt = m.moving ? strut * 0.08 : dance ? side * -0.11 : pose === "panic" ? Math.sin(t * 38) * 0.07 : 0;
      body.current.rotation.z = ease(body.current.rotation.z, tilt, dt, 16);
    }
    if (head.current) {
      const nod = pose === "slump" ? 0.16 : dance ? Math.sin(part * Math.PI) * -0.1 : 0;
      head.current.rotation.x = ease(head.current.rotation.x, nod, dt, 10);
      const turn = pose === "thinking" ? Math.sin(t * 1.3) * 0.16 : pose === "slump" ? Math.sin(t * 2.4) * 0.14 : fix * 0.16 - toss * 0.22;
      head.current.rotation.y = ease(head.current.rotation.y, turn, dt, 8);
      head.current.rotation.z = ease(head.current.rotation.z, pose === "thinking" ? 0.09 : fix * -0.06 + toss * 0.07, dt, 8);
    }

    // The cloth swings by itself. This is only his hand, and the stomp that shakes it.
    if (toss > 0 && fixing > FIX_FOR * 0.45 && flicked.current !== round) {
      flicked.current = round;
      tailFlick.current = [3.4, 0.8, 0, 1.6];
      drapeFlick.current = [1.1, 0, -1.8, 0.7];
    }
    if (dance && step !== lastStep.current) {
      const hard = step % 3 === 0 && step > 0 ? 1.6 : 0.7;
      drapeFlick.current = [-side * 0.8 * hard, 0, side * 1.6 * hard, 1.5 * hard];
      tailFlick.current = [-side * 1.6 * hard, 0.9 * hard, 0, 0.8];
    }
    lastStep.current = dance ? step : -1;
    if (pose === "panic") drapeFlick.current[3] = Math.sin(t * 30) * 0.5;
    if (agal.current) {
      // Scared out of its place: up in the air, turning, and back on.
      const jump = pose === "panic" ? Math.abs(Math.sin(t * 6.5)) : 0;
      agal.current.position.y = ease(agal.current.position.y, 0.2 + jump * 0.42 + hop * 0.12, dt, 26);
      agal.current.rotation.z = ease(agal.current.rotation.z, pose === "panic" ? Math.sin(t * 6.5) * 0.35 : pose === "slump" ? 0.2 : fix * 0.09, dt, 14);
      agal.current.rotation.x = ease(agal.current.rotation.x, -0.13 + (pose === "slump" ? 0.12 : 0), dt, 10);
    }
    if (brows.current) {
      const up = pose === "panic" ? 0.05 : dance ? 0.03 : pose === "thinking" ? 0.02 : 0;
      brows.current.children.forEach((brow, i) => {
        const s = i === 0 ? -1 : 1;
        // Thinking lifts only one of them.
        brow.position.y = ease(brow.position.y, 0.152 + up + (pose === "thinking" && i === 1 ? 0.03 : 0), dt, 12);
        brow.rotation.z = ease(brow.rotation.z, s * (pose === "slump" || pose === "panic" ? -0.35 : -0.1), dt, 12);
      });
    }

    const [left, right] = want.current;
    if (pose === "thinking") {
      // Strokes his beard. The other hand carries the elbow.
      right.set(0.08, HEAD_Y - 0.23 + Math.sin(t * 3.2) * 0.05, 0.45);
      left.set(-0.04, 0.6, 0.42);
    } else if (dance) {
      right.set(0.52 + Math.sin(t * 13) * 0.07, 1.42 + Math.cos(t * 13) * 0.07, 0.16);
      left.set(-0.62, 0.78 + hop * 0.6, 0.12);
    } else if (pose === "slump") {
      right.set(0.13, HEAD_Y + 0.17 + Math.sin(t * 2.4) * 0.01, 0.46);
      left.set(-0.44, 0.34, 0.12);
    } else if (pose === "panic") {
      right.set(0.5, HEAD_Y + 0.2 + Math.sin(t * 30) * 0.03, 0.14);
      left.set(-0.5, HEAD_Y + 0.2 + Math.cos(t * 30) * 0.03, 0.14);
    } else if (clapping) {
      const open = 0.06 + Math.abs(Math.sin(t * 8)) * 0.3;
      right.set(open, 0.68, 0.5);
      left.set(-open, 0.66, 0.5);
    } else {
      const swing = m.moving ? strut * 0.2 : 0;
      right.set(0.49, 0.42, 0.16 + swing);
      left.set(-0.48, 0.38, 0.1 - swing);
      // Takes the end of the shemagh, then sweeps it out to the side.
      if (toss > 0) right.lerp(fixing < FIX_FOR * 0.45 ? reach.set(0.33, 0.78, 0.5) : reach.set(0.66, 0.98, 0.2), Math.min(1, toss * 1.7));
      if (fix > 0) left.lerp(reach.set(-0.53, HEAD_Y + 0.08, 0.2), Math.min(1, fix * 1.6));
    }
    now.current.forEach((hand, i) => {
      hand.lerp(want.current[i], 1 - Math.exp(-13 * dt));
      hands.current[i]?.position.copy(hand);
      stretchArm(arms.current[i], hand, i === 0 ? -1 : 1);
    });

    if (beads.current) {
      beads.current.position.copy(now.current[1]);
      // A lazy swing, a whirl over his head while he dances, and back to hanging straight.
      if (dance) spin.current += dt * 15;
      else {
        const rest = Math.round(spin.current / (Math.PI * 2)) * Math.PI * 2;
        spin.current = ease(spin.current, rest + Math.sin(t * 3.4) * (pose === "slump" ? 0.05 : m.moving ? 0.5 : 0.32), dt, 9);
      }
      beads.current.rotation.z = spin.current;
    }

    feet.current?.children.forEach((foot, i) => {
      const swing = m.moving || pose === "panic" ? Math.sin(t * WALK_RATE * (pose === "panic" ? 3 : 1) + i * Math.PI) : 0;
      // The free foot kicks forward, then both come down on the stomp.
      const kick = dance && !stomp && step % 2 === i ? Math.sin(part * Math.PI) : 0;
      foot.position.z = 0.1 + swing * 0.14 + kick * 0.3;
      foot.position.y = 0.06 + Math.max(0, swing) * 0.08 + kick * 0.16;
      foot.rotation.x = kick * -0.6;
    });

    // Sand flies up in a ring at the entrance and at every stomp.
    const since = dance && step % 3 === 0 && step > 0 ? part * STEP : age < 0.75 ? age : -1;
    if (wave.current && waveMat.current) {
      wave.current.visible = since >= 0;
      const k = Math.min(1, since / (dance ? STEP : 0.75));
      wave.current.scale.setScalar(0.35 + k * 1.2);
      waveMat.current.opacity = (1 - k) * 0.9;
    }
    if (aura.current) aura.current.opacity = ease(aura.current.opacity, pose === "cheer" ? 0.75 : pose === "slump" ? 0.12 : 0.4, dt, 6);
  });

  return (
    <group>
      <Glow flat color={color} size={1.15} position={[0, 0.05, 0]} materialRef={aura} />
      <mesh ref={wave} position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.72, 1, 36]} />
        <meshBasicMaterial ref={waveMat} color="#ffcf87" transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={root}>
        <group ref={feet}>
          {[-0.17, 0.17].map((x) => (
            <mesh key={x} position={[x, 0.06, 0.1]} scale={[0.95, 0.55, 1.5]}>
              <sphereGeometry args={[0.12, 12, 8]} />
              <meshStandardMaterial color={color} />
            </mesh>
          ))}
        </group>
        <group ref={body}>
          <mesh geometry={ROBE}>
            <meshStandardMaterial vertexColors roughness={0.8} emissive={CLOTH_GLOW} />
          </mesh>
          <Cloth sheet={SKIRT} color="#f4f1f4" emissive={CLOTH_GLOW} gain={0.45} solid={0.24} />
          {[-1, 1].map((s, i) => (
            <group key={s}>
              <group ref={(g) => { arms.current[i] = g; }} position={[s * SHOULDER_X, SHOULDER_Y, 0]}>
                <mesh geometry={ARM}>
                  <meshStandardMaterial vertexColors roughness={0.8} emissive={CLOTH_GLOW} />
                </mesh>
              </group>
              <mesh ref={(h) => { hands.current[i] = h; }} geometry={HAND}>
                <meshStandardMaterial color={SKIN} roughness={0.7} />
              </mesh>
            </group>
          ))}
          <group ref={beads}>
            <mesh geometry={BEAD_RING}>
              <meshStandardMaterial color={color} vertexColors roughness={0.2} emissive={color} emissiveIntensity={0.25} />
            </mesh>
          </group>

          <group ref={head} position={[0, HEAD_Y, 0]}>
            <mesh scale={[1.05, 1, 1]}>
              <sphereGeometry args={[HEAD_R, 26, 18]} />
              <meshStandardMaterial color={SKIN} roughness={0.7} />
            </mesh>
            <mesh geometry={BEARD}>
              <meshStandardMaterial color={HAIR} roughness={0.95} side={DoubleSide} />
            </mesh>
            <group position={[0, 0.045, 0.375]}>
              <Face motion={motion} item={face} position={[0, 0, 0]} tilt={-0.05} />
              <group rotation={[-0.05, 0, 0]}>
                {face !== "moustache" && (
                  <mesh geometry={MOUSTACHE}>
                    <meshStandardMaterial vertexColors roughness={0.95} />
                  </mesh>
                )}
                <group ref={brows}>
                  {[-0.17, 0.17].map((x) => (
                    <mesh key={x} geometry={BROW} position={[x, 0.152, 0.005]}>
                      <meshStandardMaterial vertexColors roughness={0.95} />
                    </mesh>
                  ))}
                </group>
              </group>
            </group>

            <mesh geometry={CAP} rotation={[-0.1, 0, 0]} scale={[1.04, 1, 1.02]}>
              <meshStandardMaterial map={CHECK} map-repeat={[14, 5]} roughness={0.85} side={DoubleSide} />
            </mesh>
            <Cloth sheet={DRAPE} trim={DRAPE_TASSELS} map={CHECK_BORDER} solid={0.415} flick={drapeFlick} />
            <Cloth sheet={TAIL} trim={TAIL_TASSELS} map={CHECK_BORDER} gain={1.5} solid={0.42} flick={tailFlick} />
            <group ref={agal} position={[0, 0.2, 0]}>
              <mesh geometry={AGAL}>
                <meshStandardMaterial vertexColors roughness={0.55} />
              </mesh>
            </group>
            <group position={[0, 0.35, -0.03]} rotation={[-0.06, 0, 0]} scale={1.02}>
              <Hat id={hat} motion={motion} />
            </group>
          </group>
        </group>
      </group>
      <Particles motion={motion} geometry={GRAIN} color="#e9c07a" rate={walkRate} count={14} size={0.055} life={0.7} lift={0.5} gravity={1.2} y={0.05} spread={0.3} />
      <Particles motion={motion} geometry={GRAIN} color="#ffd98f" rate={sandRate} count={16} size={0.06} life={0.7} lift={1.5} gravity={4} y={0.05} spread={0.75} />
      {FLAG.map((c) => (
        <Particles key={c} motion={motion} geometry={PAPER} color={c} rate={flagRate} count={11} size={0.075} life={1.2} lift={3.3} gravity={4.6} y={0.7} spread={0.75} />
      ))}
    </group>
  );
}
