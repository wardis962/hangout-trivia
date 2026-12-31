"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { SphereGeometry, type Group } from "three";
import { Hat } from "../Accessories";
import { Particles } from "./effects";
import { ease, moveBody, type Motion } from "./motion";
import { Kit, seeded } from "../room/kit";
import { Face, Feet, type CharacterProps } from "./parts";

/** Leaf that grows along +y from its base and curls forward at the tip. */
const LEAF = (() => {
  const geo = new SphereGeometry(1, 12, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const up = (pos.getY(i) + 1) / 2;
    pos.setXYZ(i, pos.getX(i) * 0.105 * (1.15 - up * 0.5), up * 0.62, pos.getZ(i) * 0.035 + up * up * 0.16);
  }
  geo.computeVertexNormals();
  return geo;
})();
const FALLING_LEAF = new SphereGeometry(1, 8, 6).scale(0.55, 1, 0.14);

const LEAVES = Array.from({ length: 13 }, (_, i) => ({
  turn: (i / 13) * Math.PI * 2 + 0.2,
  // Olive leaves are silver on one side.
  green: ["#6f9a52", "#a9c08a", "#4f7d3f"][i % 3],
  size: 0.62 + ((i * 7) % 5) * 0.07,
}));
const OLIVES = [
  { x: -0.4, z: 0.26, color: "#8fae3c" },
  { x: 0.42, z: 0.22, color: "#4a2f4f" },
  { x: 0.05, z: -0.42, color: "#8fae3c" },
  { x: -0.2, z: 0.42, color: "#4a2f4f" },
  { x: 0.24, z: 0.41, color: "#a8bf4a" },
];
const OLIVE = new SphereGeometry(1, 12, 9).scale(0.085, 0.11, 0.085);
/** A round crown of small leaves. */
const CROWN = (() => {
  const kit = new Kit();
  const random = seeded(33);
  const clumps: [number, number, number, number][] = [[0, 0.36, 0, 0.3], [-0.27, 0.22, 0.04, 0.22], [0.27, 0.24, 0.02, 0.23], [0.04, 0.2, 0.2, 0.2], [0, 0.22, -0.22, 0.22]];
  for (const [x, y, z, r] of clumps) {
    kit.ball(r * 0.86, { at: [x, y, z], color: "#3f6634", top: "#6f9a52" }, 12);
    for (let i = 0; i < 34; i++) {
      const a = random() * Math.PI * 2;
      const up = random() * 1.7 - 0.7;
      const flat = Math.sqrt(1 - up * up);
      kit.ball(0.075, {
        at: [x + Math.sin(a) * flat * r, y + up * r, z + Math.cos(a) * flat * r],
        turn: [up < 0 ? 1.9 : 1.1 - up * 0.8, a, random() - 0.5],
        scale: [0.42, 1.25, 0.2],
        color: ["#7fa75c", "#b3c896", "#5c8a47"][i % 3],
      }, 6);
    }
  }
  // Olives between the leaves.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    kit.ball(0.05, { at: [Math.sin(a) * 0.42, 0.13 + (i % 3) * 0.09, Math.cos(a) * 0.36], scale: [0.85, 1.15, 0.85], color: i % 2 ? "#4a2f4f" : "#b4c94e" }, 8);
  }
  return kit.build();
})();
/** The pattern on the pot, and the old twisted trunk. */
const POT = (() => {
  const kit = new Kit();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    if (Math.cos(a) > 0.75) continue;
    kit.box([0.1, 0.1, 0.02], { at: [Math.sin(a) * 0.4, 0.5, Math.cos(a) * 0.4], turn: [0.15, a, Math.PI / 4], color: i % 2 ? "#fff1dc" : "#2b1c22" });
  }
  kit.ring(0.355, 0.016, { at: [0, 0.2, 0], turn: [Math.PI / 2, 0, 0], color: "#ffc62e" }, 28);
  return kit.build();
})();
const TRUNK = (() => {
  const kit = new Kit();
  [[0, 0], [0.03, 0.09], [-0.03, 0.18], [0.02, 0.27]].forEach(([x, y], i) => kit.tube(0.1 - i * 0.015, 0.125 - i * 0.018, 0.12, { at: [x, y + 0.05, 0], turn: [0, i, x * 6], color: "#6b4a32", top: "#8d6a4a" }, 7));
  return kit.build();
})();

const leafRate = (m: Motion): number => (m.moving ? 9 : m.pose === "cheer" ? 14 : 0);
const oliveRate = (m: Motion): number => (!m.moving && m.pose === "cheer" ? 12 : 0);

