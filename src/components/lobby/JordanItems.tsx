"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { DataTexture, Float32BufferAttribute, LinearFilter, OctahedronGeometry, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { ADD_LIGHT, Glow, Particles } from "./characters/effects";
import { ease, type Motion, type MotionRef } from "./characters/motion";
import { Kit, glowDiscs, seeded, type Paint, type Vec3 } from "./room/kit";

const cheering = (m: Motion): boolean => !m.moving && m.pose === "cheer";

// ---- Petra Crown: the Treasury, cut out of a ring of rose cliffs ----

const ROSE = { dark: "#8f3b30", rock: "#b95440", mid: "#d9826a", light: "#f3b594" };

/** Where the candles stand on the ledge, in degrees from the front. */
const CANDLES = [-22, 22, -50, 50, -88, 88, -130, 130, 180];
const candleAt = (degrees: number, y: number): Vec3 => {
  const a = (degrees * Math.PI) / 180;
  return [Math.sin(a) * 0.385, y, Math.cos(a) * 0.385];
};

const PETRA = (() => {
  const kit = new Kit();
  const random = seeded(7);
  const flat: Vec3 = [Math.PI / 2, 0, 0];

  // The ledge, and the colored layers the stone is famous for.
  kit.tube(0.425, 0.39, 0.06, { at: [0, 0.03, 0], color: ROSE.rock, top: ROSE.mid }, 28);
  kit.tube(0.35, 0.36, 0.07, { at: [0, 0.09, 0], color: ROSE.mid, top: ROSE.light }, 24);
  kit.ring(0.355, 0.012, { at: [0, 0.085, 0], turn: flat, color: ROSE.dark }, 28);

  // Cliffs around the sides and the back, lower toward the back.
  for (let i = 0; i < 11; i++) {
    const a = ((52 + (i / 10) * 256) * Math.PI) / 180;
    const back = (1 - Math.cos(a)) / 2;
    const h = 0.44 - back * 0.2 + random() * 0.09;
    const paint: Paint = {
      at: [Math.sin(a) * 0.27, 0.1 + h / 2, Math.cos(a) * 0.27],
      turn: [0, a + (random() - 0.5) * 0.5, (random() - 0.5) * 0.12],
      color: i % 2 ? ROSE.rock : ROSE.dark,
      top: i % 2 ? ROSE.light : ROSE.mid,
    };
    kit.tube(0.065 + random() * 0.03, 0.115, h, paint, 5);
  }

  // The wall the front is carved from.
  kit.soft([0.54, 0.46, 0.12], { at: [0, 0.33, 0.2], color: ROSE.dark, top: ROSE.rock }, 0.03);

  kit.within({ at: [0, 0, 0.27] }, () => {
    const column = (x: number, y: number, height: number, r: number): void => {
      kit.tube(r, r, height, { at: [x, y + height / 2, 0], color: ROSE.mid, top: ROSE.light }, 8);
      kit.box([r * 2.7, 0.014, r * 2.7], { at: [x, y + height, 0], color: ROSE.light });
    };
    const gable = (x: number, y: number, half: number, height: number): void =>
      // A three-sided tube on its side.
      kit.tube(1, 1, 0.06, { at: [x, y + height / 3, 0], turn: [-Math.PI / 2, 0, 0], scale: [half / 0.866, 1, height / 1.5], color: ROSE.light }, 3);

    // Below: six columns, the door, and the gable.
    kit.box([0.095, 0.17, 0.02], { at: [0, 0.185, -0.004], color: "#2f0f12" });
    for (const x of [-0.235, -0.15, -0.075, 0.075, 0.15, 0.235]) column(x, 0.1, 0.19, 0.02);
    kit.box([0.55, 0.028, 0.07], { at: [0, 0.308, 0], color: ROSE.light });
    gable(0, 0.322, 0.185, 0.062);

    // Above: the round little temple between two halves of a broken gable.
    kit.box([0.56, 0.018, 0.07], { at: [0, 0.385, -0.01], color: ROSE.mid });
    kit.tube(0.05, 0.05, 0.13, { at: [0, 0.455, 0], color: ROSE.rock }, 12);
    for (const a of [-1, -0.35, 0.35, 1]) kit.tube(0.012, 0.012, 0.13, { at: [Math.sin(a) * 0.062, 0.455, Math.cos(a) * 0.062], color: ROSE.light }, 6);
    kit.tube(0.078, 0.078, 0.016, { at: [0, 0.525, 0], color: ROSE.light }, 14);
    kit.tube(0.012, 0.075, 0.065, { at: [0, 0.565, 0], color: ROSE.mid, top: ROSE.light }, 14);
    kit.ball(0.03, { at: [0, 0.615, 0], scale: [1, 1.15, 1], color: "#ffc62e", top: "#ffe48a" }, 10);
    for (const s of [-1, 1]) {
      kit.box([0.12, 0.13, 0.03], { at: [s * 0.195, 0.455, -0.02], color: ROSE.dark });
      for (const x of [0.145, 0.245]) column(s * x, 0.394, 0.12, 0.015);
      kit.box([0.15, 0.018, 0.06], { at: [s * 0.195, 0.527, 0], color: ROSE.light });
      gable(s * 0.195, 0.536, 0.072, 0.045);
    }
  });

  for (const c of CANDLES) kit.tube(0.02, 0.023, 0.045, { at: candleAt(c, 0.08), color: "#fff1dc" }, 8);
  return kit.build();
})();

