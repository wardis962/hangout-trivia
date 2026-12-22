"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import {
  AdditiveBlending,
  Color,
  LatheGeometry,
  Matrix4,
  OctahedronGeometry,
  Quaternion,
  Vector2,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
  type PointLight,
} from "three";
import { Kit } from "./kit";

const FLAME = new LatheGeometry([[0, 0], [0.13, 0.08], [0.17, 0.22], [0.12, 0.42], [0.05, 0.62], [0, 0.78]].map(([r, y]) => new Vector2(r, y)), 10);
const EMBER = new OctahedronGeometry(1);
/** Back to front, dark to bright. */
const FLAMES = [
  { x: -0.34, z: 0.06, w: 1.15, h: 0.8, color: "#e8451c" },
  { x: 0.32, z: 0.06, w: 1.2, h: 0.9, color: "#e8451c" },
  { x: 0, z: 0.04, w: 1.7, h: 1.2, color: "#f2641c" },
  { x: -0.17, z: 0.2, w: 1.05, h: 0.85, color: "#ff9a26" },
  { x: 0.17, z: 0.2, w: 1.0, h: 0.75, color: "#ff9a26" },
  { x: 0, z: 0.28, w: 0.85, h: 0.6, color: "#ffe07a" },
];
const EMBERS = 9;

const matrix = new Matrix4();
const place = new Vector3();
const size = new Vector3();
const sway = new Quaternion();
const FORWARD = new Vector3(0, 0, 1);
const tint = new Color();

/** Flames, rising embers and the one real light in the room. Mutates refs only. */
export function Fire({ x, z }: { x: number; z: number }) {
  const flames = useRef<InstancedMesh>(null);
  const embers = useRef<InstancedMesh>(null);
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (light.current) {
      light.current.intensity = 24 + Math.sin(t * 9) * 2.5 + Math.sin(t * 17.3) * 1.5 + Math.sin(t * 4.1) * 1.5;
    }
    const f = flames.current;
    if (f) {
      FLAMES.forEach((flame, i) => {
        const flicker = 1 + Math.sin(t * (6 + i * 1.3) + i * 2) * 0.14 + Math.sin(t * 13 + i) * 0.06;
        sway.setFromAxisAngle(FORWARD, Math.sin(t * 3 + i * 1.7) * 0.09);
        f.setMatrixAt(i, matrix.compose(place.set(flame.x, 0.3, flame.z), sway, size.set(flame.w, flame.h * flicker, flame.w * 0.7)));
        f.setColorAt(i, tint.set(flame.color));
      });
      f.instanceMatrix.needsUpdate = true;
      if (f.instanceColor) f.instanceColor.needsUpdate = true;
    }
    const e = embers.current;
    if (e) {
      for (let i = 0; i < EMBERS; i++) {
        const life = (t * (0.35 + (i % 3) * 0.08) + i / EMBERS) % 1;
        place.set(Math.sin(i * 5.1 + t * 1.3) * 0.32, 0.5 + life * 1.0, 0.32 + life * 0.25);
        e.setMatrixAt(i, matrix.compose(place, sway, size.setScalar(0.028 * (1 - life))));
      }
      e.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group position={[x, 0, z]}>
      <instancedMesh ref={flames} args={[FLAME, undefined, FLAMES.length]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={embers} args={[EMBER, undefined, EMBERS]} frustumCulled={false}>
        <meshBasicMaterial color="#ffc45a" toneMapped={false} />
      </instancedMesh>
      <pointLight ref={light} position={[0, 0.9, 1.1]} color="#ff9340" distance={11} intensity={24} />
    </group>
  );
}

/** One door, hinged at x = 0 and reaching toward `side`. */
function doorGeometry(width: number, side: 1 | -1) {
  const k = new Kit(true);
  k.soft([width - 0.02, 1.84, 0.07], { at: [(side * width) / 2, 1.12, 0], color: "#a56e42" }, 0.025, 1);
  for (const [y, h] of [[1.52, 0.8], [0.62, 0.62]]) {
    k.soft([width - 0.3, h, 0.05], { at: [(side * width) / 2, y, 0.03], color: "#8f5c36" }, 0.025, 1);
    k.soft([width - 0.42, h - 0.12, 0.05], { at: [(side * width) / 2, y, 0.045], color: "#b98252" }, 0.025, 1);
  }
  k.ball(0.05, { at: [side * (width - 0.1), 1.08, 0.08], color: "#e8b84e" }, 10);
  return k.build();
}

const DOOR_WIDTH = 1.24;
const LEFT_DOOR = doorGeometry(DOOR_WIDTH, 1);
const RIGHT_DOOR = doorGeometry(DOOR_WIDTH, -1);

/** Doors swing open and light spills out while the local player stands at the wardrobe. */
export function WardrobeDoors({ x, z, open, onUse }: { x: number; z: number; open: boolean; onUse: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame((_, dt) => {
    const target = open ? 1.9 : 0;
    const k = Math.min(1, dt * 8);
    if (left.current) left.current.rotation.y += (-target - left.current.rotation.y) * k;
    if (right.current) right.current.rotation.y += (target - right.current.rotation.y) * k;
  });
  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        e.stopPropagation();
        onUse();
      }}
    >
      <mesh position={[0, 1.2, 0.2]} visible={open}>
        <planeGeometry args={[2.3, 1.7]} />
        <meshBasicMaterial color="#ffb14a" transparent opacity={0.22} blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={left} position={[-DOOR_WIDTH, 0, 0.55]}>
        <mesh geometry={LEFT_DOOR}>
          <meshStandardMaterial vertexColors roughness={0.8} />
        </mesh>
      </group>
      <group ref={right} position={[DOOR_WIDTH, 0, 0.55]}>
        <mesh geometry={RIGHT_DOOR}>
          <meshStandardMaterial vertexColors roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}

/** The dome of the big button: red when not ready, green and pushed in when ready. */
export function ReadyButton({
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
      const target = pressed ? 0.9 : 0.99;
      dome.current.position.y += (target - dome.current.position.y) * Math.min(1, dt * 14);
    }
    if (ring.current) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 6) * 0.06;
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
      <mesh ref={dome} position={[0, 0.99, 0]} scale={[1, 0.62, 1]}>
        <sphereGeometry args={[0.49, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={near ? 0.7 : 0.35} roughness={0.2} />
      </mesh>
      <mesh ref={ring} position={[0, 0.9, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={near}>
        <ringGeometry args={[0.8, 0.9, 40]} />
        <meshBasicMaterial color="#ffe08a" />
      </mesh>
      {/* Always mounted, only its content goes: removing an Html label can make React throw. */}
      <Html center position={[0, 2, 0]} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
        {label && (
          <span className="whitespace-nowrap rounded-full bg-night/80 px-2.5 py-0.5 text-sm font-extrabold text-ember">
            {label}
          </span>
        )}
      </Html>
    </group>
  );
}
