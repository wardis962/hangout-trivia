"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Float32BufferAttribute, IcosahedronGeometry, SphereGeometry, type BufferGeometry, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { Hat } from "../Accessories";
import { Kit } from "../room/kit";
import { ADD_LIGHT, Glow, Particles } from "./effects";
import { WALK_RATE, ease, type Motion } from "./motion";
import { Face, type CharacterProps } from "./parts";

const FUR = { color: "#b9803f", top: "#e7bd7c" };
const GOLD = "#ffc62e";
const HEAD: [number, number, number] = [0, 1.24, 0.3];

const BODY = (() => {
  const kit = new Kit();
  kit.ball(1, { at: [0, 0.66, -0.22], scale: [0.41, 0.31, 0.52], ...FUR }, 22);
  kit.ball(0.27, { at: [0, 1.06, -0.42], scale: [0.95, 1.2, 0.95], ...FUR }, 16);
  kit.tube(0.15, 0.2, 0.55, { at: [0, 0.88, 0.22], turn: [0.25, 0, 0], ...FUR }, 14);
  // Darker wool on the hump.
  kit.ball(0.13, { at: [0, 1.33, -0.42], scale: [1.2, 0.6, 1.1], color: "#8f5d2b" }, 9);
  return kit.build();
})();
const LEG = (() => {
  const kit = new Kit();
  kit.tube(0.085, 0.07, 0.44, { at: [0, -0.22, 0], ...FUR }, 10);
  kit.ball(0.075, { at: [0, -0.24, 0.015], color: "#b9803f" }, 8);
  kit.ball(0.1, { at: [0, -0.44, 0.03], scale: [1, 0.55, 1.25], color: "#7a4a24" }, 10);
  return kit.build();
})();
const TAIL = (() => {
  const kit = new Kit();
  kit.tube(0.03, 0.022, 0.34, { at: [0, -0.17, 0], ...FUR }, 7);
  kit.ball(0.05, { at: [0, -0.36, 0], scale: [0.9, 1.5, 0.9], color: "#6b4220" }, 8);
  return kit.build();
})();
const SKULL = (() => {
  const kit = new Kit();
  kit.ball(0.37, { scale: [1.02, 1, 0.98], ...FUR }, 24);
  for (const s of [-1, 1]) {
    kit.ball(0.1, { at: [s * 0.35, 0.2, -0.06], turn: [0, 0, s * -0.75], scale: [0.6, 1.3, 0.5], ...FUR }, 10);
    // Lashes that everyone is jealous of.
    for (let i = 0; i < 3; i++) kit.box([0.016, 0.085, 0.016], { at: [s * (0.15 + i * 0.052), 0.165 - i * 0.012, 0.345 - i * 0.022], turn: [0.7, 0, s * (-0.1 - i * 0.35)], color: "#2a1a14" });
  }
  return kit.build();
})();
const TUFT = (() => {
  const kit = new Kit();
  for (const [x, z, r] of [[0, 0, 0.11], [-0.1, 0.02, 0.085], [0.1, 0.01, 0.085], [0, 0.09, 0.08]]) kit.ball(r, { at: [x, 0.35, z], color: "#7a4a24", top: "#a06a35" }, 8);
  return kit.build();
})();
const MUZZLE = (() => {
  const kit = new Kit();
  kit.ball(0.19, { scale: [1.15, 0.72, 0.5], color: "#f0d3a0", top: "#f8e4bd" }, 16);
  for (const s of [-1, 1]) kit.ball(0.018, { at: [s * 0.055, 0.075, 0.078], scale: [1.3, 0.7, 0.6], color: "#6b4220" }, 6);
  return kit.build();
})();

