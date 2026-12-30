"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  CustomBlending,
  Float32BufferAttribute,
  Matrix4,
  NormalBlending,
  OneFactor,
  Quaternion,
  RingGeometry,
  SrcAlphaFactor,
  Vector3,
  ZeroFactor,
  type BufferGeometry,
  type InstancedMesh,
  type MeshBasicMaterial,
} from "three";
import type { Motion, MotionRef } from "./motion";

type Vec3 = [number, number, number];

/** Adds light and leaves alpha alone. Plain additive blending darkens the page behind a see-through canvas, like the shop's. */
export const ADD_LIGHT = {
  blending: CustomBlending,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;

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
        {...ADD_LIGHT}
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

    // Most of the time nothing is flying, and then this costs nothing.
    const perSecond = rate(motion.current);
    inst.visible = perSecond > 0 || items.some((p) => p.age < p.life);
    if (!inst.visible) return;
    inst.updateWorldMatrix(true, false);

    budget.current = Math.min(budget.current + perSecond * dt, count);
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
        {...(glow ? ADD_LIGHT : { blending: NormalBlending })}
        depthWrite={!glow}
        toneMapped={!glow}
      />
    </instancedMesh>
  );
}
