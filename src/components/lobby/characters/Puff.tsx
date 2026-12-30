"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { PlaneGeometry, type Group } from "three";
import { Hat } from "../Accessories";
import { moveBody } from "./motion";
import { Face, Feet, type CharacterProps } from "./parts";

const HALF = 0.52;
const DEPTH = 0.36;

/** One side of a cushion: fat in the middle, pinched at the edges, with pointy corners. */
const SIDE = (() => {
  const geo = new PlaneGeometry(2, 2, 18, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i);
    pos.setXYZ(
      i,
      u * HALF * (1 - 0.12 * (1 - v * v)),
      v * HALF * (1 - 0.12 * (1 - u * u)),
      DEPTH * Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), 0.42),
    );
  }
  geo.computeVertexNormals();
  return geo;
})();

const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

/** Common. A sofa cushion. */
export default function Puff({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    // Extra squishy: that is its whole personality.
    if (body.current) moveBody(body.current, m, clock.elapsedTime + m.offset, dt, 0.055, 0.42);
  });
  return (
    <group ref={body}>
      <Feet motion={motion} color="#fff1dc" />
      <group position={[0, 0.66, 0]} rotation={[-0.14, 0, 0]}>
        <mesh geometry={SIDE}>
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} roughness={0.9} />
        </mesh>
        <mesh geometry={SIDE} rotation={[0, Math.PI, 0]}>
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} roughness={0.9} />
        </mesh>
        {CORNERS.map(([x, y]) => (
          <mesh key={`${x}${y}`} position={[x * HALF, y * HALF, 0]}>
            <icosahedronGeometry args={[0.095, 1]} />
            <meshStandardMaterial color="#fff1dc" flatShading />
          </mesh>
        ))}
        <mesh position={[0, -0.23, 0.315]} scale={[1, 1, 0.5]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color="#ffd27f" />
        </mesh>
        <Face motion={motion} item={face} position={[0, 0.1, 0.35]} tilt={-0.1} />
      </group>
      <group position={[0, 1.06, -0.05]} scale={0.95}>
        <Hat id={hat} motion={motion} />
      </group>
    </group>
  );
}
