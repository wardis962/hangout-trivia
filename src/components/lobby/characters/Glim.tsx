"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import { SphereGeometry, type Group, type MeshBasicMaterial, type MeshStandardMaterial } from "three";
import { Hat } from "../Accessories";
import { Glow, Particles } from "./effects";
import { ease, moveBody, type Motion } from "./motion";
import { Face, Feet, type CharacterProps } from "./parts";

const FIREFLY = new SphereGeometry(1, 8, 6);
const FLIES = [0, 1, 2, 3, 4];

const sparkRate = (m: Motion): number => (m.moving ? 10 : m.pose === "cheer" ? 18 : 0);

/** Epic. A lamp whose light shows its mood, with fireflies around it. */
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
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.24, 0.36, 0.16, 24]} />
          <meshStandardMaterial color="#e0a83a" roughness={0.3} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.66, 0]}>
          <sphereGeometry args={[0.45, 26, 20]} />
          <meshStandardMaterial ref={bulb} color="#fff0c9" emissive="#ffb84d" roughness={0.25} />
        </mesh>
        <mesh position={[0, 1.2, -0.04]} rotation={[-0.1, 0, 0]}>
          <cylinderGeometry args={[0.27, 0.52, 0.42, 28, 1, true]} />
          <meshStandardMaterial ref={shade} color={color} emissive={color} roughness={0.7} side={2} />
        </mesh>
        <mesh position={[0, 1.4, -0.06]} rotation={[-0.1, 0, 0]}>
          <cylinderGeometry args={[0.275, 0.275, 0.03, 24]} />
          <meshStandardMaterial color={color} roughness={0.7} />
        </mesh>
        {hat === "none" && (
          <mesh position={[0, 1.47, -0.07]}>
            <sphereGeometry args={[0.075, 12, 10]} />
            <meshStandardMaterial color="#ffd873" emissive="#ffb84d" emissiveIntensity={0.4} roughness={0.3} />
          </mesh>
        )}
        <mesh position={[0, 0.995, -0.02]} rotation={[Math.PI / 2 - 0.1, 0, 0]}>
          <torusGeometry args={[0.52, 0.026, 8, 28]} />
          <meshStandardMaterial color="#ffd873" emissive="#ffb84d" emissiveIntensity={0.5} />
        </mesh>
        <group ref={chain} position={[0.42, 0.98, 0.24]}>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[0, -0.06 - i * 0.06, 0]}>
              <sphereGeometry args={[i === 3 ? 0.045 : 0.02, 8, 6]} />
              <meshStandardMaterial color="#ffd873" emissive="#ffb84d" emissiveIntensity={0.4} />
            </mesh>
          ))}
        </group>
        <Face motion={motion} item={face} position={[0, 0.66, 0.44]} tilt={-0.05} scale={0.92} />
        <group position={[0, 1.42, -0.06]} scale={0.9}>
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
