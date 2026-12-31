"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import { CylinderGeometry, SphereGeometry, type Group, type MeshBasicMaterial, type MeshStandardMaterial } from "three";
import { Hat } from "../Accessories";
import { Glow, Particles } from "./effects";
import { ease, moveBody, type Motion } from "./motion";
import { Kit } from "../room/kit";
import { Face, Feet, type CharacterProps } from "./parts";

const FIREFLY = new SphereGeometry(1, 8, 6);
const FLIES = [0, 1, 2, 3, 4];

/** Six sides with a flat one in front, for the face. */
const six = (top: number, bottom: number, height: number): CylinderGeometry => new CylinderGeometry(top, bottom, height, 6, 1).rotateY(Math.PI / 6);
const GLASS = six(0.47, 0.4, 0.66);
const BAND_LOW = six(0.44, 0.44, 0.09);
const BAND_HIGH = six(0.52, 0.52, 0.09);
const DOME = six(0.17, 0.5, 0.3);
/** Everything made of brass: the edges, the arches and the foot. */
const BRASSWORK = (() => {
  const kit = new Kit();
  const brass = { color: "#c98a1f", top: "#ffdc78" };
  kit.add(six(0.33, 0.42, 0.1), { at: [0, 0.18, 0], ...brass });
  kit.add(six(0.56, 0.5, 0.05), { at: [0, 1.04, 0], ...brass });
  kit.add(six(0.2, 0.24, 0.05), { at: [0, 1.36, 0], ...brass });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    kit.tube(0.028, 0.028, 0.72, { at: [Math.sin(a) * 0.44, 0.64, Math.cos(a) * 0.44], turn: [Math.cos(a) * 0.105, 0, -Math.sin(a) * 0.105], ...brass }, 7);
    kit.ball(0.045, { at: [Math.sin(a) * 0.55, 1.1, Math.cos(a) * 0.55], ...brass }, 8);
    kit.tube(0.018, 0.022, 0.42, { at: [Math.sin(a) * 0.35, 1.2, Math.cos(a) * 0.35], turn: [-Math.cos(a) * 0.83, 0, Math.sin(a) * 0.83], ...brass }, 6);
    // Dots of light cut into the dome.
    const b = (i / 6) * Math.PI * 2;
    kit.ball(0.035, { at: [Math.sin(b) * 0.315, 1.19, Math.cos(b) * 0.315], color: "#fff3b8" }, 7);
  }
  return kit.build();
})();
/** The moon on top. */
const CRESCENT = (() => {
  const kit = new Kit();
  kit.ball(0.05, { at: [0, 0.02, 0], color: "#ffdc78" }, 9);
  const bend = 2.35;
  for (let i = 0; i <= 14; i++) {
    const a = -bend + (i / 14) * bend * 2;
    kit.ball(0.034 * (0.35 + 0.65 * Math.cos((a / bend) * 1.45)), { at: [Math.sin(a) * 0.1, 0.17 - Math.cos(a) * 0.1, 0], color: "#ffdc78" }, 7);
  }
  return kit.build();
})();

const sparkRate = (m: Motion): number => (m.moving ? 10 : m.pose === "cheer" ? 18 : 0);

