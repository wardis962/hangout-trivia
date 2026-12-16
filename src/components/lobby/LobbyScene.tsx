"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ROOM_HALF_HEIGHT, ROOM_HALF_WIDTH, clamp } from "@/shared/lobby";
import type { PlayerPublic } from "@/shared/types";
import Avatar from "./Avatar";
import Room, { type RoomProps } from "./Room";
import type { LobbyController } from "./useLobbyController";

/** Fixed-angle orthographic camera that follows the local player, stopping near the walls. */
function CameraRig({ controller }: { controller: LobbyController }) {
  useFrame(({ camera, size }) => {
    const zoom = Math.max(size.width / 16, size.height / 12);
    const me = controller.myPosRef.current;
    const x = clamp(me.x, -ROOM_HALF_WIDTH + 4, ROOM_HALF_WIDTH - 4);
    const z = clamp(me.y, -ROOM_HALF_HEIGHT + 3, ROOM_HALF_HEIGHT - 3);
    camera.position.set(x, 12, z + 9);
    camera.lookAt(x, 0, z);
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

interface LobbySceneProps {
  players: PlayerPublic[];
  playerId: string;
  controller: LobbyController;
  stations: RoomProps;
}

export default function LobbyScene({ players, playerId, controller, stations }: LobbySceneProps) {
  return (
    <Canvas orthographic shadows="percentage" dpr={[1, 2]} camera={{ position: [0, 12, 9], zoom: 35, near: 0.1, far: 100 }}>
      <color attach="background" args={["#1a1216"]} />
      <CameraRig controller={controller} />
      {/* Warm, low fill so the fire and lamps stand out. */}
      <hemisphereLight args={["#ffe8cc", "#4a2f3a", 0.9]} />
      <directionalLight
        position={[5, 10, 6]}
        color="#ffdcb0"
        intensity={1.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.001}
      />
      <Room {...stations} />
      {players.map((p) => (
        <Avatar key={p.playerId} player={p} isMe={p.playerId === playerId} controller={controller} />
      ))}
    </Canvas>
  );
}
