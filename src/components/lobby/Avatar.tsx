"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group } from "three";
import { findColor } from "@/shared/cosmetics";
import type { PlayerPublic } from "@/shared/types";
import type { LobbyController } from "./useLobbyController";

const HEAD_Y = 1.25;
const HEAD_RADIUS = 0.32;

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
  const placedRef = useRef(false);
  const color = findColor(player.equipped.color)?.hex ?? "#4f7cff";

  // Positions live in refs and are applied here every frame, so React never re-renders for movement.
  useFrame((_, dt) => {
    const group = groupRef.current;
    if (!group) return;
    const target = isMe ? controller.myPosRef.current : controller.targetsRef.current.get(player.playerId);
    if (!target) return;
    if (!placedRef.current || isMe) {
      group.position.set(target.x, 0, target.y);
      placedRef.current = true;
    } else {
      const k = 1 - Math.exp(-12 * dt); // smooth toward the latest ~12 Hz server position
      group.position.x += (target.x - group.position.x) * k;
      group.position.z += (target.y - group.position.z) * k;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.4, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.25} />
      </mesh>
      <mesh position={[0, 0.6, 0]}>
        <capsuleGeometry args={[0.3, 0.5, 4, 12]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, HEAD_Y, 0]}>
        <sphereGeometry args={[HEAD_RADIUS, 16, 12]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {/* HeadSocket: hats attach here, at the top of the head. */}
      <group name="HeadSocket" position={[0, HEAD_Y + HEAD_RADIUS - 0.05, 0]}>
        <Hat id={player.equipped.hat} />
      </group>
      <Html center position={[0, 2.35, 0]} style={{ pointerEvents: "none" }}>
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
