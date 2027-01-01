"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending } from "three";
import { useT } from "@/lib/i18n";
import { FURNITURE, WARDROBE_ZONE } from "@/shared/lobby";
import type { TowerView } from "@/shared/tower";
import Label from "./Label";
import { addFurniture } from "./room/furniture";
import { Kit, contactShadows, glowDiscs } from "./room/kit";
import { Fire, WardrobeDoors } from "./room/moving";
import { ReadyTray } from "./room/ReadyTray";
import { Cat, Fish } from "./room/pets";
import { addShell, spotOf } from "./room/shell";
import { TowerTable } from "./room/TowerTable";
import type { Zone } from "./useLobbyController";

export interface RoomProps {
  /** A game is on: hide lobby labels so they do not clutter the stage. */
  playing: boolean;
  zone: Zone;
  /** Players who are ready, with the leader, who always is. */
  ready: number;
  /** Everyone in the room. */
  total: number;
  /** Text floating above the coffee table. */
  readyLabel: string;
  /** The side game on the low table. */
  tower: TowerView | null;
  colorOf: (playerId: string) => string;
  onUse: () => void;
}

const FIREPLACE = spotOf("fireplace");
const WARDROBE = spotOf("wardrobe");
const TABLE = spotOf("table");
const LOW_TABLE = spotOf("coffee");
const TV = spotOf("tv");
const TANK = spotOf("aquarium");
const BENCH = spotOf("bench");
const LANTERN = spotOf("lantern");
const BRAZIER = spotOf("brazier");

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
      // The screen's light on its rug, and the water's on the floor.
      { at: [TV.x - 0.3, 0.03, TV.y + 1.4], rx: 1.7, ry: 1.2, color: "#4fd0d6", strength: 0.22, flat: true },
      { at: [TANK.x, 0.03, TANK.y + 1.1], rx: 1.5, ry: 1.0, color: "#3aa8e0", strength: 0.3, flat: true },
      { at: [TANK.x, 1.05, TANK.y + 0.6], rx: 1.6, ry: 1.0, color: "#4cc4e6", strength: 0.12, flat: false },
      // Lantern and charcoal warm up the majlis.
      { at: [LANTERN.x + 0.6, 0.05, LANTERN.y + 0.8], rx: 2.6, ry: 2.2, color: "#ff9d42", strength: 0.32, flat: true },
      { at: [LANTERN.x, 0.4, LANTERN.y + 0.5], rx: 0.8, ry: 0.75, color: "#ffc070", strength: 0.45, flat: false },
      { at: [BRAZIER.x + 0.2, 0.05, BRAZIER.y], rx: 1.5, ry: 1.2, color: "#ff6a2a", strength: 0.3, flat: true },
    ]),
  };
})();

/** The cozy lounge. */
export default function Room(stations: RoomProps) {
  const t = useT();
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
      <Fish x={TANK.x} z={TANK.y} />
      <Cat at={[BENCH.x + 0.4, 0.53, BENCH.y + 0.06]} />
      <WardrobeDoors x={WARDROBE.x} z={WARDROBE.y} open={stations.zone === "wardrobe"} onUse={stations.onUse} />
      <group position={[TABLE.x, 0, TABLE.y]}>
        <ReadyTray
          ready={stations.ready}
          total={stations.total}
          near={stations.zone === "ready"}
          label={stations.readyLabel}
          onUse={stations.onUse}
        />
      </group>
      {!stations.playing && (
        <group position={[LOW_TABLE.x, 0, LOW_TABLE.y]}>
          <TowerTable view={stations.tower} near={stations.zone === "tower"} colorOf={stations.colorOf} onUse={stations.onUse} />
        </group>
      )}
      <Label position={[WARDROBE_ZONE.x, 0.1, WARDROBE_ZONE.y]}>
        <span className="title-pop whitespace-nowrap text-sm text-cream">{stations.playing ? "" : t("Wardrobe")}</span>
      </Label>
    </group>
  );
}
