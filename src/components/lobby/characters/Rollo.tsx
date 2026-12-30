"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import {
  CapsuleGeometry,
  OctahedronGeometry,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Hat } from "../Accessories";
import { ADD_LIGHT, Glow, Particles } from "./effects";
import { LEAN, ease, type Motion } from "./motion";
import { Face, type CharacterProps } from "./parts";

const HALF = 0.46;
const CENTER_Y = 0.72;
const ROLL_SPEED = 7;

/** The twelve edges as one mesh, so the prismatic frame costs one draw call. */
const FRAME = (() => {
  const parts = [];
  const e = HALF - 0.035;
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const bar = () => new CapsuleGeometry(0.045, HALF * 2 - 0.09, 3, 8);
      parts.push(bar().translate(a * e, 0, b * e));
      parts.push(bar().rotateX(Math.PI / 2).translate(a * e, b * e, 0));
      parts.push(bar().rotateZ(Math.PI / 2).translate(0, a * e, b * e));
    }
  }
  return mergeGeometries(parts);
})();
const GEM = new OctahedronGeometry(1);

/** Pip grid. `on` lists the rolls that show each pip. */
const PIPS: { x: number; y: number; on: readonly number[] }[] = [
  { x: 0, y: 0, on: [1, 3, 5] },
  { x: -1, y: -1, on: [2, 3, 4, 5, 6] },
  { x: 1, y: 1, on: [2, 3, 4, 5, 6] },
  { x: 1, y: -1, on: [4, 5, 6] },
  { x: -1, y: 1, on: [4, 5, 6] },
  { x: -1, y: 0, on: [6] },
  { x: 1, y: 0, on: [6] },
];
/** Sides that carry live pips. The front carries the face. */
const SIDES: { rotation: [number, number, number]; add: number }[] = [
  { rotation: [-Math.PI / 2, 0, 0], add: 0 },
  { rotation: [0, Math.PI / 2, 0], add: 2 },
  { rotation: [0, -Math.PI / 2, 0], add: 4 },
  { rotation: [0, Math.PI, 0], add: 1 },
];

const trailRate = (m: Motion): number => (m.moving ? 22 : 2.5);
const winRate = (m: Motion): number => (!m.moving && m.pose === "cheer" ? 40 : 0);