const SADDLE = new SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, 1.5).scale(0.445, 0.36, 0.37).translate(0, 0.66, -0.36);
const saddles = new Map<string, BufferGeometry>();
/** The blanket in the player's color, with woven stripes toward the edge. Made once per color. */
function saddleFor(hex: string): BufferGeometry {
  const known = saddles.get(hex);
  if (known) return known;
  const geo = SADDLE.clone();
  const { count } = geo.attributes.position;
  const row = 41;
  const paint = [new Color(hex), new Color("#2b1c22"), new Color("#fff1dc"), new Color(GOLD)];
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const down = Math.floor(i / row);
    const zigzag = (i % row) % 4 < 2;
    const pick = down === 10 ? 2 : down === 12 || down === 13 ? (zigzag ? 2 : 1) : down === 15 ? 3 : down === 16 ? 1 : 0;
    paint[pick].toArray(colors, i * 3);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  saddles.set(hex, geo);
  return geo;
}
/** Tassels and coins along the blanket, and the halter. */
const FRINGE = (() => {
  const kit = new Kit();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const at: [number, number, number] = [Math.sin(a) * 0.45, 0.68, -0.36 + Math.cos(a) * 0.372];
    kit.ball(0.02, { at, color: GOLD }, 6);
    kit.ball(0.026, { at: [at[0] * 1.02, at[1] - 0.055, at[2]], scale: [0.8, 1.8, 0.8], color: i % 2 ? "#d3212f" : "#fff1dc" }, 6);
  }
  return kit.build();
})();
const HALTER = (() => {
  const kit = new Kit();
  kit.ring(0.345, 0.022, { at: [0, 0.14, 0], turn: [Math.PI / 2, 0, 0], color: "#a8323a" }, 30);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.3;
    kit.ball(0.022, { at: [Math.sin(a) * 0.365, 0.145, Math.cos(a) * 0.365], color: GOLD }, 7);
  }
  for (const s of [-1, 1]) {
    kit.ball(0.045, { at: [s * 0.37, 0.08, 0.06], color: GOLD }, 9);
    kit.ball(0.04, { at: [s * 0.38, -0.03, 0.06], scale: [0.8, 2, 0.8], color: "#d3212f" }, 8);
  }
  return kit.build();
})();
const BELL = (() => {
  const kit = new Kit();
  kit.spin([[0.02, 0.09], [0.05, 0.07], [0.06, 0.02], [0.085, -0.03]], { color: "#d98a1c", top: "#ffd34f" }, 14);
  kit.ball(0.026, { at: [0, -0.04, 0], color: "#8a5a10" }, 7);
  return kit.build();
})();

const LEGS = [[-0.19, 0.1], [0.19, 0.1], [-0.19, -0.5], [0.19, -0.5]] as const;
const GRAIN = new IcosahedronGeometry(1, 0);
const cheering = (m: Motion): boolean => !m.moving && m.pose === "cheer";
const sandRate = (m: Motion): number => (m.moving ? 16 : cheering(m) ? 14 : 0);
const goldRate = (m: Motion): number => (cheering(m) ? 26 : m.moving ? 3 : 1.2);
const REAR = 1.1;

