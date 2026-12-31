"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Float32BufferAttribute, PlaneGeometry, type BufferGeometry, type Group } from "three";
import { Hat } from "../Accessories";
import { moveBody } from "./motion";
import { Face, Feet, type CharacterProps } from "./parts";

const HALF = 0.52;
const DEPTH = 0.36;
const GRID = 48;

/** One side of a cushion: fat in the middle, pinched at the edges, with pointy corners. */
const SIDE = (() => {
  const geo = new PlaneGeometry(2, 2, GRID, GRID);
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

const woven = new Map<string, BufferGeometry>();
/** The cushion with a band of Bedouin weaving above and below the face. Made once per color. */
function sideFor(hex: string): BufferGeometry {
  const known = woven.get(hex);
  if (known) return known;
  const geo = SIDE.clone();
  const [plain, dark, cream, red] = [hex, "#2b1c22", "#fff1dc", "#c8323f"].map((c) => new Color(c));
  const { count } = geo.attributes.position;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const column = i % (GRID + 1);
    const row = Math.floor(i / (GRID + 1));
    const edge = Math.min(row, GRID - row);
    // Diamonds seven rows high, between two thin lines.
    const inBand = edge >= 4 && edge <= 12;
    const diamond = Math.abs(edge - 8) + Math.abs((column % 8) - 4);
    const c = !inBand ? plain : edge === 4 || edge === 12 ? cream : diamond <= 1 ? red : diamond <= 3 ? cream : dark;
    c.toArray(colors, i * 3);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  woven.set(hex, geo);
  return geo;
}

const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

/** Level 1. A cushion from the majlis. */
export default function Puff({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  const side = sideFor(color);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    // Extra squishy: that is its whole personality.
    if (body.current) moveBody(body.current, m, clock.elapsedTime + m.offset, dt, 0.055, 0.42);
  });
  return (
    <group ref={body}>
      <Feet motion={motion} color="#fff1dc" />
      <group position={[0, 0.66, 0]} rotation={[-0.14, 0, 0]}>
        <mesh geometry={side}>
          <meshStandardMaterial vertexColors emissive={color} emissiveIntensity={0.08} roughness={0.9} />
        </mesh>
        <mesh geometry={side} rotation={[0, Math.PI, 0]}>
          <meshStandardMaterial vertexColors emissive={color} emissiveIntensity={0.08} roughness={0.9} />
        </mesh>
        {CORNERS.map(([x, y]) => (
          <mesh key={`${x}${y}`} position={[x * HALF, y * HALF, 0]}>
            <icosahedronGeometry args={[0.095, 1]} />
            <meshStandardMaterial color="#fff1dc" flatShading />
          </mesh>
        ))}
        <Face motion={motion} item={face} position={[0, 0.1, 0.35]} tilt={-0.1} />
      </group>
      <group position={[0, 1.06, -0.05]} scale={0.95}>
        <Hat id={hat} motion={motion} />
      </group>
    </group>
  );
}
