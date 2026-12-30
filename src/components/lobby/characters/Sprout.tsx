"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { SphereGeometry, type Group } from "three";
import { Hat } from "../Accessories";
import { Particles } from "./effects";
import { ease, moveBody, type Motion } from "./motion";
import { Face, Feet, type CharacterProps } from "./parts";

/** Leaf that grows along +y from its base and curls forward at the tip. */
const LEAF = (() => {
  const geo = new SphereGeometry(1, 12, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const up = (pos.getY(i) + 1) / 2;
    pos.setXYZ(i, pos.getX(i) * 0.16 * (1.15 - up * 0.5), up * 0.62, pos.getZ(i) * 0.035 + up * up * 0.16);
  }
  geo.computeVertexNormals();
  return geo;
})();
const FALLING_LEAF = new SphereGeometry(1, 8, 6).scale(0.55, 1, 0.14);

const LEAVES = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ turn: (i / 7) * Math.PI * 2 + 0.45, green: ["#4cc38a", "#2f9e63", "#7ddc7a"][i % 3] }));
const FLOWERS = [
  { x: -0.36, z: 0.22, color: "#ff9ac1" },
  { x: 0.38, z: 0.16, color: "#ffe08a" },
  { x: 0.05, z: -0.4, color: "#ffffff" },
];

const leafRate = (m: Motion): number => (m.moving ? 9 : m.pose === "cheer" ? 14 : 0);

/** Rare. A potted plant: leaves move on their own, fall as it walks, and it blooms on a win. */
export default function Sprout({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  const leaves = useRef<Group>(null);
  const arms = useRef<Group>(null);
  const flowers = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    if (body.current) moveBody(body.current, m, t, dt);
    const pose = m.moving ? "idle" : m.pose;
    const droop = pose === "slump" ? 1.3 : pose === "cheer" ? 0.45 : 0.85;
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
    flowers.current?.children.forEach((f, i) => {
      // Buds most of the time, full flowers on a win.
      f.scale.setScalar(ease(f.scale.x, pose === "cheer" ? 1.5 : pose === "slump" ? 0.15 : 0.5, dt, 5 - i));
      f.rotation.y += dt * (pose === "cheer" ? 3 : 0.3);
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
        <group ref={leaves} position={[0, 1, 0]}>
          {LEAVES.map((l) => (
            <group key={l.turn} rotation={[0, l.turn, 0]}>
              <mesh geometry={LEAF} position={[0, 0, hat === "none" ? 0.12 : 0.26]} rotation={[0.85, 0, 0]}>
                <meshStandardMaterial color={l.green} roughness={0.5} />
              </mesh>
            </group>
          ))}
        </group>
        {hat === "none" && (
          <mesh geometry={LEAF} position={[0, 1, 0]} scale={[1.1, 1.05, 1.1]}>
            <meshStandardMaterial color="#8be88a" roughness={0.5} />
          </mesh>
        )}
        <group ref={arms} position={[0, 0.55, 0.04]}>
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={LEAF} position={[s * 0.38, 0, 0]} rotation={[0, 0, -s * 1.35]} scale={[0.8, 0.62, 0.8]}>
              <meshStandardMaterial color="#4cc38a" roughness={0.5} />
            </mesh>
          ))}
        </group>
        <group ref={flowers} position={[0, 1.08, 0]}>
          {FLOWERS.map((f) => (
            <group key={f.x} position={[f.x, 0, f.z]} scale={0.5}>
              {[0, 1, 2, 3, 4].map((i) => {
                const a = (i / 5) * Math.PI * 2;
                return (
                  <mesh key={i} position={[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1]} scale={[1, 0.5, 1]}>
                    <sphereGeometry args={[0.075, 8, 6]} />
                    <meshStandardMaterial color={f.color} />
                  </mesh>
                );
              })}
              <mesh position={[0, 0.03, 0]}>
                <sphereGeometry args={[0.06, 8, 6]} />
                <meshStandardMaterial color="#ffb347" emissive="#ff9a1f" emissiveIntensity={0.4} />
              </mesh>
            </group>
          ))}
        </group>
        <Face motion={motion} item={face} position={[0, 0.6, 0.41]} tilt={0.05} />
        <group position={[0, 1.0, 0]} scale={1.05}>
          <Hat id={hat} motion={motion} />
        </group>
      </group>
      <Particles motion={motion} geometry={FALLING_LEAF} color="#6fd67a" rate={leafRate} size={0.11} life={1.4} lift={0.9} gravity={1.8} y={0.7} spread={0.45} />
    </group>
  );
}