/** Level 3. A fanous whose light shows its mood, with fireflies around it. */
export default function Glim({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  const chain = useRef<Group>(null);
  const flies = useRef<Group>(null);
  const bulb = useRef<MeshStandardMaterial>(null);
  const shade = useRef<MeshStandardMaterial>(null);
  const pool = useRef<MeshBasicMaterial>(null);
  const halo = useRef<MeshBasicMaterial>(null);
  const level = useRef(1);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    if (body.current) moveBody(body.current, m, t, dt);
    const pose = m.moving ? "idle" : m.pose;
    const target =
      pose === "cheer" ? 1.5 + Math.sin(t * 10) * 0.35 // party strobe, kept soft
      : pose === "thinking" ? 0.8 + Math.sin(t * 3.5) * 0.45
      : pose === "slump" ? 0.12 + (Math.sin(t * 13) > 0.93 ? 0.3 : 0) // about to go out
      : 0.95 + Math.sin(t * 1.8) * 0.08;
    level.current = ease(level.current, target, dt, 9);
    const l = level.current;
    if (bulb.current) bulb.current.emissiveIntensity = 0.15 + l * 0.5;
    if (shade.current) shade.current.emissiveIntensity = l * 0.45;
    if (pool.current) pool.current.opacity = Math.min(1, l * 0.5);
    if (halo.current) halo.current.opacity = Math.min(1, l * 0.35);
    if (chain.current) chain.current.rotation.z = Math.sin(t * (m.moving ? 8 : 2)) * (m.moving ? 0.5 : 0.15);
    flies.current?.children.forEach((fly, i) => {
      const fast = pose === "cheer" ? 3.2 : 1.1;
      const a = t * fast + (i / FLIES.length) * Math.PI * 2;
      const r = pose === "slump" ? 0.5 : 0.72 + Math.sin(t * 1.3 + i) * 0.1;
      fly.position.set(Math.cos(a) * r, (pose === "slump" ? 0.2 : 0.8) + Math.sin(t * 2 + i * 1.7) * 0.35, Math.sin(a) * r);
      fly.scale.setScalar(0.035 + Math.max(0, Math.sin(t * 4 + i * 2)) * 0.03);
    });
  });
  return (
    <group>
      <Glow flat color="#ffb14a" size={1.7} position={[0, 0.05, 0]} materialRef={pool} />
      <Billboard position={[0, 0.8, 0]}>
        <Glow color="#ffc56b" size={1.25} position={[0, 0, -0.6]} materialRef={halo} />
      </Billboard>
      <group ref={body}>
        <Feet motion={motion} color="#c9912f" />
        <mesh geometry={GLASS} position={[0, 0.62, 0]}>
          <meshStandardMaterial ref={bulb} color="#fff0c9" emissive="#ffb84d" roughness={0.15} flatShading />
        </mesh>
        <mesh geometry={DOME} position={[0, 1.2, 0]}>
          <meshStandardMaterial ref={shade} color={color} emissive={color} roughness={0.35} flatShading />
        </mesh>
        {[{ y: 0.28, shape: BAND_LOW }, { y: 0.97, shape: BAND_HIGH }].map((b) => (
          <mesh key={b.y} geometry={b.shape} position={[0, b.y, 0]}>
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.3} flatShading />
          </mesh>
        ))}
        <mesh geometry={BRASSWORK}>
          <meshStandardMaterial vertexColors emissive="#b36b00" emissiveIntensity={0.35} roughness={0.25} metalness={0.3} />
        </mesh>
        {hat === "none" && (
          <mesh geometry={CRESCENT} position={[0, 1.4, 0]}>
            <meshStandardMaterial vertexColors emissive="#ffb84d" emissiveIntensity={0.5} roughness={0.3} />
          </mesh>
        )}
        <group ref={chain} position={[0.42, 0.98, 0.24]}>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[0, -0.06 - i * 0.06, 0]}>
              <sphereGeometry args={[i === 3 ? 0.045 : 0.02, 8, 6]} />
              <meshStandardMaterial color="#ffd873" emissive="#ffb84d" emissiveIntensity={0.4} />
            </mesh>
          ))}
        </group>
        <Face motion={motion} item={face} position={[0, 0.66, 0.395]} tilt={0.08} scale={0.86} />
        <group position={[0, 1.36, 0]} scale={0.9}>
          <Hat id={hat} motion={motion} />
        </group>
      </group>
      <group ref={flies}>
        {FLIES.map((i) => (
          <mesh key={i} geometry={FIREFLY} scale={0.05}>
            <meshBasicMaterial color="#fff2a8" toneMapped={false} />
          </mesh>
        ))}
      </group>
      <Particles motion={motion} geometry={FIREFLY} color="#ffcf6b" rate={sparkRate} size={0.05} life={1.1} lift={0.8} y={0.4} glow />
    </group>
  );
}
