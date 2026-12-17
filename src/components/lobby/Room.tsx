"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { Group, Mesh, PointLight } from "three";
import {
  FURNITURE,
  ROOM_HALF_HEIGHT,
  ROOM_HALF_WIDTH,
  WARDROBE_ZONE,
  type Furniture,
  type Rect,
} from "@/shared/lobby";
import type { Zone } from "./useLobbyController";

const WALL_HEIGHT = 2.8;
const BACK_WALL_Z = -ROOM_HALF_HEIGHT;
const PLANK_WIDTH = 1.4;

function Box({
  size,
  position,
  color,
}: {
  size: [number, number, number];
  position: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

/** Flickering fire. Mutates refs only, so it never re-renders React. */
function Fire() {
  const flames = useRef<Group>(null);
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const flicker = Math.sin(t * 9) * 0.5 + Math.sin(t * 17.3) * 0.3 + Math.sin(t * 4.1) * 0.2;
    if (light.current) light.current.intensity = 22 + flicker * 6;
    flames.current?.children.forEach((flame, i) => {
      flame.scale.y = 1 + Math.sin(t * (8 + i * 3) + i * 2) * 0.22;
    });
  });
  return (
    <group position={[0, 0, 0.5]}>
      <group ref={flames}>
        {[
          { x: -0.22, h: 0.45, color: "#ff7a1a" },
          { x: 0.02, h: 0.68, color: "#ffb31a" },
          { x: 0.25, h: 0.4, color: "#ff5a1a" },
        ].map((f) => (
          <mesh key={f.x} position={[f.x, 0.2 + f.h / 2, 0]}>
            <coneGeometry args={[0.17, f.h, 8]} />
            <meshBasicMaterial color={f.color} />
          </mesh>
        ))}
      </group>
      {[-0.4, 0.4].map((tilt) => (
        <mesh key={tilt} position={[0, 0.2, 0]} rotation={[0, tilt, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 0.8, 8]} />
          <meshStandardMaterial color="#4a2b18" />
        </mesh>
      ))}
      <pointLight ref={light} position={[0, 0.8, 0.8]} color="#ff9340" distance={11} intensity={22} />
    </group>
  );
}

/** Two doors that swing open while the local player stands at the wardrobe. */
function Wardrobe({ w, d, open, onUse }: { w: number; d: number; open: boolean; onUse: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame((_, dt) => {
    const target = open ? 1.9 : 0;
    const k = Math.min(1, dt * 8);
    if (left.current) left.current.rotation.y += (-target - left.current.rotation.y) * k;
    if (right.current) right.current.rotation.y += (target - right.current.rotation.y) * k;
  });
  const door = w / 2;
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onUse();
      }}
    >
      <Box size={[w, 2, d * 0.5]} position={[0, 1, -d * 0.25]} color="#5a3720" />
      {/* Clothes visible once the doors open. */}
      {["#ef4b4b", "#4f7cff", "#3fbf6b", "#f2c230", "#9b5de5"].map((c, i) => (
        <Box key={c} size={[0.3, 0.9, 0.12]} position={[-0.8 + i * 0.4, 1.15, 0.05]} color={c} />
      ))}
      {open && <pointLight position={[0, 1.6, 0.4]} color="#ffe2b0" intensity={4} distance={3} />}
      {[
        { ref: left, side: -1 },
        { ref: right, side: 1 },
      ].map(({ ref, side }) => (
        <group key={side} ref={ref} position={[side * door, 0, d / 2]}>
          <Box size={[door - 0.02, 1.95, 0.08]} position={[(-side * door) / 2, 1, 0]} color="#8a5a35" />
          <Box size={[0.08, 0.3, 0.06]} position={[-side * (door - 0.18), 1, 0.07]} color="#f2c230" />
        </group>
      ))}
    </group>
  );
}

