"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  Float32BufferAttribute,
  Matrix4,
  NormalBlending,
  Quaternion,
  RingGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import { FaceItem } from "../Accessories";
import { WALK_RATE, ease, type Motion, type MotionRef } from "./motion";

type Vec3 = [number, number, number];

export interface CharacterProps {
  color: string;
  hat: string;
  face: string;
  motion: MotionRef;
}

const EYE_X = 0.17;

/** Eyes, cheeks, mouth and the face item. Every character uses it, so every face item fits all of them. */
export function Face({
  motion,
  item,
  position,
  tilt = -0.2,
  scale = 1,
}: {
  motion: MotionRef;
  item: string;
  position: Vec3;
  tilt?: number;
  scale?: number;
}) {
  const eyes = useRef<Group>(null);
  const smile = useRef<Mesh>(null);
  const grin = useRef<Mesh>(null);
  const scream = useRef<Mesh>(null);
  useFrame(({ clock }, dt) => {
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    const pose = m.moving ? "idle" : m.pose;
    const blink = t % 3.7 < 0.13 ? 0.1 : 1;
    if (eyes.current) {
      eyes.current.scale.y = ease(eyes.current.scale.y, pose === "panic" ? 1.4 : blink * (pose === "slump" ? 0.55 : 1), dt, 40);
      // Looks up and around while thinking.
      eyes.current.position.x = ease(eyes.current.position.x, pose === "thinking" ? Math.sin(t * 1.7) * 0.04 : 0, dt);
      eyes.current.position.y = ease(eyes.current.position.y, pose === "thinking" ? 0.035 : 0, dt);
    }
    if (smile.current) {
      smile.current.visible = pose !== "cheer" && pose !== "panic";
      smile.current.rotation.z = pose === "slump" ? 0 : Math.PI;
      smile.current.position.y = pose === "slump" ? -0.19 : -0.12;
    }
    if (grin.current) grin.current.visible = pose === "cheer";
    if (scream.current) {
      scream.current.visible = pose === "panic";
      scream.current.scale.set(0.8, 1.15 + Math.sin(t * 40) * 0.15, 0.4);
    }
  });
  return (
    <group position={position} rotation={[tilt, 0, 0]} scale={scale}>
      <group ref={eyes}>
        {[-EYE_X, EYE_X].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh scale={[1, 1.3, 0.55]}>
              <sphereGeometry args={[0.085, 14, 12]} />
              <meshStandardMaterial color="#1c1218" roughness={0.15} />
            </mesh>
            <mesh position={[0.025, 0.045, 0.043]}>
              <sphereGeometry args={[0.03, 8, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[-0.025, -0.04, 0.042]}>
              <sphereGeometry args={[0.014, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
      </group>
      {[-0.29, 0.29].map((x) => (
        <mesh key={x} position={[x, -0.11, -0.03]} scale={[1.3, 0.8, 0.5]}>
          <sphereGeometry args={[0.05, 10, 8]} />
          <meshStandardMaterial color="#ff8a94" />
        </mesh>
      ))}
      {/* Half a ring: turned over it is a smile, upright it is a frown. */}
      <mesh ref={smile} position={[0, -0.12, 0.01]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.055, 0.016, 6, 12, Math.PI]} />
        <meshBasicMaterial color="#1c1218" />
      </mesh>
      <mesh ref={grin} position={[0, -0.1, 0]} rotation={[0, 0, Math.PI]} scale={[1, 1, 0.4]} visible={false}>
        <sphereGeometry args={[0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial color="#7a1f2e" />
      </mesh>
      <mesh ref={scream} position={[0, -0.17, 0]} visible={false}>
        <sphereGeometry args={[0.085, 12, 10]} />
        <meshBasicMaterial color="#5a1420" />
      </mesh>
      <FaceItem id={item} />
    </group>
  );
}

/** Two stubby feet that step while walking. */
export function Feet({ motion, color, spread = 0.19 }: { motion: MotionRef; color: string; spread?: number }) {
  const feet = useRef<Group>(null);
  useFrame(({ clock }) => {
    const m = motion.current;
    const panic = m.pose === "panic";
    const t = (clock.elapsedTime + m.offset) * WALK_RATE * (panic ? 3 : 1);
    feet.current?.children.forEach((foot, i) => {
      const s = m.moving || panic ? Math.sin(t + i * Math.PI) : 0;
      foot.position.z = 0.06 + s * 0.14;
      foot.position.y = 0.08 + Math.max(0, s) * 0.08;
    });
  });
  return (
    <group ref={feet}>
      {[-spread, spread].map((x) => (
        <mesh key={x} position={[x, 0.08, 0.06]} scale={[1, 0.7, 1.35]}>
          <sphereGeometry args={[0.12, 12, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

/** A disc that is bright in the middle and gone at the edge: a glow without a real (costly) light. */
const GLOW_DISC = (() => {
  const geo = new RingGeometry(0, 1, 32, 10);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const left = Math.max(0, 1 - Math.hypot(pos.getX(i), pos.getY(i)));
    colors.fill(left ** 2.6, i * 3, i * 3 + 3); // steep, so there is no visible rim
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
})();

export function Glow({
  color,
  size,
  position = [0, 0, 0],
  flat = false,
  materialRef,
}: {
  color: string;
  size: number;
  position?: Vec3;
  /** Lies on the floor instead of standing up. */
  flat?: boolean;
  materialRef?: React.Ref<MeshBasicMaterial>;
}) {
  return (
    <mesh geometry={GLOW_DISC} position={position} rotation={[flat ? -Math.PI / 2 : 0, 0, 0]} scale={size} renderOrder={1}>
      <meshBasicMaterial
        ref={materialRef}
        color={color}
        vertexColors
        transparent
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

interface Particle {
  age: number;
  life: number;
  pos: Vector3;
  vel: Vector3;
}

const point = new Vector3();
const scaleVec = new Vector3();
const spin = new Quaternion();
const matrix = new Matrix4();
const AXIS = new Vector3(0.4, 0.8, 0.45).normalize();
const tint = new Color();

/**
 * A small fixed pool drawn in one call. Particles live in world space, so they stay behind
 * as a trail when the character walks on.
 */
export function Particles({
  motion,
  geometry,
  color,
  rate,
  count = 16,
  life = 1,
  size = 0.1,
  spread = 0.35,
  lift = 0.6,
  gravity = 0,
  y = 0.3,
  glow = false,
  rainbow = false,
}: {
  motion: MotionRef;
  geometry: BufferGeometry;
  color: string;
  /** Particles per second for what the character is doing. */
  rate: (m: Motion) => number;
  count?: number;
  life?: number;
  size?: number;
  spread?: number;
  lift?: number;
  gravity?: number;
  y?: number;
  glow?: boolean;
  rainbow?: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const pool = useRef<Particle[]>([]);
  const budget = useRef(0);
  useFrame(({ clock }, delta) => {
    const inst = mesh.current;
    if (!inst) return;
    const dt = Math.min(delta, 0.05);
    const items = pool.current;
    while (items.length < count) items.push({ age: 1, life: 0, pos: new Vector3(), vel: new Vector3() });
    inst.updateWorldMatrix(true, false);

    budget.current = Math.min(budget.current + rate(motion.current) * dt, count);
    for (const p of items) {
      if (budget.current < 1) break;
      if (p.age < p.life) continue;
      budget.current -= 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * spread;
      p.age = 0;
      p.life = life * (0.7 + Math.random() * 0.6);
      inst.getWorldPosition(p.pos);
      p.pos.x += Math.cos(a) * r;
      p.pos.y += y + Math.random() * 0.25;
      p.pos.z += Math.sin(a) * r;
      p.vel.set(Math.cos(a) * spread, lift * (0.6 + Math.random() * 0.8), Math.sin(a) * spread);
    }
    if (budget.current > 1) budget.current = 1; // pool is full

    items.forEach((p, i) => {
      p.age += dt;
      const alive = p.age < p.life;
      if (alive) {
        p.vel.y -= gravity * dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.pos.y < 0.05) p.pos.y = 0.05;
      }
      const left = alive ? 1 - p.age / p.life : 0;
      point.copy(p.pos);
      inst.worldToLocal(point);
      spin.setFromAxisAngle(AXIS, p.age * 4 + i);
      scaleVec.setScalar(alive ? size * Math.min(1, left * 2) : 0);
      inst.setMatrixAt(i, matrix.compose(point, spin, scaleVec));
      if (rainbow) inst.setColorAt(i, tint.setHSL((i / count + clock.elapsedTime * 0.15) % 1, 0.95, 0.55));
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshBasicMaterial
        color={rainbow ? "#ffffff" : color}
        transparent={glow}
        blending={glow ? AdditiveBlending : NormalBlending}
        depthWrite={!glow}
        toneMapped={!glow}
      />
    </instancedMesh>
  );
}
