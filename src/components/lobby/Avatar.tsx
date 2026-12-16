"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import { findColor } from "@/shared/cosmetics";
import type { PlayerPublic } from "@/shared/types";
import type { LobbyController } from "./useLobbyController";

const BODY_Y = 0.78;
const BODY_RADIUS = 0.38;
const BODY_LENGTH = 0.4;
const HEAD_RADIUS = 0.32; // hats are sized against this

/** Placeholder hats, attached at the HeadSocket. Swap for real models later. */
function Hat({ id }: { id: string }) {
  switch (id) {
    case "cap":
      return (
        <group>
          <mesh position={[0, 0.08, 0]}>
            <sphereGeometry args={[HEAD_RADIUS + 0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#d33" />
          </mesh>
          <mesh position={[0, 0.03, 0.3]}>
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

interface AvatarProps {
  player: PlayerPublic;
  isMe: boolean;
  controller: LobbyController;
}

export default function Avatar({ player, isMe, controller }: AvatarProps) {
  const groupRef = useRef<Group>(null);
  const bodyRef = useRef<Group>(null);
  const placedRef = useRef(false);
  const color = findColor(player.equipped.color)?.hex ?? "#4f7cff";

  // Positions live in refs and are applied here every frame, so React never re-renders for movement.
  useFrame(({ clock }, dt) => {
    const group = groupRef.current;
    const body = bodyRef.current;
    if (!group || !body) return;
    const target = isMe ? controller.myPosRef.current : controller.targetsRef.current.get(player.playerId);
    if (!target) return;
    const prevX = group.position.x;
    const prevZ = group.position.z;
    if (!placedRef.current) {
      group.position.set(target.x, 0, target.y);
      placedRef.current = true;
      return;
    }
    // Others are smoothed toward the latest ~12 Hz server position; my own avatar is exact.
    const k = isMe ? 1 : 1 - Math.exp(-12 * dt);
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
    body.position.y = moving ? Math.abs(Math.sin(clock.elapsedTime * 11)) * 0.1 : 0;
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.25} />
      </mesh>
      <group ref={bodyRef}>
        {[-0.17, 0.17].map((x) => (
          <mesh key={x} position={[x, 0.17, 0]}>
            <cylinderGeometry args={[0.13, 0.14, 0.34, 10]} />
            <meshStandardMaterial color={color} />
          </mesh>
        ))}
        <mesh position={[0, BODY_Y, 0]}>
          <capsuleGeometry args={[BODY_RADIUS, BODY_LENGTH, 6, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
        {/* Visor on the front, backpack behind. */}
        <mesh position={[0, BODY_Y + 0.22, BODY_RADIUS - 0.06]} scale={[1.5, 0.95, 0.7]}>
          <sphereGeometry args={[0.18, 16, 10]} />
          <meshStandardMaterial color="#bfe8ff" roughness={0.2} />
        </mesh>
        <mesh position={[0, BODY_Y - 0.05, -BODY_RADIUS - 0.06]}>
          <boxGeometry args={[0.42, 0.55, 0.22]} />
          <meshStandardMaterial color={color} />
        </mesh>
        {/* HeadSocket: hats attach here, at the top of the head. */}
        <group name="HeadSocket" position={[0, BODY_Y + BODY_LENGTH / 2 + BODY_RADIUS - 0.05, 0]}>
          <Hat id={player.equipped.hat} />
        </group>
      </group>
      <Html center position={[0, 2.3, 0]} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
        <span
          className={`whitespace-nowrap rounded bg-black/60 px-1.5 py-0.5 text-xs text-white ${
            isMe ? "font-bold" : ""
          }`}
        >
          {player.nickname}
        </span>
      </Html>
    </group>
  );
}