const FLAMES = (() => {
  const kit = new Kit();
  for (const c of CANDLES) kit.ball(0.02, { at: candleAt(c, 0.128), scale: [0.8, 1.7, 0.8], color: "#ffb02e", top: "#fffbe0" }, 7);
  return kit.build();
})();

const CANDLELIGHT = glowDiscs([
  ...CANDLES.filter((c) => Math.abs(c) < 80).map((c) => {
    const [x, y, z] = candleAt(c, 0.14);
    return { at: [x, y, z + 0.03] as Vec3, rx: 0.17, ry: 0.19, color: "#ff9a3c", strength: 0.75, flat: false };
  }),
  // Out of the door.
  { at: [0, 0.19, 0.3], rx: 0.1, ry: 0.13, color: "#ffc45e", strength: 1, flat: false },
]);
const DUST = new OctahedronGeometry(1, 0);
const dustRate = (m: Motion): number => (cheering(m) ? 22 : 0);

export function PetraCrown({ motion }: { motion: MotionRef }) {
  const flames = useRef<Mesh>(null);
  const light = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime + motion.current.offset;
    const flicker = Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.05;
    if (light.current) light.current.opacity = ease(light.current.opacity, (cheering(motion.current) ? 1 : 0.6) + flicker, dt, 14);
    if (flames.current) flames.current.position.y = flicker * 0.03;
  });
  return (
    <group>
      <mesh geometry={PETRA}>
        <meshStandardMaterial vertexColors roughness={0.85} emissive="#5a1c14" emissiveIntensity={0.35} flatShading />
      </mesh>
      <mesh ref={flames} geometry={FLAMES}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <mesh geometry={CANDLELIGHT} renderOrder={1}>
        <meshBasicMaterial ref={light} vertexColors transparent opacity={0.6} {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
      </mesh>
      <Particles motion={motion} geometry={DUST} color="#ffcf4a" rate={dustRate} count={26} size={0.045} life={1.1} lift={1.5} gravity={3} y={0.35} spread={0.4} />
    </group>
  );
}

// ---- Nashama Shades: the flag, one half on each eye ----

const EYE_X = 0.17;
const LENS = { w: 0.148, h: 0.112 };
/** Half the width of a lens at height y: a rectangle with very round corners. */
const lensHalf = (y: number, grow = 0): number => (LENS.w + grow) * Math.max(0, 1 - Math.abs(y / (LENS.h + grow)) ** 3) ** (1 / 3);

/** The part of a lens between two heights. */
function band(from: number, to: number, grow = 0): [number, number][] {
  const right: [number, number][] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const y = from + ((to - from) * i) / steps;
    right.push([lensHalf(y, grow), y]);
  }
  return [...right, ...right.map(([x, y]): [number, number] => [-x, y]).reverse()];
}
const whole = (grow = 0): [number, number][] => band(-LENS.h - grow, LENS.h + grow, grow);

/** Seven points, like the star on the flag. */
const SEVEN_POINTS = Array.from({ length: 14 }, (_, i): [number, number] => {
  const r = i % 2 ? 0.034 : 0.074;
  const a = -(i / 14) * Math.PI * 2;
  return [Math.sin(a) * r, Math.cos(a) * r];
});

