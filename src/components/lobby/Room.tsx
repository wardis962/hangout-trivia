"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { AdditiveBlending } from "three";
import { FURNITURE, WARDROBE_ZONE, type FurnitureKind } from "@/shared/lobby";
import { addFurniture } from "./room/furniture";
import { Kit, contactShadows, glowDiscs } from "./room/kit";
import { Fire, ReadyButton, WardrobeDoors } from "./room/moving";
import { addShell } from "./room/shell";
import type { Zone } from "./useLobbyController";

export interface RoomProps {
  /** A game is on: hide lobby labels so they do not clutter the stage. */
  playing: boolean;
  zone: Zone;
  ready: boolean;
  /** Text floating above the ready button. */
  readyLabel: string;
  onUse: () => void;
}

/** Everything that stands still, merged once into four meshes. */
const STILL = (() => {
  const solid = new Kit(true);
  const lit = new Kit();
  addShell(solid, lit);
  for (const item of FURNITURE) addFurniture(solid, lit, item);
  const lamps = FURNITURE.filter((f) => f.kind === "lamp");
  return {
    solid: solid.build(),
    lit: lit.build(),
    shade: contactShadows(FURNITURE.map((f) => ({ x: f.x, z: f.y, w: f.halfW * 2, d: f.halfH * 2 }))),
    glow: glowDiscs([
      ...lamps.map((l) => ({ at: [l.x, 0.03, l.y] as [number, number, number], rx: 3.2, ry: 2.9, color: "#ff9d42", strength: 0.3, flat: true })),
      ...lamps.map((l) => ({ at: [l.x, 1.85, l.y + 0.45] as [number, number, number], rx: 0.95, ry: 0.85, color: "#ffb765", strength: 0.4, flat: false })),
      // The screen's light on its mat.
      { at: [6.7, 0.03, -4.9], rx: 1.5, ry: 1.1, color: "#4fd0d6", strength: 0.2, flat: true },
    ]),
  };
})();

function find(kind: FurnitureKind): { x: number; y: number } {
  return FURNITURE.find((f) => f.kind === kind) ?? { x: 0, y: 0 };
}

const FIREPLACE = find("fireplace");
const WARDROBE = find("wardrobe");
const TABLE = find("table");

/** The cozy lounge. */
export default function Room(stations: RoomProps) {
  // Only still things cast shadows, so the shadow map is drawn at the start and then kept.
  const frames = useRef(0);
  useFrame(({ gl }) => {
    if (frames.current > 2) return;
    frames.current += 1;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={STILL.solid} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.82} />
      </mesh>
      <mesh geometry={STILL.lit}>
        <meshBasicMaterial vertexColors side={2} toneMapped={false} />
      </mesh>
      <mesh geometry={STILL.shade} renderOrder={1}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} />
      </mesh>
      <mesh geometry={STILL.glow} renderOrder={2}>
        <meshBasicMaterial vertexColors transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      <Fire x={FIREPLACE.x} z={FIREPLACE.y} />
      <WardrobeDoors x={WARDROBE.x} z={WARDROBE.y} open={stations.zone === "wardrobe"} onUse={stations.onUse} />
      <group position={[TABLE.x, 0, TABLE.y]}>
        <ReadyButton
          pressed={stations.ready}
          near={stations.zone === "ready"}
          label={stations.readyLabel}
          onUse={stations.onUse}
        />
      </group>
      {/* Emptied rather than removed: removing an Html label can make React throw. */}
      <Html center position={[WARDROBE_ZONE.x, 0.1, WARDROBE_ZONE.y]} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
        <span className="title-pop whitespace-nowrap text-sm text-cream">{stations.playing ? "" : "Wardrobe"}</span>
      </Html>
    </group>
  );
}
