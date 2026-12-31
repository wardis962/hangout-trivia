"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, Float32BufferAttribute, type Group } from "three";
import { Hat } from "../Accessories";
import { Kit, seeded } from "../room/kit";
import { moveBody } from "./motion";
import { Face, Feet, type CharacterProps } from "./parts";

const R = 0.48;
const MIDDLE = 0.7;

/** Fried just right: a crumbly crust, sesame, and bits of green. */
const BALL = (() => {
  const kit = new Kit();
  const random = seeded(12);
  kit.ball(R, { at: [0, MIDDLE, 0], color: "#b06f28", top: "#e3aa55" }, 26);
  const onBall = (count: number, draw: (at: [number, number, number], turn: [number, number, number], i: number) => void): void => {
    for (let i = 0; i < count; i++) {
      const up = -0.35 + random() * 1.3;
      const a = random() * Math.PI * 2;
      const flat = Math.sqrt(Math.max(0, 1 - Math.min(1, up) ** 2));
      const n = [Math.sin(a) * flat, Math.min(1, up), Math.cos(a) * flat];
      // The face stays clean.
      if (n[2] > 0.72 && Math.abs(n[1] - 0.1) < 0.5) continue;
      draw([n[0] * R, MIDDLE + n[1] * R, n[2] * R], [Math.acos(n[1]), 0, 0].map((v, k) => (k === 1 ? a : v)) as [number, number, number], i);
    }
  };
  onBall(150, (at, _turn, i) => kit.ball(0.022 + random() * 0.03, { at, color: ["#b57530", "#d39a48", "#c4873a", "#e6b465"][i % 4] }, 5));
  onBall(44, (at) => kit.ball(0.022, { at: [at[0] * 1.07, MIDDLE + (at[1] - MIDDLE) * 1.07, at[2] * 1.07], turn: [random() * 3, random() * 3, 0], scale: [1.5, 0.7, 0.9], color: "#fff0cf" }, 6));
  onBall(30, (at) => kit.box([0.045, 0.018, 0.03], { at: [at[0] * 1.06, MIDDLE + (at[1] - MIDDLE) * 1.06, at[2] * 1.06], turn: [random() * 3, random() * 3, 0], color: "#5fae4a" }));
  return kit.build();
})();

/** The paper it is sold in, cut with a zigzag. */
const PAPER = (() => {
  const columns = 72;
  const points: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= columns; i++) {
    const a = (i / columns) * Math.PI * 2;
    const tooth = Math.abs(((i / 6) % 1) - 0.5) * 2;
    const crease = Math.sin(a * 6) * 0.012;
    const front = (1 + Math.cos(a)) / 2;
    for (const [r, y] of [[0.3, 0.09], [0.45 + crease, 0.32], [0.545 + crease, 0.5 - front * 0.06 + tooth * 0.07]]) points.push(Math.sin(a) * r, y, Math.cos(a) * r);
    if (i === columns) continue;
    for (const row of [0, 1]) {
      const k = i * 3 + row;
      faces.push(k, k + 3, k + 1, k + 1, k + 3, k + 4);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(points, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
})();

/** Level 1. A falafel in its paper. */
export default function Falafel({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    if (body.current) moveBody(body.current, motion.current, clock.elapsedTime + motion.current.offset, dt, 0.035, 0.4);
  });
  return (
    <group ref={body}>
      <Feet motion={motion} color="#6b3a18" />
      <mesh geometry={BALL}>
        <meshStandardMaterial vertexColors roughness={0.85} emissive="#6b3a10" emissiveIntensity={0.3} />
      </mesh>
      <mesh geometry={PAPER}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} roughness={0.8} side={2} />
      </mesh>
      <Face motion={motion} item={face} position={[0, 0.79, 0.465]} tilt={-0.12} />
      <group position={[0, 1.08, 0]} scale={1.02}>
        <Hat id={hat} motion={motion} />
      </group>
    </group>
  );
}
