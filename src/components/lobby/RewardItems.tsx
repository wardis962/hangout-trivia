"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { IcosahedronGeometry, type Group } from "three";
import { Particles } from "./characters/effects";
import { ease, type Motion, type MotionRef } from "./characters/motion";
import { Kit, seeded, type Vec3 } from "./room/kit";

// Hats that nobody can buy. Like every hat they sit on y = 0, on a head about 0.32 wide.

const cheering = (m: Motion): boolean => !m.moving && m.pose === "cheer";
const DROP = new IcosahedronGeometry(1, 0);

// ---- Golden Dallah: ten wins ----

const GOLD = { color: "#d98a1c", top: "#ffd34f" };

const DALLAH = (() => {
  const kit = new Kit();
  const flat: Vec3 = [Math.PI / 2, 0, 0];
  kit.spin([[0.02, 0.0], [0.2, 0.0], [0.27, 0.07], [0.285, 0.15], [0.24, 0.25], [0.15, 0.34], [0.135, 0.4], [0.185, 0.47]], GOLD, 24);
  // The lid, with its little tower.
  kit.spin([[0.195, 0.465], [0.17, 0.52], [0.09, 0.57], [0.03, 0.6], [0.022, 0.66], [0.01, 0.7]], GOLD, 20);
  kit.ball(0.036, { at: [0, 0.71, 0], color: "#fff0b0" }, 10);
  for (const [r, y] of [[0.282, 0.11], [0.268, 0.19], [0.145, 0.37]] as const) kit.ring(r, 0.012, { at: [0, y, 0], turn: flat, color: "#a8323a" }, 28);
  // Small red stones around the belly.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kit.ball(0.02, { at: [Math.sin(a) * 0.285, 0.15, Math.cos(a) * 0.285], color: "#fff0b0" }, 7);
  }
  // The beak, long and curved.
  const beak: Vec3[] = [[-0.13, 0.36, 0], [-0.22, 0.4, 0], [-0.3, 0.46, 0], [-0.36, 0.5, 0], [-0.42, 0.5, 0]];
  beak.slice(1).forEach(([x, y], i) => {
    const [px, py] = beak[i];
    const wide = 0.066 - i * 0.012;
    kit.tube(wide - 0.012, wide, Math.hypot(x - px, y - py) + 0.03, { at: [(x + px) / 2, (y + py) / 2, 0], turn: [0, 0, Math.atan2(y - py, x - px) - Math.PI / 2], ...GOLD }, 10);
  });
  // The handle.
  for (let i = 0; i < 12; i++) {
    const a = -1.25 + (i / 11) * 2.5;
    kit.ball(0.03, { at: [0.17 + Math.cos(a) * 0.19, 0.27 + Math.sin(a) * 0.17, 0], ...GOLD }, 8);
  }
  return kit.build();
})();
/** The pot alone. It also stands on the ready table. */
export function DallahModel() {
  return (
    <mesh geometry={DALLAH}>
      <meshStandardMaterial vertexColors emissive="#8a4a00" emissiveIntensity={0.35} roughness={0.22} metalness={0.35} />
    </mesh>
  );
}
const pourRate = (m: Motion): number => (cheering(m) ? 26 : 0);

export function GoldenDallah({ motion }: { motion: MotionRef }) {
  const pot = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    if (!pot.current) return;
    const t = clock.elapsedTime + motion.current.offset;
    // Leans over to pour for the winner, otherwise it only balances.
    const lean = cheering(motion.current) ? 0.5 + Math.sin(t * 5) * 0.08 : motion.current.moving ? Math.sin(t * 11) * 0.09 : Math.sin(t * 1.6) * 0.03;
    pot.current.rotation.z = ease(pot.current.rotation.z, lean, dt, 9);
  });
  return (
    <group>
      <group ref={pot} scale={0.95}>
        <DallahModel />
      </group>
      <group position={[-0.55, 0, 0]}>
        <Particles motion={motion} geometry={DROP} color="#7a4524" rate={pourRate} count={22} size={0.04} life={0.7} lift={0.2} gravity={4} y={0.2} spread={0.05} />
      </group>
    </group>
  );
}