/** The big button on the center table: red when not ready, green and pushed in when ready. */
function ReadyButton({
  pressed,
  near,
  label,
  onUse,
}: {
  pressed: boolean;
  near: boolean;
  label: string;
  onUse: () => void;
}) {
  const dome = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }, dt) => {
    if (dome.current) {
      const target = pressed ? 1.0 : 1.14;
      dome.current.position.y += (target - dome.current.position.y) * Math.min(1, dt * 14);
    }
    if (ring.current) {
      const pulse = near ? 1 + Math.sin(clock.elapsedTime * 6) * 0.08 : 1;
      ring.current.scale.set(pulse, pulse, 1);
    }
  });
  const color = pressed ? "#2fd27a" : "#ff4d4d";
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onUse();
      }}
    >
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.62, 0.7, 0.18, 24]} />
        <meshStandardMaterial color="#d9d4cc" />
      </mesh>
      <mesh ref={dome} position={[0, 1.14, 0]} scale={[1, 0.65, 1]} castShadow>
        <sphereGeometry args={[0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={near ? 0.7 : 0.3} />
      </mesh>
      <mesh ref={ring} position={[0, 1, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={near}>
        <ringGeometry args={[0.74, 0.86, 32]} />
        <meshBasicMaterial color="#ffe08a" />
      </mesh>
      {label && (
        <Html center position={[0, 2, 0]} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
          <span className="whitespace-nowrap rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-white">
            {label}
          </span>
        </Html>
      )}
    </group>
  );
}

/** One furniture piece, drawn inside its collision rectangle. */
function Piece({ item, stations }: { item: Furniture; stations: RoomProps }) {
  const w = item.halfW * 2;
  const d = item.halfH * 2;
  switch (item.kind) {
    case "fireplace":
      return (
        <group>
          <Box size={[w, 0.18, d + 0.1]} position={[0, 0.09, 0.05]} color="#6f6a68" />
          {[-1, 1].map((side) => (
            <Box key={side} size={[0.6, 1.4, d]} position={[side * (item.halfW - 0.3), 0.7, 0]} color="#a5533f" />
          ))}
          <Box size={[w - 1.2, 1.2, 0.2]} position={[0, 0.7, -item.halfH + 0.1]} color="#241511" />
          <Box size={[w, 0.45, d]} position={[0, 1.45, 0]} color="#a5533f" />
          <Box size={[w + 0.3, 0.15, d + 0.25]} position={[0, 1.75, 0.05]} color="#5a3720" />
          <Box size={[w * 0.6, 1.1, d * 0.7]} position={[0, 2.35, -0.15]} color="#8f4636" />
          {[-1, -0.7, 0.9].map((x, i) => (
            <mesh key={x} position={[x, 1.98, 0.3]} castShadow>
              <cylinderGeometry args={[0.08, 0.08, 0.3 - i * 0.05, 8]} />
              <meshStandardMaterial color="#f3e9d2" emissive="#ffb45a" emissiveIntensity={0.35} />
            </mesh>
          ))}
          <Fire />
        </group>
      );
    case "armchair": {
      const side = Math.sign(item.x);
      return (
        <group>
          <Box size={[w, 0.45, d]} position={[0, 0.25, 0]} color="#3f7d6e" />
          <Box size={[w, 1, 0.3]} position={[0, 0.6, item.halfH - 0.15]} color="#356b5e" />
          {[-1, 1].map((s) => (
            <Box key={s} size={[0.22, 0.7, d]} position={[s * (item.halfW - 0.11), 0.35, 0]} color="#356b5e" />
          ))}
          <Box size={[0.45, 0.4, 0.2]} position={[side * 0.1, 0.68, item.halfH - 0.4]} color="#f2c230" />
        </group>
      );
    }
    case "lamp":
      return (
        <group>
          <Box size={[0.45, 0.08, 0.45]} position={[0, 0.04, 0]} color="#3a2a20" />
          <Box size={[0.08, 1.7, 0.08]} position={[0, 0.9, 0]} color="#3a2a20" />
          <mesh position={[0, 1.85, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.42, 0.45, 16, 1, true]} />
            <meshStandardMaterial color="#ffe0a8" emissive="#ffb45a" emissiveIntensity={0.9} side={2} />
          </mesh>
          <pointLight position={[0, 1.7, 0]} color="#ffc478" intensity={9} distance={7} />
        </group>
      );
    case "table":
      return (
        <group>
          <Box size={[w, 0.15, d]} position={[0, 0.75, 0]} color="#8a5a35" />
          <Box size={[w * 0.8, 0.7, d * 0.7]} position={[0, 0.35, 0]} color="#6e4628" />
          <ReadyButton
            pressed={stations.ready}
            near={stations.zone === "ready"}
            label={stations.readyLabel}
            onUse={stations.onUse}
          />
          {[-1.15, 1.15].map((x, i) => (
            <mesh key={x} position={[x, 0.95, -0.35]} castShadow>
              <cylinderGeometry args={[0.28, 0.2, 0.25, 12]} />
              <meshStandardMaterial color={["#f2c230", "#4fc3f7"][i]} />
            </mesh>
          ))}
        </group>
      );
    case "sofa": {
      // Backrest faces the nearest side wall.
      const side = Math.sign(item.x);
      return (
        <group>
          <Box size={[w, 0.5, d]} position={[0, 0.25, 0]} color="#c2554f" />
          <Box size={[0.35, 1.1, d]} position={[side * (item.halfW - 0.18), 0.55, 0]} color="#a8433e" />
          <Box size={[w, 0.8, 0.3]} position={[0, 0.4, -item.halfH + 0.15]} color="#a8433e" />
          <Box size={[w, 0.8, 0.3]} position={[0, 0.4, item.halfH - 0.15]} color="#a8433e" />
        </group>
      );
    }
    case "plant":
      return (
        <group>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.35, 0.25, 0.6, 10]} />
            <meshStandardMaterial color="#b5653a" />
          </mesh>
          <mesh position={[0, 1, 0]} castShadow>
            <icosahedronGeometry args={[0.55, 0]} />
            <meshStandardMaterial color="#3f9d5a" flatShading />
          </mesh>
        </group>
      );
    case "wardrobe":
      return <Wardrobe w={w} d={d} open={stations.zone === "wardrobe"} onUse={stations.onUse} />;
    case "tv":
      return (
        <group>
          <Box size={[w, 0.6, d]} position={[0, 0.3, 0]} color="#6e4628" />
          <Box size={[w * 0.85, 1.3, 0.15]} position={[0, 1.3, 0]} color="#222831" />
          <Box size={[w * 0.75, 1.05, 0.02]} position={[0, 1.3, 0.09]} color="#4fc3f7" />
        </group>
      );
    case "bookshelf":
      return (
        <group>
          <Box size={[w, 1.8, d]} position={[0, 0.9, 0]} color="#8a5a35" />
          {[0.5, 1.1, 1.6].map((y, row) =>
            Array.from({ length: 6 }, (_, i) => (
              <Box
                key={`${row}-${i}`}
                size={[0.3, 0.38, 0.05]}
                position={[-item.halfW + 0.22 + i * 0.35, y, d / 2 + 0.01]}
                color={["#ef4b4b", "#4f7cff", "#3fbf6b", "#f2c230"][(i + row) % 4]}
              />
            )),
          )}
        </group>
      );
  }
}