/** Level 2. An olive tree in a pot: the leaves move on their own, fall as it walks, and it rains olives on a win. */
export default function Sprout({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  const leaves = useRef<Group>(null);
  const crown = useRef<Group>(null);
  const arms = useRef<Group>(null);
  const olives = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    if (body.current) moveBody(body.current, m, t, dt);
    const pose = m.moving ? "idle" : m.pose;
    const droop = pose === "slump" ? 1.3 : pose === "cheer" ? 0.45 : 0.85;
    if (crown.current) {
      crown.current.rotation.z = Math.sin(t * (m.moving ? 9 : 1.9)) * (m.moving ? 0.1 : 0.045);
      const full = pose === "cheer" ? 1.14 + Math.sin(t * 12) * 0.04 : pose === "slump" ? 0.86 : 1;
      crown.current.scale.setScalar(ease(crown.current.scale.x, full, dt, 9));
    }
    leaves.current?.children.forEach((stem, i) => {
      const leaf = stem.children[0];
      const wind = Math.sin(t * (m.moving ? 9 : 2.2) + i * 1.3) * (m.moving ? 0.14 : 0.09);
      leaf.rotation.x = ease(leaf.rotation.x, droop + wind, dt, 8);
    });
    arms.current?.children.forEach((arm, i) => {
      const side = i === 0 ? 1 : -1;
      const wave = pose === "cheer" ? 0.5 + Math.sin(t * 12) * 0.35 : pose === "slump" ? 2.5 : 1.35 + Math.sin(t * 2 + i) * 0.12;
      arm.rotation.z = ease(arm.rotation.z, side * wave, dt, 12);
    });
    olives.current?.children.forEach((o, i) => {
      // They swing on their stems, and ripen in a second for a win.
      o.scale.setScalar(ease(o.scale.x, pose === "cheer" ? 1.5 : pose === "slump" ? 0.55 : 1, dt, 6 - i * 0.6));
      o.rotation.z = Math.sin(t * (m.moving ? 10 : 2) + i * 1.9) * (m.moving ? 0.4 : 0.12);
    });
  });
  return (
    <group>
      <group ref={body}>
        <Feet motion={motion} color="#8a4b2f" />
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.45, 0.33, 0.76, 24]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.92, 0]}>
          <cylinderGeometry args={[0.52, 0.49, 0.16, 24]} />
          <meshStandardMaterial color="#fff1dc" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.46, 20]} />
          <meshStandardMaterial color="#4a2b18" />
        </mesh>
        {hat === "none" ? (
          <>
            <mesh geometry={TRUNK} position={[0, 0.98, 0]}>
              <meshStandardMaterial vertexColors roughness={0.9} />
            </mesh>
            <group ref={crown} position={[0, 1.17, 0]}>
              <mesh geometry={CROWN}>
                <meshStandardMaterial vertexColors roughness={0.6} />
              </mesh>
            </group>
          </>
        ) : (
          // A hat takes the place of the crown, so the leaves come out from under it.
          <group ref={leaves} position={[0, 1, 0]}>
            {LEAVES.map((l) => (
              <group key={l.turn} rotation={[0, l.turn, 0]}>
                <mesh geometry={LEAF} position={[0, 0, 0.27]} rotation={[0.85, 0, 0]} scale={l.size}>
                  <meshStandardMaterial color={l.green} roughness={0.5} />
                </mesh>
              </group>
            ))}
          </group>
        )}
        <mesh geometry={POT}>
          <meshStandardMaterial vertexColors roughness={0.7} />
        </mesh>
        <group ref={arms} position={[0, 0.55, 0.04]}>
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={LEAF} position={[s * 0.38, 0, 0]} rotation={[0, 0, -s * 1.35]} scale={[0.8, 0.62, 0.8]}>
              <meshStandardMaterial color="#6f9a52" roughness={0.5} />
            </mesh>
          ))}
        </group>
        <group ref={olives} position={[0, 1.04, 0]}>
          {OLIVES.map((o) => (
            <group key={o.x} position={[o.x, 0, o.z]}>
              <mesh geometry={OLIVE} position={[0, -0.08, 0]}>
                <meshStandardMaterial color={o.color} roughness={0.2} />
              </mesh>
            </group>
          ))}
        </group>
        <Face motion={motion} item={face} position={[0, 0.6, 0.41]} tilt={0.05} />
        <group position={[0, 1.0, 0]} scale={1.05}>
          <Hat id={hat} motion={motion} />
        </group>
      </group>
      <Particles motion={motion} geometry={FALLING_LEAF} color="#8fb36a" rate={leafRate} size={0.11} life={1.4} lift={0.9} gravity={1.8} y={0.7} spread={0.45} />
      <Particles motion={motion} geometry={OLIVE} color="#a8bf4a" rate={oliveRate} count={14} size={0.75} life={1.2} lift={2.6} gravity={5} y={0.9} spread={0.6} />
    </group>
  );
}
