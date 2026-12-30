"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import { FaceItem } from "../Accessories";
import { WALK_RATE, ease, type MotionRef } from "./motion";

type Vec3 = [number, number, number];

export interface CharacterProps {
  color: string;
  hat: string;
  face: string;
  motion: MotionRef;
}

const EYE_X = 0.17;

/** Eyes, cheeks, mouth and the face item. Every character uses it, so every face item fits all of them. */
export function Face({
  motion,
  item,
  position,
  tilt = -0.2,
  scale = 1,
}: {
  motion: MotionRef;
  item: string;
  position: Vec3;
  tilt?: number;
  scale?: number;
}) {
  const eyes = useRef<Group>(null);
  const smile = useRef<Mesh>(null);
  const grin = useRef<Mesh>(null);
  const scream = useRef<Mesh>(null);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    const pose = m.moving ? "idle" : m.pose;
    const blink = t % 3.7 < 0.13 ? 0.1 : 1;
    if (eyes.current) {
      eyes.current.scale.y = ease(eyes.current.scale.y, pose === "panic" ? 1.4 : blink * (pose === "slump" ? 0.55 : 1), dt, 40);
      // Looks up and around while thinking.
      eyes.current.position.x = ease(eyes.current.position.x, pose === "thinking" ? Math.sin(t * 1.7) * 0.04 : 0, dt);
      eyes.current.position.y = ease(eyes.current.position.y, pose === "thinking" ? 0.035 : 0, dt);
    }
    if (smile.current) {
      smile.current.visible = pose !== "cheer" && pose !== "panic";
      smile.current.rotation.z = pose === "slump" ? 0 : Math.PI;
      smile.current.position.y = pose === "slump" ? -0.19 : -0.12;
    }
    if (grin.current) grin.current.visible = pose === "cheer";
    if (scream.current) {
      scream.current.visible = pose === "panic";
      scream.current.scale.set(0.8, 1.15 + Math.sin(t * 40) * 0.15, 0.4);
    }
  });
  return (
    <group position={position} rotation={[tilt, 0, 0]} scale={scale}>
      <group ref={eyes}>
        {[-EYE_X, EYE_X].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh scale={[1, 1.3, 0.55]}>
              <sphereGeometry args={[0.085, 14, 12]} />
              <meshStandardMaterial color="#1c1218" roughness={0.15} />
            </mesh>
            <mesh position={[0.025, 0.045, 0.043]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[-0.025, -0.04, 0.042]}>
              <sphereGeometry args={[0.014, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
      </group>
      {[-0.29, 0.29].map((x) => (
        <mesh key={x} position={[x, -0.11, -0.03]} scale={[1.3, 0.8, 0.5]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color="#ff8a94" />
        </mesh>
      ))}
      {/* Half a ring: turned over it is a smile, upright it is a frown. */}
      <mesh ref={smile} position={[0, -0.12, 0.01]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.055, 0.016, 6, 12, Math.PI]} />
        <meshBasicMaterial color="#1c1218" />
      </mesh>
      <mesh ref={grin} position={[0, -0.1, 0]} rotation={[0, 0, Math.PI]} scale={[1, 1, 0.4]} visible={false}>
        <sphereGeometry args={[0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial color="#7a1f2e" />
      </mesh>
      <mesh ref={scream} position={[0, -0.17, 0]} visible={false}>
        <sphereGeometry args={[0.085, 12, 10]} />
        <meshBasicMaterial color="#5a1420" />
      </mesh>
      <FaceItem id={item} motion={motion} />
    </group>
  );
}

/** Two stubby feet that step while walking. */
export function Feet({ motion, color, spread = 0.19 }: { motion: MotionRef; color: string; spread?: number }) {
  const feet = useRef<Group>(null);
  useFrame(({ clock }) => {
    const m = motion.current;
    const panic = m.pose === "panic";
    const t = (clock.elapsedTime + m.offset) * WALK_RATE * (panic ? 3 : 1);
    feet.current?.children.forEach((foot, i) => {
      const s = m.moving || panic ? Math.sin(t + i * Math.PI) : 0;
      foot.position.z = 0.06 + s * 0.14;
      foot.position.y = 0.08 + Math.max(0, s) * 0.08;
    });
  });
  return (
    <group ref={feet}>
      {[-spread, spread].map((x) => (
        <mesh key={x} position={[x, 0.08, 0.06]} scale={[1, 0.7, 1.35]}>
          <sphereGeometry args={[0.12, 12, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}