/** Level 5, and only for winners. A camel from Wadi Rum: chews, jingles, and stands up on its back legs for a win. */
export default function Jamal({ color, hat, face, motion }: CharacterProps) {
  const root = useRef<Group>(null);
  const trunk = useRef<Group>(null);
  const head = useRef<Group>(null);
  const muzzle = useRef<Mesh>(null);
  const legs = useRef<Group>(null);
  const tail = useRef<Group>(null);
  const bell = useRef<Mesh>(null);
  const wave = useRef<Mesh>(null);
  const waveMat = useRef<MeshBasicMaterial>(null);
  const aura = useRef<MeshBasicMaterial>(null);
  const born = useRef(0);
  const cheerFor = useRef(0);
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const m = motion.current;
    const t = clock.elapsedTime + m.offset;
    const pose = m.moving ? "idle" : m.pose;
    const step = Math.sin(t * WALK_RATE * 0.8);
    born.current += dt;
    cheerFor.current = pose === "cheer" ? cheerFor.current + dt : 0;
    // Up on the back legs, and down again with a thump.
    const beat = (cheerFor.current % REAR) / REAR;
    const up = pose === "cheer" && beat < 0.7 ? Math.sin((beat / 0.7) * Math.PI) : 0;
    const arrive = Math.min(1, born.current / 0.7);

    if (root.current) {
      root.current.scale.setScalar(0.2 + 0.8 * (1 - (1 - arrive) ** 3) + Math.sin(arrive * Math.PI) * 0.12);
      root.current.position.y = m.moving ? Math.abs(step) * 0.05 : pose === "slump" ? -0.02 : 0;
    }
    if (trunk.current) {
      trunk.current.rotation.x = ease(trunk.current.rotation.x, up * -0.62, dt, 18);
      trunk.current.rotation.z = ease(trunk.current.rotation.z, m.moving ? step * 0.09 : pose === "panic" ? Math.sin(t * 38) * 0.07 : 0, dt, 14);
    }
    if (head.current) {
      // The head goes back and forth with the walk, like theirs does.
      const nod = m.moving ? Math.cos(t * WALK_RATE * 0.8) * 0.06 : 0;
      head.current.position.z = ease(head.current.position.z, HEAD[2] + nod + (pose === "slump" ? 0.08 : 0), dt, 14);
      head.current.position.y = ease(head.current.position.y, HEAD[1] + Math.sin(t * 1.8) * 0.012 + (pose === "slump" ? -0.2 : pose === "panic" ? 0.08 : 0), dt, 9);
      head.current.rotation.x = ease(head.current.rotation.x, pose === "slump" ? 0.05 : -0.3 + up * 0.25, dt, 9);
      head.current.rotation.y = ease(head.current.rotation.y, pose === "thinking" ? Math.sin(t * 1.4) * 0.28 : pose === "idle" && !m.moving ? Math.sin(t * 0.7) * 0.13 : 0, dt, 6);
      head.current.rotation.z = ease(head.current.rotation.z, pose === "thinking" ? 0.14 : 0, dt, 6);
    }
    if (muzzle.current) {
      // Always chewing on something, faster when it has to think.
      const chew = pose === "slump" || pose === "panic" ? 0 : Math.sin(t * (pose === "thinking" ? 9 : 5));
      muzzle.current.position.x = chew * 0.016;
      muzzle.current.scale.y = 1 + chew * 0.05;
    }
    legs.current?.children.forEach((leg, i) => {
      const front = i < 2;
      // Left legs together, then right legs: that is how a camel walks.
      const swing = m.moving ? Math.sin(t * WALK_RATE * 0.8 + (i % 2) * Math.PI) * 0.55 : pose === "panic" ? Math.sin(t * 34 + i) * 0.5 : 0;
      leg.rotation.x = ease(leg.rotation.x, front ? swing - up * (0.7 + Math.sin(t * 16 + i * 3) * 0.4) : swing + up * 0.62, dt, 20);
    });
    if (tail.current) {
      tail.current.rotation.x = 0.35 + (pose === "cheer" ? 0.6 : 0);
      tail.current.rotation.z = Math.sin(t * (m.moving || pose === "cheer" ? 9 : 2.4)) * 0.4;
    }
    if (bell.current) bell.current.rotation.z = Math.sin(t * (m.moving || pose === "cheer" ? 13 : 2)) * (m.moving || pose === "cheer" ? 0.6 : 0.1);

    const landed = pose === "cheer" && beat >= 0.7 && cheerFor.current > 0.3 ? (beat - 0.7) / 0.3 : -1;
    if (wave.current && waveMat.current) {
      wave.current.visible = landed >= 0;
      wave.current.scale.setScalar(0.5 + Math.max(0, landed) * 1.2);
      waveMat.current.opacity = 1 - Math.max(0, landed);
    }
    if (aura.current) aura.current.opacity = ease(aura.current.opacity, pose === "cheer" ? 0.9 : pose === "slump" ? 0.15 : 0.5 + Math.sin(t * 2) * 0.06, dt, 6);
  });
  return (
    <group>
      <Glow flat color="#ffb52e" size={1.4} position={[0, 0.05, -0.1]} materialRef={aura} />
      <mesh ref={wave} position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.8, 1, 40]} />
        <meshBasicMaterial ref={waveMat} color="#ffd98a" transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={root}>
        {/* Turns around the back legs. */}
        <group ref={trunk} position={[0, 0.46, -0.5]}>
          <group position={[0, -0.46, 0.5]}>
            <mesh geometry={BODY}>
              <meshStandardMaterial vertexColors roughness={0.9} />
            </mesh>
            <mesh geometry={saddleFor(color)}>
              <meshStandardMaterial vertexColors roughness={0.85} emissive={color} emissiveIntensity={0.1} side={2} />
            </mesh>
            <mesh geometry={FRINGE}>
              <meshStandardMaterial vertexColors roughness={0.5} />
            </mesh>
            <group ref={legs}>
              {LEGS.map(([x, z]) => (
                <mesh key={`${x}${z}`} geometry={LEG} position={[x, 0.5, z]}>
                  <meshStandardMaterial vertexColors roughness={0.9} />
                </mesh>
              ))}
            </group>
            <group ref={tail} position={[0, 0.76, -0.71]}>
              <mesh geometry={TAIL}>
                <meshStandardMaterial vertexColors roughness={0.9} />
              </mesh>
            </group>
            <mesh ref={bell} geometry={BELL} position={[0, 0.76, 0.45]}>
              <meshStandardMaterial vertexColors emissive="#8a4a00" emissiveIntensity={0.4} roughness={0.25} metalness={0.3} />
            </mesh>
            <group ref={head} position={HEAD}>
              <mesh geometry={SKULL}>
                <meshStandardMaterial vertexColors roughness={0.9} />
              </mesh>
              {hat === "none" && (
                <mesh geometry={TUFT}>
                  <meshStandardMaterial vertexColors roughness={0.95} />
                </mesh>
              )}
              <mesh geometry={HALTER}>
                <meshStandardMaterial vertexColors roughness={0.4} />
              </mesh>
              <group position={[0, -0.13, 0.31]}>
                <mesh ref={muzzle} geometry={MUZZLE}>
                  <meshStandardMaterial vertexColors roughness={0.85} />
                </mesh>
              </group>
              <Face motion={motion} item={face} position={[0, 0.01, 0.392]} tilt={0} />
              <group position={[0, 0.3, 0]} scale={0.95}>
                <Hat id={hat} motion={motion} />
              </group>
            </group>
          </group>
        </group>
      </group>
      <Particles motion={motion} geometry={GRAIN} color="#e9c07a" rate={sandRate} count={18} size={0.06} life={0.8} lift={0.7} gravity={1.6} y={0.05} spread={0.4} />
      <Particles motion={motion} geometry={GRAIN} color="#ffd34f" rate={goldRate} count={30} size={0.045} life={1.3} lift={1.5} gravity={2} y={0.5} spread={0.6} glow />
    </group>
  );
}