const LENSES = (() => {
  const kit = new Kit();
  kit.within({ at: [-EYE_X, 0, 0] }, () => {
    kit.poly(whole(), { color: "#d3212f" });
    kit.poly(SEVEN_POINTS, { at: [0, 0, 0.004], color: "#ffffff" });
  });
  kit.within({ at: [EYE_X, 0, 0] }, () => {
    const third = LENS.h / 3;
    kit.poly(band(third, LENS.h), { color: "#17131a" });
    kit.poly(band(-third, third), { color: "#ffffff" });
    kit.poly(band(-LENS.h, -third), { color: "#0f8f4b" });
  });
  return kit.build();
})();

const RIMS = (() => {
  const kit = new Kit();
  for (const s of [-1, 1]) {
    // A string of beads this close together is a smooth rim that follows any shape.
    const edge = whole(0.006);
    edge.forEach(([x, y], i) => {
      const [nx, ny] = edge[(i + 1) % edge.length];
      const length = Math.hypot(nx - x, ny - y);
      if (length < 0.0001) return;
      const turn: Vec3 = [0, 0, Math.atan2(ny - y, nx - x) - Math.PI / 2];
      kit.tube(0.014, 0.014, length + 0.008, { at: [s * EYE_X + (x + nx) / 2, (y + ny) / 2, 0], turn, color: "#ffc62e" }, 6);
    });
    // The hinge.
    kit.soft([0.05, 0.035, 0.03], { at: [s * (EYE_X + LENS.w + 0.015), 0.045, -0.012], color: "#ffc62e" }, 0.01);
  }
  kit.soft([0.05, 0.026, 0.026], { at: [0, 0.03, 0.002], color: "#ffc62e" }, 0.01);
  return kit.build();
})();

/** One slanted streak of light on black. Black adds nothing, so only the streak shows. */
const SHINE = (() => {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const across = (x - y * 0.4) / size - 0.3;
      const wide = Math.max(0, 1 - Math.abs(across) / 0.09);
      const thin = Math.max(0, 1 - Math.abs(across - 0.16) / 0.03);
      const v = Math.round(Math.min(1, wide + thin * 0.7) * 255);
      data.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
})();

/** Both lenses as one sheet, with uv running once across the pair. */
const SHEET = (() => {
  const kit = new Kit();
  for (const s of [-1, 1]) kit.poly(whole(), { at: [s * EYE_X, 0, 0], color: "#ffffff" });
  const geo = kit.build();
  const position = geo.attributes.position;
  const wide = (EYE_X + LENS.w) * 2;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / wide + 0.5;
    uv[i * 2 + 1] = position.getY(i) / (LENS.h * 2) + 0.5;
  }
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return geo;
})();

export function NashamaShades({ motion }: { motion: MotionRef }) {
  const party = useRef<Group>(null);
  const flash = useRef<MeshBasicMaterial>(null);
  const left = useRef<MeshBasicMaterial>(null);
  const right = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const on = cheering(motion.current);
    const t = clock.elapsedTime;
    // The texture is shared, so everyone's streak moves together.
    SHINE.offset.x = 1.1 - ((t % 2.6) / 0.9) * 2.2;
    if (party.current) party.current.visible = on;
    if (!on) return;
    const beat = Math.max(0, Math.sin((t + motion.current.offset) * 9));
    if (flash.current) flash.current.opacity = beat ** 3 * 0.55;
    if (left.current) left.current.opacity = beat ** 2;
    if (right.current) right.current.opacity = beat ** 2;
  });
  return (
    <group position={[0, 0, 0.098]}>
      <mesh geometry={LENSES}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <mesh geometry={RIMS}>
        <meshStandardMaterial vertexColors emissive="#b36b00" emissiveIntensity={0.35} roughness={0.25} metalness={0.3} />
      </mesh>
      <mesh geometry={SHEET} position={[0, 0, 0.008]} renderOrder={1}>
        <meshBasicMaterial map={SHINE} transparent opacity={0.75} {...ADD_LIGHT} depthWrite={false} />
      </mesh>
      <group ref={party} visible={false}>
        <mesh geometry={SHEET} position={[0, 0, 0.01]} renderOrder={1}>
          <meshBasicMaterial ref={flash} transparent opacity={0} {...ADD_LIGHT} depthWrite={false} />
        </mesh>
        <Glow color="#fff0b8" size={0.2} position={[-0.28, 0.09, 0.03]} materialRef={left} />
        <Glow color="#fff0b8" size={0.2} position={[0.28, 0.09, 0.03]} materialRef={right} />
      </group>
    </group>
  );
}
