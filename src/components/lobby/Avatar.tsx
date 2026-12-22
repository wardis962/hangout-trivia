"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import type { PlayerPublic } from "@/shared/types";
import CharacterModel from "./characters";
import type { Motion, Pose } from "./characters/motion";
import type { LobbyController } from "./useLobbyController";

/** Stable small hash, used to put players out of step with each other. */
function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** How a character takes part in a running game. */
export interface Performance {
  /** Where to stand, overriding the player's own position. */
  spot: { x: number; y: number };
  pose: Pose;
  bubble: string | null;
  tone: "neutral" | "good" | "bad";
}

const BUBBLE_TONES = {
  neutral: "bg-cream text-night shadow-[0_3px_0_rgb(0_0_0/0.3)]",
  good: "bg-leaf text-night shadow-[0_3px_0_var(--color-leaf-deep)]",
  bad: "bg-rug text-cream shadow-[0_3px_0_var(--color-rug-deep)]",
};

interface AvatarProps {
  player: PlayerPublic;
  isMe: boolean;
  controller: LobbyController;
  performance?: Performance;
}

export default function Avatar({ player, isMe, controller, performance }: AvatarProps) {
  const groupRef = useRef<Group>(null);
  const bodyRef = useRef<Group>(null);
  const placedRef = useRef(false);
  // One-off animations: a hop when readying up, a spin when changing outfit.
  const look = Object.values(player.equipped).join("/");
  const seenRef = useRef({ look, ready: player.ready });
  const hopRef = useRef(0);
  const spinRef = useRef(0);
  const motionRef = useRef<Motion>({ moving: false, pose: "idle", offset: (hash(player.playerId) % 1000) / 37 });

  // Positions live in refs and are applied here every frame, so React never re-renders for movement.
  useFrame((_, dt) => {
    const group = groupRef.current;
    const body = bodyRef.current;
    if (!group || !body) return;
    const target =
      performance?.spot ?? (isMe ? controller.myPosRef.current : controller.targetsRef.current.get(player.playerId));
    if (!target) return;
    const prevX = group.position.x;
    const prevZ = group.position.z;
    if (!placedRef.current) {
      group.position.set(target.x, 0, target.y);
      placedRef.current = true;
      return;
    }
    // Others are smoothed toward the latest ~12 Hz server position; my own avatar is exact.
    // Walking to the stage is smoothed for everyone, so it reads as a walk.
    const k = performance ? 1 - Math.exp(-5 * dt) : isMe ? 1 : 1 - Math.exp(-12 * dt);
    group.position.x += (target.x - prevX) * k;
    group.position.z += (target.y - prevZ) * k;

    const dx = group.position.x - prevX;
    const dz = group.position.z - prevZ;
    const moving = Math.hypot(dx, dz) > 0.005;
    if (moving) {
      // Turn toward the walking direction along the shortest arc.
      const want = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(want - body.rotation.y), Math.cos(want - body.rotation.y));
      body.rotation.y += diff * Math.min(1, dt * 12);
    }
    body.position.y = 0;

    const seen = seenRef.current;
    if (seen.look !== look) spinRef.current = 1;
    if (!seen.ready && player.ready) hopRef.current = 1;
    seenRef.current = { look, ready: player.ready };
    if (hopRef.current > 0) {
      hopRef.current = Math.max(0, hopRef.current - dt * 2);
      body.position.y += Math.sin(hopRef.current * Math.PI) * 0.7;
    }
    if (spinRef.current > 0) {
      spinRef.current = Math.max(0, spinRef.current - dt * 1.8);
      body.rotation.y = spinRef.current * Math.PI * 4; // two turns, ending facing the camera
    }
    if (performance && !moving) body.rotation.y *= 1 - Math.min(1, dt * 8); // face the camera

    motionRef.current.moving = moving;
    motionRef.current.pose = performance?.pose ?? "idle";
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.25} />
      </mesh>
      <group ref={bodyRef}>
        <CharacterModel equipped={player.equipped} motion={motionRef} />
      </group>
      {/* Always mounted, only its content goes: removing an Html label can make React throw. */}
      <Html center position={[0, 3.5, 0]} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
        {performance?.bubble && (
          /* Keyed by its text, so every new answer pops in. */
          <span
            key={performance.bubble}
            dir="auto"
            className={`anim-pop block max-w-28 truncate whitespace-nowrap rounded-2xl px-2.5 py-1 text-base font-extrabold ${BUBBLE_TONES[performance.tone]}`}
          >
            {performance.bubble}
          </span>
        )}
      </Html>
      <Html center position={[0, 2.6, 0]} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
        <span
          dir="auto"
          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-extrabold ${
            isMe ? "bg-ember text-night" : "bg-night/75 text-cream"
          } ${player.connected ? "" : "opacity-50"}`}
        >
          {!performance && player.ready && <span className={`mr-1 ${isMe ? "" : "text-leaf"}`}>✓</span>}
          {player.nickname}
        </span>
      </Html>
    </group>
  );
}
