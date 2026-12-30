"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Float32BufferAttribute, LatheGeometry, Vector2, type BufferGeometry, type Group } from "three";
import { Hat } from "../Accessories";
import { ease, moveBody } from "./motion";
import { Face, Feet, type CharacterProps } from "./parts";

const lathe = (points: [number, number][]) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 24);

const BASE: [number, number][] = [[0, 0.1], [0.26, 0.12], [0.42, 0.24], [0.5, 0.45], [0.49, 0.68], [0.42, 0.9]];
const FLAME = lathe([...BASE, [0.3, 1.1], [0.19, 1.28], [0.1, 1.46], [0, 1.68]]);
/** Rounded off, so the tip does not poke through a hat. */
const FLAME_HATTED = lathe([...BASE, [0.33, 1.05], [0.2, 1.14], [0, 1.18]]);
const LICK = lathe([[0, 0], [0.1, 0.06], [0.13, 0.17], [0.08, 0.31], [0, 0.48]]);

const LICKS = [
  { x: -0.36, y: 0.72, z: -0.08, tilt: 0.28, size: 1.05 },
  { x: 0.36, y: 0.66, z: -0.08, tilt: -0.28, size: 1.15 },
  { x: -0.2, y: 0.98, z: -0.2, tilt: 0.16, size: 0.95 },
  { x: 0.2, y: 1.0, z: -0.2, tilt: -0.14, size: 0.85 },
];

const painted = new Map<string, BufferGeometry>();

/** The flame painted from pale and hot at the bottom to the chosen color at the tip. Made once per color. */
function flameFor(hex: string, hatted: boolean): BufferGeometry {
  const key = `${hex}/${hatted}`;
  const known = painted.get(key);
  if (known) return known;
  const geo = (hatted ? FLAME_HATTED : FLAME).clone();
  const pos = geo.attributes.position;
  const tip = new Color(hex);
  const hot = new Color("#ffe9a8");
  const c = new Color();
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const heat = Math.max(0, 1 - pos.getY(i) / 0.95) ** 1.2;
    c.copy(tip).lerp(hot, heat * 0.85).toArray(colors, i * 3);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  painted.set(key, geo);
  return geo;
}

/** Common. A little flame. */
export default function Ember({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  const licks = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    if (body.current) moveBody(body.current, m, t, dt);
    const pose = m.moving ? "idle" : m.pose;
    const height = pose === "cheer" ? 1.5 : pose === "slump" ? 0.45 : 1;
    licks.current?.children.forEach((lick, i) => {
      lick.scale.y = ease(lick.scale.y, height * (1 + Math.sin(t * 5 + i * 2) * 0.12), dt, 12);
    });
  });
  return (
    <group ref={body}>
      <Feet motion={motion} color="#6b2f1c" />
      <mesh geometry={flameFor(color, hat !== "none")}>
        <meshStandardMaterial vertexColors emissive={color} emissiveIntensity={0.3} roughness={0.6} />
      </mesh>
      <group ref={licks}>
        {LICKS.map((l) => (
          <mesh key={l.x} geometry={LICK} position={[l.x, l.y, l.z]} rotation={[0, 0, l.tilt]} scale={[l.size, 1, l.size]}>
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} />
          </mesh>
        ))}
      </group>
      <Face motion={motion} item={face} position={[0, 0.72, 0.475]} tilt={-0.2} />
      <group position={[0, 0.98, 0]} scale={1.02}>
        <Hat id={hat} motion={motion} />
      </group>
    </group>
  );
}