// ---- Mansaf Tray: three times MVP ----

const MANSAF = (() => {
  const kit = new Kit();
  const random = seeded(21);
  const mound = (x: number, z: number): number => 0.1 + 0.2 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.17));
  kit.tube(0.54, 0.4, 0.07, { at: [0, 0.04, 0], color: "#8c97b3", top: "#e6ecfb" }, 32);
  kit.ring(0.53, 0.022, { at: [0, 0.08, 0], turn: [Math.PI / 2, 0, 0], color: "#f4f7ff" }, 36);
  // Shrak bread hangs over the edge of the rice.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    kit.ball(0.15, { at: [Math.sin(a) * 0.33, 0.09, Math.cos(a) * 0.33], scale: [1, 0.16, 1], color: "#d9ab6c", top: "#f3d9a4" }, 10);
  }
  kit.ball(0.4, { at: [0, 0.09, 0], scale: [1, 0.55, 1], color: "#f3e2b0", top: "#fff9e6" }, 20);
  // Meat, two pieces on the bone.
  const meat: [number, number, number][] = [[0, 0.14, 0.4], [0.2, -0.02, 1.7], [-0.19, 0.02, 2.9], [0.03, -0.18, 4.1]];
  meat.forEach(([x, z, turn], i) => {
    kit.within({ at: [x, mound(x, z) + 0.03, z], turn: [0.1, turn, 0.15] }, () => {
      kit.ball(0.105, { scale: [1.25, 0.75, 0.9], color: "#6f3c20", top: "#a8653a" }, 9);
      if (i % 2) return;
      kit.tube(0.02, 0.024, 0.2, { at: [0.15, 0.04, 0], turn: [0, 0, -1.2], color: "#fff1dc" }, 8);
      kit.ball(0.036, { at: [0.25, 0.08, 0], color: "#fffaf0" }, 8);
    });
  });
  // Almonds and parsley.
  for (let i = 0; i < 46; i++) {
    const a = random() * Math.PI * 2;
    const r = 0.08 + random() * 0.27;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const at: Vec3 = [x, mound(x, z) + 0.015, z];
    if (i % 3 === 0) kit.box([0.03, 0.012, 0.022], { at, turn: [random(), random() * 3, random()], color: "#3f9b4f" });
    else kit.ball(0.022, { at, turn: [0, random() * 3, 0], scale: [1.5, 0.6, 0.8], color: "#d08a44", top: "#efbd78" }, 6);
  }
  return kit.build();
})();
const steamRate = (m: Motion): number => (cheering(m) ? 5 : 3);
const almondRate = (m: Motion): number => (cheering(m) ? 18 : 0);

export function MansafTray({ motion }: { motion: MotionRef }) {
  const tray = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    if (!tray.current) return;
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    // Carried like at a wedding: tilts with every step, and spins for a win.
    tray.current.rotation.z = ease(tray.current.rotation.z, m.moving ? Math.sin(t * 11) * 0.1 : Math.sin(t * 1.5) * 0.02, dt, 10);
    tray.current.rotation.y += dt * (cheering(m) ? 4 : 0.25);
    tray.current.position.y = ease(tray.current.position.y, cheering(m) ? 0.1 + Math.abs(Math.sin(t * 6)) * 0.14 : 0.02, dt, 14);
  });
  return (
    <group>
      <group ref={tray} scale={0.95}>
        <mesh geometry={MANSAF}>
          <meshStandardMaterial vertexColors emissive="#3a2a18" emissiveIntensity={0.3} roughness={0.7} />
        </mesh>
      </group>
      <Particles motion={motion} geometry={DROP} color="#fff6e6" rate={steamRate} count={8} size={0.035} life={1.3} lift={0.45} gravity={-0.1} y={0.35} spread={0.2} />
      <Particles motion={motion} geometry={DROP} color="#efbd78" rate={almondRate} count={18} size={0.04} life={1} lift={2} gravity={5} y={0.35} spread={0.35} />
    </group>
  );
}