/** Legendary. A living die: drops in from the sky, tumbles as it walks, and wins with a show. */
export default function Rollo({ color, hat, face, motion }: CharacterProps) {
  const root = useRef<Group>(null);
  const cube = useRef<Group>(null);
  const hatRef = useRef<Group>(null);
  const pips = useRef<Group>(null);
  const gems = useRef<Group>(null);
  const wave = useRef<Mesh>(null);
  const waveMat = useRef<MeshBasicMaterial>(null);
  const frame = useRef<MeshStandardMaterial>(null);
  const aura = useRef<MeshBasicMaterial>(null);
  const born = useRef(0);
  const cheerFor = useRef(0);
  const roll = useRef(0);
  const hoverY = useRef(0);
  const lean = useRef(0);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    const pose = m.moving ? "idle" : m.pose;
    born.current += dt;
    cheerFor.current = pose === "cheer" ? cheerFor.current + dt : 0;

    // Entrance: falls for half a second, then bounces.
    const age = born.current;
    const drop = age < 0.5 ? 5 * (1 - (age / 0.5) ** 2) : age < 0.95 ? Math.sin(((age - 0.5) / 0.45) * Math.PI) * 0.45 : 0;

    // Win show, looping: leap with a full spin, land, shockwave.
    const beat = cheerFor.current % 1.5;
    const leaping = pose === "cheer" && beat < 0.75;
    const leap = leaping ? Math.sin((beat / 0.75) * Math.PI) * 0.95 : 0;

    if (m.moving) roll.current += dt * ROLL_SPEED;
    else {
      // Finish the turn, so it always comes to rest with its face up front.
      const rest = Math.ceil(roll.current / (Math.PI * 2) - 0.05) * Math.PI * 2;
      roll.current = ease(roll.current, rest, dt, 9);
      if (Math.abs(rest - roll.current) < 0.01) roll.current = 0;
    }
    // A tilted square is taller: ride up on the corners.
    const extent = HALF * (Math.abs(Math.cos(roll.current)) + Math.abs(Math.sin(roll.current)));

    if (root.current) {
      hoverY.current = ease(hoverY.current, pose === "slump" ? 0 : 0.07 + Math.sin(t * 2) * 0.05, dt, 8);
      root.current.position.y = drop + leap + hoverY.current;
    }
    if (cube.current) {
      lean.current = ease(lean.current, pose === "slump" ? -0.12 : LEAN, dt, 8);
      cube.current.position.y = CENTER_Y - HALF + extent;
      cube.current.rotation.x = lean.current + roll.current;
      cube.current.rotation.y = leaping ? (beat / 0.75) * Math.PI * 2 : 0;
      cube.current.rotation.z = pose === "thinking" ? Math.sin(t * 3) * 0.16 : 0;
    }
    if (hatRef.current) {
      // Sits on the leaning top face, or rides on whatever corner is highest during a roll.
      const rolling = roll.current !== 0;
      const h = hatRef.current;
      h.position.y = ease(h.position.y, CENTER_Y - HALF + extent + (rolling ? extent : HALF * Math.cos(lean.current)), dt, 25);
      h.position.z = ease(h.position.z, rolling ? 0 : HALF * Math.sin(lean.current), dt, 15);
      h.rotation.x = ease(h.rotation.x, rolling ? 0 : lean.current, dt, 15);
    }

    // Pips: rolling through numbers while thinking, all sixes on a win, ones after a loss.
    const shown = pose === "cheer" ? 6 : pose === "slump" ? 1 : pose === "thinking" ? Math.floor(t * 7) : Math.floor(t / 2.5);
    pips.current?.children.forEach((side, s) => {
      const value = pose === "cheer" || pose === "slump" ? shown : ((shown + SIDES[s].add) % 6) + 1;
      side.children.forEach((pip, i) => {
        pip.scale.setScalar(ease(pip.scale.x, PIPS[i].on.includes(value) ? 1 : 0.001, dt, 18));
      });
    });

    const dim = pose === "slump" ? 0.25 : 1;
    const hue = (t * (pose === "cheer" ? 0.6 : 0.12)) % 1;
    if (frame.current) {
      frame.current.color.setHSL(hue, 0.9, 0.35);
      frame.current.emissive.setHSL(hue, 0.95, 0.5);
      frame.current.emissiveIntensity = 0.8 * dim;
    }
    if (aura.current) {
      aura.current.color.setHSL((hue + 0.1) % 1, 0.9, 0.55);
      aura.current.opacity = ease(aura.current.opacity, (pose === "cheer" ? 0.9 : 0.6) * dim, dt, 6);
    }
    gems.current?.children.forEach((gem, i) => {
      const a = t * (pose === "cheer" ? 5 : 1.4) + (i / 3) * Math.PI * 2;
      const r = pose === "cheer" ? 0.95 : 0.78;
      gem.position.set(Math.cos(a) * r, 0.75 + Math.sin(a * 2 + i) * 0.18 + leap * 0.5, Math.sin(a) * r);
      gem.rotation.y = t * 3;
      gem.scale.setScalar(0.085 * (pose === "slump" ? 0.4 : 1));
    });

    // Shockwave on every landing, including the entrance.
    const sinceLanding = pose === "cheer" && beat >= 0.75 ? beat - 0.75 : age >= 0.5 && age < 1.2 ? age - 0.5 : -1;
    if (wave.current && waveMat.current) {
      wave.current.visible = sinceLanding >= 0;
      const k = Math.min(1, sinceLanding / 0.65);
      wave.current.scale.setScalar(0.4 + k * 1.5);
      waveMat.current.opacity = 1 - k;
      waveMat.current.color.setHSL(hue, 0.95, 0.65);
    }
  });

  return (
    <group>
      <Glow flat color="#ffffff" size={1.35} position={[0, 0.05, 0]} materialRef={aura} />
      <mesh ref={wave} position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.8, 1, 40]} />
        <meshBasicMaterial ref={waveMat} transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={root}>
        <group ref={cube} position={[0, CENTER_Y, 0]}>
          <RoundedBox args={[HALF * 2, HALF * 2, HALF * 2]} radius={0.12} smoothness={3}>
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.18} roughness={0.12} metalness={0.15} />
          </RoundedBox>
          <mesh geometry={FRAME}>
            <meshStandardMaterial ref={frame} roughness={0.15} />
          </mesh>
          <group ref={pips}>
            {SIDES.map((s) => (
              <group key={s.add} rotation={s.rotation}>
                {PIPS.map((p) => (
                  <mesh key={`${p.x}${p.y}`} position={[p.x * 0.2, p.y * 0.2, HALF]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.07, 0.07, 0.03, 14]} />
                    <meshBasicMaterial color="#fff3c9" toneMapped={false} />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
          <Face motion={motion} item={face} position={[0, 0.06, HALF + 0.01]} tilt={0} />
        </group>
        <group ref={hatRef} position={[0, CENTER_Y + HALF, 0]} scale={1.02}>
          <Hat id={hat} motion={motion} />
        </group>
      </group>
      <group ref={gems}>
        {["#ff5fa2", "#5fe0ff", "#ffe066"].map((c) => (
          <mesh key={c} geometry={GEM} scale={0.085}>
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} roughness={0.2} flatShading />
          </mesh>
        ))}
      </group>
      <Particles motion={motion} geometry={GEM} color="#ffffff" rate={trailRate} count={26} size={0.075} life={1} lift={0.45} y={0.15} rainbow />
      <Particles motion={motion} geometry={GEM} color="#ffffff" rate={winRate} count={40} size={0.1} life={1.2} lift={3.4} gravity={5} y={0.5} spread={0.8} rainbow />
    </group>
  );
}