function Flat({ rect, color, y }: { rect: Rect; color: string; y: number }) {
  return (
    <mesh position={[rect.x, y, rect.y]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[rect.halfW * 2, rect.halfH * 2]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Station({ rect, color, label }: { rect: Rect; color: string; label: string }) {
  return (
    <group>
      <Flat rect={rect} color={color} y={0.02} />
      <Html center position={[rect.x, 0.1, rect.y]} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
        <span className="whitespace-nowrap text-xs font-bold text-white drop-shadow">{label}</span>
      </Html>
    </group>
  );
}

/** Windows, pictures and string lights on the back wall. */
function WallDecor() {
  const z = BACK_WALL_Z + 0.02;
  return (
    <group>
      {[-8, 8].map((x) => (
        <group key={x} position={[x * 0.68, 1.85, z]}>
          <Box size={[1.5, 1.3, 0.06]} position={[0, 0, 0]} color="#f3e9d2" />
          <mesh position={[0, 0, 0.04]}>
            <planeGeometry args={[1.3, 1.1]} />
            <meshBasicMaterial color="#1d2b55" />
          </mesh>
          <mesh position={[0.3, 0.22, 0.05]}>
            <circleGeometry args={[0.15, 16]} />
            <meshBasicMaterial color="#fdf3c4" />
          </mesh>
          <Box size={[0.07, 1.1, 0.04]} position={[0, 0, 0.07]} color="#f3e9d2" />
          <Box size={[1.3, 0.07, 0.04]} position={[0, 0, 0.07]} color="#f3e9d2" />
        </group>
      ))}
      {[
        { x: -2.1, color: "#4fc3f7" },
        { x: 2.1, color: "#ef8354" },
      ].map((p) => (
        <group key={p.x} position={[p.x, 2.05, z]}>
          <Box size={[0.8, 0.65, 0.06]} position={[0, 0, 0]} color="#5a3720" />
          <Box size={[0.64, 0.49, 0.02]} position={[0, 0, 0.04]} color={p.color} />
        </group>
      ))}
      {Array.from({ length: 33 }, (_, i) => (
        <mesh
          key={i}
          position={[-ROOM_HALF_WIDTH + 0.4 + i * 0.6, 2.68 - Math.abs(Math.sin(i * 0.8)) * 0.2, z + 0.08]}
        >
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshBasicMaterial color={["#ffd166", "#ff7b7b", "#8ee3a0", "#86c5ff"][i % 4]} />
        </mesh>
      ))}
    </group>
  );
}

export interface RoomProps {
  /** A game is on: hide lobby labels so they do not clutter the stage. */
  playing: boolean;
  zone: Zone;
  ready: boolean;
  /** Text floating above the ready button. */
  readyLabel: string;
  onUse: () => void;
}

/** The cozy lounge: wooden floor, walls, rug, stations and furniture. */
export default function Room(stations: RoomProps) {
  const planks = Math.ceil((ROOM_HALF_WIDTH * 2) / PLANK_WIDTH);
  const plankWidth = (ROOM_HALF_WIDTH * 2) / planks;
  return (
    <group>
      {Array.from({ length: planks }, (_, i) => (
        <Flat
          key={i}
          rect={{
            x: -ROOM_HALF_WIDTH + plankWidth * (i + 0.5),
            y: 0,
            halfW: plankWidth / 2,
            halfH: ROOM_HALF_HEIGHT,
          }}
          color={i % 2 === 0 ? "#b9855a" : "#ae7b52"}
          y={0}
        />
      ))}

      <Box
        size={[ROOM_HALF_WIDTH * 2 + 0.6, WALL_HEIGHT, 0.3]}
        position={[0, WALL_HEIGHT / 2, -ROOM_HALF_HEIGHT - 0.15]}
        color="#8a5f57"
      />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          size={[0.3, WALL_HEIGHT, ROOM_HALF_HEIGHT * 2]}
          position={[side * (ROOM_HALF_WIDTH + 0.15), WALL_HEIGHT / 2, 0]}
          color="#6f4b46"
        />
      ))}
      {/* Front wall is low so it never hides players. */}
      <Box
        size={[ROOM_HALF_WIDTH * 2 + 0.6, 0.35, 0.3]}
        position={[0, 0.17, ROOM_HALF_HEIGHT + 0.15]}
        color="#6f4b46"
      />

      <WallDecor />
      <Flat rect={{ x: 0, y: 0.4, halfW: 3.8, halfH: 2.8 }} color="#8e3b46" y={0.01} />
      <Flat rect={{ x: 0, y: 0.4, halfW: 3.4, halfH: 2.4 }} color="#e0c097" y={0.014} />
      <Flat rect={{ x: 0, y: 0.4, halfW: 3.1, halfH: 2.1 }} color="#a44a53" y={0.018} />
      <Flat rect={{ x: 0, y: -5.2, halfW: 1.8, halfH: 0.8 }} color="#5d3a4f" y={0.012} />
      <Station rect={WARDROBE_ZONE} color="#7c4dff" label={stations.playing ? "" : "Wardrobe"} />

      {FURNITURE.map((item) => (
        <group key={`${item.kind}-${item.x}-${item.y}`} position={[item.x, 0, item.y]}>
          <Piece item={item} stations={stations} />
        </group>
      ))}
    </group>
  );
}
