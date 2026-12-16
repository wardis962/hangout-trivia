"use client";

import { Html } from "@react-three/drei";
import {
  FURNITURE,
  READY_ZONE,
  ROOM_HALF_HEIGHT,
  ROOM_HALF_WIDTH,
  WARDROBE_ZONE,
  type Furniture,
  type Rect,
} from "@/shared/lobby";

const WALL_HEIGHT = 2.2;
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
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

/** One furniture piece, drawn inside its collision rectangle. */
function Piece({ item }: { item: Furniture }) {
  const w = item.halfW * 2;
  const d = item.halfH * 2;
  switch (item.kind) {
    case "table":
      return (
        <group>
          <Box size={[w, 0.15, d]} position={[0, 0.75, 0]} color="#8a5a35" />
          <Box size={[w * 0.8, 0.7, d * 0.7]} position={[0, 0.35, 0]} color="#6e4628" />
          {[-0.9, 0, 0.9].map((x, i) => (
            <mesh key={x} position={[x, 0.95, i === 1 ? 0.2 : -0.2]}>
              <cylinderGeometry args={[0.28, 0.2, 0.25, 12]} />
              <meshStandardMaterial color={["#f2c230", "#ef4b4b", "#4fc3f7"][i]} />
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
          <mesh position={[0, 1, 0]}>
            <icosahedronGeometry args={[0.55, 0]} />
            <meshStandardMaterial color="#3f9d5a" flatShading />
          </mesh>
        </group>
      );
    case "wardrobe":
      return (
        <group>
          <Box size={[w, 2, d]} position={[0, 1, 0]} color="#7b5236" />
          <Box size={[0.06, 1.8, 0.02]} position={[0, 1, d / 2 + 0.01]} color="#4a2f1d" />
          <Box size={[0.1, 0.3, 0.06]} position={[-0.2, 1, d / 2 + 0.03]} color="#f2c230" />
          <Box size={[0.1, 0.3, 0.06]} position={[0.2, 1, d / 2 + 0.03]} color="#f2c230" />
        </group>
      );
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
            Array.from({ length: 10 }, (_, i) => (
              <Box
                key={`${row}-${i}`}
                size={[0.3, 0.38, 0.05]}
                position={[-1.75 + i * 0.39, y, d / 2 + 0.01]}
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
    <mesh position={[rect.x, y, rect.y]} rotation={[-Math.PI / 2, 0, 0]}>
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

/** The cozy lounge: wooden floor, walls, rug, stations and furniture. */
export default function Room() {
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
        color="#5b6c8f"
      />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          size={[0.3, WALL_HEIGHT, ROOM_HALF_HEIGHT * 2]}
          position={[side * (ROOM_HALF_WIDTH + 0.15), WALL_HEIGHT / 2, 0]}
          color="#4c5b7a"
        />
      ))}
      {/* Front wall is low so it never hides players. */}
      <Box
        size={[ROOM_HALF_WIDTH * 2 + 0.6, 0.35, 0.3]}
        position={[0, 0.17, ROOM_HALF_HEIGHT + 0.15]}
        color="#4c5b7a"
      />

      <Flat rect={{ x: 0, y: 0.4, halfW: 3.8, halfH: 2.8 }} color="#6d4c8d" y={0.01} />
      <Station rect={WARDROBE_ZONE} color="#7c4dff" label="Wardrobe" />
      <Station rect={READY_ZONE} color="#1fa971" label="Ready" />

      {FURNITURE.map((item) => (
        <group key={`${item.kind}-${item.x}-${item.y}`} position={[item.x, 0, item.y]}>
          <Piece item={item} />
        </group>
      ))}
    </group>
  );
}
