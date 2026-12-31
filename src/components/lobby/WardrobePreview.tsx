"use client";

import { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import type { Equipped, Level } from "@/shared/cosmetics";
import CharacterModel from "./characters";
import { Glow } from "./characters/effects";
import type { Motion } from "./characters/motion";

/** Shows off everything a character does, on a loop. */
const SHOW: { seconds: number; moving: boolean; pose: Motion["pose"] }[] = [
  { seconds: 2.2, moving: false, pose: "idle" },
  { seconds: 3, moving: false, pose: "cheer" },
  { seconds: 2.2, moving: true, pose: "idle" },
  { seconds: 1.8, moving: false, pose: "thinking" },
  { seconds: 1.4, moving: false, pose: "slump" },
];
const SHOW_LENGTH = SHOW.reduce((sum, s) => sum + s.seconds, 0);

function Turntable({ equipped }: { equipped: Equipped }) {
  const group = useRef<Group>(null);
  const time = useRef(0);
  const motion = useRef<Motion>({ moving: false, pose: "idle", offset: 0 });
  useFrame((_, dt) => {
    time.current += Math.min(dt, 0.1);
    let left = time.current % SHOW_LENGTH;
    const step = SHOW.find((s) => (left -= s.seconds) < 0) ?? SHOW[0];
    motion.current.moving = step.moving;
    motion.current.pose = step.pose;
    if (group.current) group.current.rotation.y = Math.sin(time.current * 0.8) * 0.55;
  });
  return (
    <group ref={group}>
      <CharacterModel equipped={equipped} motion={motion} />
    </group>
  );
}

/** The poster is taller on some screens; this keeps a buddy with a tall hat in the picture, even mid-jump. */
function Zoom() {
  const get = useThree((s) => s.get);
  const side = useThree((s) => Math.min(s.size.height, s.size.width));
  useEffect(() => {
    const { camera } = get();
    camera.zoom = side / 3.6;
    camera.updateProjectionMatrix();
  }, [get, side]);
  return null;
}

/** The stage gets richer with the level: wood, then colored rims, then gold. */
const STAGE: Record<Level, { floor: string; rim: string | null; glow: number }> = {
  1: { floor: "#5a3720", rim: null, glow: 0 },
  2: { floor: "#5a3720", rim: "#4cc38a", glow: 0 },
  3: { floor: "#2f3f63", rim: "#7cc4ff", glow: 1.5 },
  4: { floor: "#43306b", rim: "#c79bff", glow: 1.7 },
  5: { floor: "#7a2433", rim: "#ffc62e", glow: 2 },
};

export default function WardrobePreview({ equipped, level = 1 }: { equipped: Equipped; level?: Level }) {
  const stage = STAGE[level];
  return (
    <Canvas
      orthographic
      dpr={[1, 2]}
      camera={{ position: [0, 4, 6], zoom: 52, near: 0.1, far: 50 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.95, 0)}
    >
      <Zoom />
      <hemisphereLight args={["#ffe8cc", "#4a2f3a", 1.3]} />
      <directionalLight position={[3, 6, 5]} color="#ffdcb0" intensity={1.6} />
      <mesh position={[0, -0.06, 0]}>
        <cylinderGeometry args={[1.05, 1.15, 0.12, 36]} />
        <meshStandardMaterial color={stage.floor} />
      </mesh>
      {stage.rim && (
        <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.06, 0.035, 8, 48]} />
          <meshStandardMaterial color={stage.rim} emissive={stage.rim} emissiveIntensity={0.6} roughness={0.3} />
        </mesh>
      )}
      {stage.rim && stage.glow > 0 && <Glow flat color={stage.rim} size={stage.glow} position={[0, 0.02, 0]} />}
      {/* A new character remounts, so its entrance plays. */}
      <Turntable key={equipped.character} equipped={equipped} />
    </Canvas>
  );
}
