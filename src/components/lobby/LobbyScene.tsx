"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import {
  READY_PAD_ZONE,
  ROOM_HALF_HEIGHT,
  ROOM_HALF_WIDTH,
  WARDROBE_ZONE,
  type Rect,
} from "@/shared/lobby";
import type { PlayerPublic } from "@/shared/types";
import Avatar from "./Avatar";
import type { LobbyController } from "./useLobbyController";

/** Fits the whole room in view and aims the fixed orthographic camera. */
function CameraRig() {
  // Cheap per-frame check; only touches the camera when the canvas size actually changed.
  useFrame(({ camera, size }) => {
    const fitWidth = size.width / (ROOM_HALF_WIDTH * 2 + 1.5);
    const fitHeight = size.height / (ROOM_HALF_HEIGHT * 2 * 0.8 + 4);
    const zoom = Math.min(fitWidth, fitHeight);
    if (camera.zoom === zoom) return;
    camera.zoom = zoom;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  });
  return null;
}

function Zone({ rect, color, label }: { rect: Rect; color: string; label: string }) {
  return (
    <group position={[rect.x, 0.01, rect.y]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[rect.halfW * 2, rect.halfH * 2]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Html center position={[0, 0.05, 0]} style={{ pointerEvents: "none" }}>
        <span className="whitespace-nowrap text-xs font-semibold text-white/90">{label}</span>
      </Html>
    </group>
  );
}

interface LobbySceneProps {
  players: PlayerPublic[];
  playerId: string;
  controller: LobbyController;
}

export default function LobbyScene({ players, playerId, controller }: LobbySceneProps) {
  return (
    <Canvas orthographic dpr={[1, 2]} camera={{ position: [0, 10, 7], zoom: 30, near: 0.1, far: 100 }}>
      <CameraRig />
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 8, 5]} intensity={1.4} />

      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ROOM_HALF_WIDTH * 2, ROOM_HALF_HEIGHT * 2]} />
        <meshStandardMaterial color="#3a3f5c" />
      </mesh>
      <Zone rect={WARDROBE_ZONE} color="#7c4dff" label="Wardrobe" />
      <Zone rect={READY_PAD_ZONE} color="#1fa971" label="Ready pad" />

      {players.map((p) => (
        <Avatar key={p.playerId} player={p} isMe={p.playerId === playerId} controller={controller} />
      ))}
    </Canvas>
  );
}
