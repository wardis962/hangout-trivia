"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ROOM_HALF_HEIGHT, ROOM_HALF_WIDTH, TOWER_ZONE, clamp } from "@/shared/lobby";
import { ARENA_HALF_HEIGHT, ARENA_HALF_WIDTH } from "@/shared/arena";
import type { PlayerPublic, RunForItView } from "@/shared/types";
import Arena from "./Arena";
import { LabelLayer } from "./Label";
import Football from "./Football";
import Avatar, { type Performance } from "./Avatar";
import Room, { type RoomProps } from "./Room";
import { DROP_BREAK_AT, PER_ROW, ROW_GAP, SPOT_GAP, STAGE_Y, TOWER_SPOTS } from "./stage";
import type { SlapAct } from "./useSlaps";
import type { LobbyController } from "./useLobbyController";

/** Fixed-angle orthographic camera that follows the local player, stopping near the walls. */
function CameraRig({ controller, stageCount }: { controller: LobbyController; stageCount: number }) {
  useFrame(({ camera, size }) => {
    // Tall phone screens see a lot of floor, so zoom until the view fits inside the room.
    let zoom = Math.max(size.width / 16, size.height / 11);
    const halfX = size.width / zoom / 2;
    // The camera looks down at about 53 degrees, so the floor it sees is deeper than the screen is tall.
    const halfZ = size.height / zoom / 2 / 0.8;
    const me = controller.myPosRef.current;
    let x = clamp(me.x, -ROOM_HALF_WIDTH + halfX, Math.max(-ROOM_HALF_WIDTH + halfX, ROOM_HALF_WIDTH - halfX));
    let z = clamp(me.y, -ROOM_HALF_HEIGHT + 3, Math.max(-ROOM_HALF_HEIGHT + 3, ROOM_HALF_HEIGHT - halfZ + 0.4));
    if (stageCount > 0) {
      // During a game, frame the whole line-up including its speech bubbles.
      const rows = Math.ceil(stageCount / PER_ROW);
      const columns = Math.max(3, Math.min(stageCount, PER_ROW));
      x = 0;
      z = STAGE_Y + ((rows - 1) * ROW_GAP) / 2 - 1.2;
      zoom = Math.min(size.width / (columns * SPOT_GAP + 0.6), size.height / (rows * ROW_GAP * 0.8 + 3.6));
      // Never look past the front of the room.
      z = Math.min(z, ROOM_HALF_HEIGHT - size.height / zoom / 2 / 0.8 + 0.4);
    }
    camera.position.set(x, 12, z + 9);
    camera.lookAt(x, 0, z);
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

/** Frames the whole arena near the top, leaving room for the joystick below. Jolts when the floor breaks. */
function ArenaCamera({ view }: { view: RunForItView }) {
  const phase = useRef({ stage: "", at: 0 });
  useFrame(({ camera, size, clock }) => {
    const t = clock.elapsedTime;
    if (phase.current.stage !== view.stage) phase.current = { stage: view.stage, at: t };
    const zoom = Math.min(size.width / (ARENA_HALF_WIDTH * 2 + 0.7), size.height / (ARENA_HALF_HEIGHT * 2 * 0.8 + 2.4));
    // On screen the floor is 0.8 as deep as it is, because the camera looks down at about 53 degrees.
    const z = (size.height / zoom / 2 - 1.9) / 0.8 - ARENA_HALF_HEIGHT;
    const since = view.stage === "drop" ? t - phase.current.at - DROP_BREAK_AT : -1;
    const jolt = since >= 0 ? Math.exp(-since * 5) * 0.28 : 0;
    const x = Math.sin(t * 71) * jolt;
    const dz = Math.cos(t * 83) * jolt;
    camera.position.set(x, 12, z + dz + 9);
    camera.lookAt(x, 0, z + dz);
    if (camera.zoom !== zoom) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

/** At the low table. They look at the tower, but never quite away from the camera. */
const SEATS = TOWER_SPOTS.map((s) => ({ ...s, turn: Math.atan2(TOWER_ZONE.x - s.x, Math.max(0.6, TOWER_ZONE.y - s.y)) }));

interface LobbySceneProps {
  players: PlayerPublic[];
  playerId: string;
  controller: LobbyController;
  stations: RoomProps;
  /** Per player, set while a game is on. */
  performances: ReadonlyMap<string, Performance>;
  /** Set while Run For It! is on: its arena replaces the lounge. */
  arena: RunForItView | null;
  slaps: ReadonlyMap<string, SlapAct>;
  /** Set while people can slap each other. */
  onSlap?: (playerId: string) => void;
}

export default function LobbyScene({
  players,
  playerId,
  controller,
  stations,
  performances,
  arena,
  slaps,
  onSlap,
}: LobbySceneProps) {
  const labels = useRef<HTMLDivElement>(null);
  return (
    <div ref={labels} className="relative h-full w-full overflow-hidden">
      <Canvas orthographic shadows="percentage" dpr={[1, 2]} camera={{ position: [0, 12, 9], zoom: 35, near: 0.1, far: 100 }}>
        <LabelLayer value={labels}>
          <color attach="background" args={["#1a1216"]} />
          {arena ? <ArenaCamera view={arena} /> : <CameraRig controller={controller} stageCount={performances.size} />}
          {/* Warm, low fill so the fire and lamps stand out. */}
          <hemisphereLight args={["#ffecd6", "#5a3a42", 1.15]} />
          <directionalLight
            position={[5, 10, 6]}
            color="#ffdcb0"
            intensity={1.35}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-radius={3}
            shadow-camera-left={-12}
            shadow-camera-right={12}
            shadow-camera-top={10}
            shadow-camera-bottom={-10}
            shadow-bias={-0.001}
          />
          {arena ? <Arena view={arena} controller={controller} /> : <Room {...stations} />}
          {!arena && <Football controller={controller} playerId={playerId} playing={stations.playing} />}
          {players.map((p) => (
            <Avatar
              key={p.playerId}
              player={p}
              isMe={p.playerId === playerId}
              controller={controller}
              performance={performances.get(p.playerId)}
              slap={slaps.get(p.playerId)}
              seat={SEATS[stations.playing ? -1 : (stations.tower?.seats.findIndex((s) => s.playerId === p.playerId) ?? -1)]}
              onSlap={onSlap}
            />
          ))}
        </LabelLayer>
      </Canvas>
    </div>
  );
}
