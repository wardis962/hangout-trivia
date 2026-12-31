"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Matrix4, Quaternion, SphereGeometry, Vector3, type Group, type InstancedMesh, type Mesh } from "three";
import { AQUARIUM } from "./furniture";
import { Kit, type Vec3 } from "./kit";

/** Swims toward +x. White, so every fish can have its own color. */
const FISH = (() => {
  const k = new Kit();
  k.ball(0.06, { scale: [1.35, 0.95, 0.5], color: "#ffffff" }, 10);
  k.poly([[-0.06, 0], [-0.14, 0.06], [-0.12, 0], [-0.14, -0.06]], { color: "#ffffff" });
  k.poly([[-0.03, 0.045], [0.03, 0.05], [-0.04, 0.085]], { color: "#ffffff" });
  for (const s of [-1, 1]) k.ball(0.011, { at: [0.05, 0.014, s * 0.023], color: "#15151c" }, 5);
  return k.build();
})();
const BUBBLE = new SphereGeometry(1, 6, 5);

/** Each goes around on its own path. `speed` below zero swims the other way. */
const SCHOOL = [
  { color: "#ff8a2b", y: 0.56, z: 0.12, speed: 0.5, size: 1.15, at: 0 },
  { color: "#ffd23f", y: 0.36, z: 0.2, speed: -0.38, size: 0.95, at: 2 },
  { color: "#f7f2ff", y: 0.64, z: -0.02, speed: 0.62, size: 0.75, at: 4 },
  { color: "#ff6a9a", y: 0.26, z: 0.06, speed: 0.44, size: 0.8, at: 1 },
  { color: "#b48cff", y: 0.47, z: 0.24, speed: -0.55, size: 0.85, at: 5 },
];
const REACH = 0.72;
const BUBBLES = 7;

const matrix = new Matrix4();
const place = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
const still = new Quaternion();
const UP = new Vector3(0, 1, 0);
const tint = new Color();

/** The aquarium's fish and bubbles, in two draw calls. Mutates refs only. */
export function Fish({ x, z }: { x: number; z: number }) {
  const fish = useRef<InstancedMesh>(null);
  const bubbles = useRef<InstancedMesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const f = fish.current;
    if (f) {
      SCHOOL.forEach((s, i) => {
        const a = t * s.speed + s.at;
        // Along the glass, with a real turn at each end.
        const heading = Math.atan2(-Math.cos(a) * 0.3 * Math.sign(s.speed), -Math.sin(a) * Math.sign(s.speed));
        turn.setFromAxisAngle(UP, heading + Math.sin(t * 9 + i) * 0.16);
        place.set(Math.cos(a) * REACH, AQUARIUM.floor + s.y + Math.sin(t * 0.9 + i * 2) * 0.035, 0.2 + (s.z - 0.12) * 0.5 + Math.sin(a) * 0.08);
        f.setMatrixAt(i, matrix.compose(place, turn, size.setScalar(s.size)));
        f.setColorAt(i, tint.set(s.color));
      });
      f.instanceMatrix.needsUpdate = true;
      if (f.instanceColor) f.instanceColor.needsUpdate = true;
    }
    const b = bubbles.current;
    if (b) {
      for (let i = 0; i < BUBBLES; i++) {
        const life = (t * 0.28 + i / BUBBLES) % 1;
        place.set(0.12 + Math.sin(t * 3 + i * 2) * 0.02, AQUARIUM.floor + 0.08 + life * (AQUARIUM.height - 0.14), 0.04);
        b.setMatrixAt(i, matrix.compose(place, still, size.setScalar(0.01 + (i % 3) * 0.005)));
      }
      b.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group position={[x, 0, z]}>
      <instancedMesh ref={fish} args={[FISH, undefined, SCHOOL.length]} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={2} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bubbles} args={[BUBBLE, undefined, BUBBLES]} frustumCulled={false}>
        <meshBasicMaterial color="#e8fbff" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

const GINGER = "#d98436";
const STRIPE = "#a8571e";
const CAT = (() => {
  const k = new Kit();
  k.ball(0.26, { at: [0, 0.13, 0], scale: [1.25, 0.62, 0.85], color: GINGER, top: "#f0a958" }, 18);
  for (let i = 0; i < 4; i++) k.ring(0.185 - Math.abs(i - 1.2) * 0.012, 0.022, { at: [0.2 - i * 0.12, 0.1, 0], turn: [0, Math.PI / 2, 0], scale: [1.1, 0.95, 1], color: STRIPE }, 16);
  // Head tucked in on its paws.
  k.ball(0.135, { at: [-0.25, 0.13, 0.13], scale: [1.05, 0.88, 0.95], color: GINGER, top: "#f0a958" }, 14);
  k.ball(0.06, { at: [-0.27, 0.09, 0.235], scale: [1.2, 0.75, 0.7], color: "#fbeedb" }, 8);
  k.ball(0.014, { at: [-0.27, 0.115, 0.275], color: "#d9667a" }, 6);
  for (const s of [-1, 1]) {
    k.tube(0, 0.05, 0.09, { at: [-0.25 + s * 0.085, 0.255, 0.12], turn: [0.1, 0, -s * 0.25], color: GINGER }, 4);
    k.box([0.045, 0.008, 0.01], { at: [-0.26 + s * 0.055, 0.15, 0.255], turn: [0, 0, -s * 0.2], color: "#5b2f18" });
    k.ball(0.045, { at: [-0.12 + s * 0.05, 0.04, 0.22], scale: [1.5, 0.7, 0.9], color: "#fbeedb" }, 8);
  }
  return k.build();
})();
const TAIL = (() => {
  const k = new Kit();
  for (let i = 0; i < 7; i++) {
    const a = i * 0.27;
    k.ball(0.05 - i * 0.003, { at: [Math.sin(a) * 0.24, 0, Math.cos(a) * 0.2 - 0.2], color: i > 4 ? "#fbeedb" : i % 2 ? STRIPE : GINGER }, 8);
  }
  return k.build();
})();

/** Asleep on the window seat. Breathes, and now and then the tail twitches. */
export function Cat({ at }: { at: Vec3 }) {
  const body = useRef<Mesh>(null);
  const tail = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (body.current) body.current.scale.y = 1 + Math.sin(t * 1.7) * 0.035;
    if (tail.current) tail.current.rotation.y = Math.max(0, Math.sin(t * 0.7)) ** 6 * Math.sin(t * 7) * 0.4;
  });
  return (
    <group position={at}>
      <mesh ref={body} geometry={CAT}>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      <group ref={tail} position={[0.27, 0.06, 0.1]}>
        <mesh geometry={TAIL}>
          <meshStandardMaterial vertexColors roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}
