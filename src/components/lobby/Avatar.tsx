"use client";

import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import { findColor } from "@/shared/cosmetics";
import type { PlayerPublic } from "@/shared/types";
import type { LobbyController } from "./useLobbyController";

const HEAD_RADIUS = 0.32; // hats are modelled against this, then scaled up to the chibi head
const CHIBI_HEAD_RADIUS = 0.44;
const CHIBI_HEAD_Y = 1.3;
const SKIN_TONES = ["#f6d3b3", "#e8b48c", "#c98d63", "#8d5a3b"];
const HAIR_COLORS = ["#2b1d14", "#6b4226", "#c9913b", "#1c1c22", "#9a3d24"];
const PANTS_COLOR = "#2f3550";

/** Stable small hash, so each player keeps the same skin and hair across clients and reloads. */
function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** An arm or leg that pivots from its top, so it can swing. */
function Limb({
  limbRef,
  position,
  length,
  radius,
  color,
  endColor,
}: {
  limbRef: RefObject<Group | null>;
  position: [number, number, number];
  length: number;
  radius: number;
  color: string;
  endColor: string;
}) {
  return (
    <group ref={limbRef} position={position}>
      <mesh position={[0, -length / 2, 0]}>
        <capsuleGeometry args={[radius, length - radius, 4, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, -length, 0]}>
        <sphereGeometry args={[radius * 1.15, 8, 8]} />
        <meshStandardMaterial color={endColor} />
      </mesh>
    </group>
  );
}

/** Placeholder hats, attached at the HeadSocket. Swap for real models later. */
function Hat({ id }: { id: string }) {
  switch (id) {
    case "cap":
      return (
        <group>
          <mesh position={[0, -0.15, 0]}>
            <sphereGeometry args={[HEAD_RADIUS + 0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#d33" />
          </mesh>
          <mesh position={[0, -0.14, 0.3]}>
            <boxGeometry args={[0.36, 0.04, 0.3]} />
            <meshStandardMaterial color="#a22" />
          </mesh>
        </group>
      );
    case "cone":
      return (
        <mesh position={[0, 0.3, 0]}>
          <coneGeometry args={[0.2, 0.6, 12]} />
          <meshStandardMaterial color="#e0489b" />
        </mesh>
      );
    case "tophat":
      return (
        <group>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.45, 0.45, 0.04, 16]} />
            <meshStandardMaterial color="#222" />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.5, 16]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        </group>
      );
    case "crown":
      return (
        <group>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.3, 0.26, 0.2, 12]} />
            <meshStandardMaterial color="#f5c518" />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.24, 0.28, Math.sin(a) * 0.24]}>
                <coneGeometry args={[0.07, 0.2, 6]} />
                <meshStandardMaterial color="#f5c518" />
              </mesh>
            );
          })}
        </group>
      );
    default:
      return null;
  }
}

export type Pose = "idle" | "thinking" | "cheer" | "slump";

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
  const look = `${player.equipped.color}/${player.equipped.hat}`;
  const seenRef = useRef({ look, ready: player.ready });
  const hopRef = useRef(0);
  const spinRef = useRef(0);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const seed = hash(player.playerId);
  const skin = SKIN_TONES[seed % SKIN_TONES.length];
  const hair = HAIR_COLORS[(seed >>> 3) % HAIR_COLORS.length];
  const color = findColor(player.equipped.color)?.hex ?? "#4f7cff";

  // Positions live in refs and are applied here every frame, so React never re-renders for movement.
  useFrame(({ clock }, dt) => {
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
    const phase = clock.elapsedTime * 11;
    body.position.y = moving ? Math.abs(Math.sin(phase)) * 0.06 : 0;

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
    const swing = moving ? Math.sin(phase) * 0.8 : 0;
    if (leftArm.current) leftArm.current.rotation.x = swing;
    if (rightArm.current) rightArm.current.rotation.x = -swing;
    if (leftLeg.current) leftLeg.current.rotation.x = -swing;
    if (rightLeg.current) rightLeg.current.rotation.x = swing;

    // Reactions during a game.
    const pose = moving ? "idle" : (performance?.pose ?? "idle");
    if (performance && !moving) body.rotation.y *= 1 - Math.min(1, dt * 8); // face the camera
    body.rotation.x = pose === "slump" ? 0.35 : 0;
    body.rotation.z = pose === "thinking" ? Math.sin(clock.elapsedTime * 2.5) * 0.08 : 0;
    const raise = pose === "cheer" ? 2.5 : 0;
    if (leftArm.current) leftArm.current.rotation.z = -raise;
    if (rightArm.current) rightArm.current.rotation.z = raise;
    if (pose === "cheer") body.position.y = Math.abs(Math.sin(clock.elapsedTime * 7)) * 0.45;
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.25} />
      </mesh>
      <group ref={bodyRef}>
        <Limb limbRef={leftLeg} position={[-0.14, 0.42, 0]} length={0.34} radius={0.1} color={PANTS_COLOR} endColor="#20222c" />
        <Limb limbRef={rightLeg} position={[0.14, 0.42, 0]} length={0.34} radius={0.1} color={PANTS_COLOR} endColor="#20222c" />
        {/* Shirt carries the chosen color. */}
        <mesh position={[0, 0.64, 0]}>
          <cylinderGeometry args={[0.22, 0.31, 0.5, 12]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <Limb limbRef={leftArm} position={[-0.31, 0.84, 0]} length={0.34} radius={0.08} color={color} endColor={skin} />
        <Limb limbRef={rightArm} position={[0.31, 0.84, 0]} length={0.34} radius={0.08} color={color} endColor={skin} />

        <mesh position={[0, CHIBI_HEAD_Y, 0]}>
          <sphereGeometry args={[CHIBI_HEAD_RADIUS, 20, 16]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        {/* Hair: a cap tipped backwards so the face stays clear. */}
        <mesh position={[0, CHIBI_HEAD_Y, 0]} rotation={[-0.55, 0, 0]}>
          <sphereGeometry args={[CHIBI_HEAD_RADIUS + 0.025, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color={hair} />
        </mesh>
        {[-0.15, 0.15].map((x) => (
          <mesh key={x} position={[x, CHIBI_HEAD_Y - 0.02, CHIBI_HEAD_RADIUS - 0.03]}>
            <sphereGeometry args={[0.06, 10, 10]} />
            <meshStandardMaterial color="#1b1b22" />
          </mesh>
        ))}
        {/* HeadSocket: hats attach here, at the top of the head. */}
        <group
          name="HeadSocket"
          position={[0, CHIBI_HEAD_Y + CHIBI_HEAD_RADIUS - 0.08, 0]}
          scale={CHIBI_HEAD_RADIUS / HEAD_RADIUS}
        >
          <Hat id={player.equipped.hat} />
        </group>
      </group>
      {performance?.bubble && (
        <Html center position={[0, 3.5, 0]} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
          {/* Keyed by its text, so every new answer pops in. */}
          <span
            key={performance.bubble}
            dir="auto"
            className={`anim-pop block max-w-28 truncate whitespace-nowrap rounded-2xl px-2.5 py-1 text-base font-extrabold ${BUBBLE_TONES[performance.tone]}`}
          >
            {performance.bubble}
          </span>
        </Html>
      )}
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
