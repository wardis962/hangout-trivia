"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import type { Group } from "three";
import { Hat } from "../Accessories";
import { moveBody } from "./motion";
import { Face, Feet, type CharacterProps } from "./parts";

const MARSHMALLOWS = [
  { x: -0.15, z: 0.08, turn: 0.4 },
  { x: 0.14, z: 0.12, turn: -0.5 },
  { x: 0.02, z: -0.16, turn: 0.1 },
];

/** Common. A mug of cocoa. */
export default function Mugsy({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  const floats = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    if (body.current) moveBody(body.current, m, t, dt);
    const lively = m.moving || m.pose === "cheer" ? 3 : 1;
    floats.current?.children.forEach((c, i) => {
      c.position.y = 1.06 + Math.sin(t * 2 * lively + i * 2.1) * 0.02 * lively;
    });
  });
  return (
    <group ref={body}>
      <Feet motion={motion} color="#7a4a2a" />
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.47, 0.41, 0.92, 28, 1, true]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} roughness={0.3} side={2} />
      </mesh>
      <mesh position={[0, 0.15, 0]} scale={[1, 0.25, 1]}>
        <sphereGeometry args={[0.41, 24, 10]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.46, 0.045, 10, 28]} />
        <meshStandardMaterial color="#fff1dc" roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 24]} />
        <meshStandardMaterial color="#6b3a1f" roughness={0.35} />
      </mesh>
      <mesh position={[0.52, 0.6, -0.02]} scale={[0.85, 1.1, 1]}>
        <torusGeometry args={[0.2, 0.065, 10, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} roughness={0.3} />
      </mesh>
      {hat === "none" && (
        <group ref={floats}>
          {MARSHMALLOWS.map((p) => (
            <RoundedBox key={p.x} args={[0.2, 0.15, 0.2]} radius={0.055} smoothness={2} position={[p.x, 1.06, p.z]} rotation={[0.1, p.turn, 0.1]}>
              <meshStandardMaterial color="#fff6ea" />
            </RoundedBox>
          ))}
        </group>
      )}
      <Face motion={motion} item={face} position={[0, 0.68, 0.45]} tilt={-0.05} />
      <group position={[0, 1.07, 0]} scale={1.15}>
        <Hat id={hat} motion={motion} />
      </group>
    </group>
  );
}
