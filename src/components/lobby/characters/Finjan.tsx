"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { LatheGeometry, SphereGeometry, Vector2, type Group } from "three";
import { Hat } from "../Accessories";
import { Kit } from "../room/kit";
import { Particles } from "./effects";
import { moveBody } from "./motion";
import { Face, Feet, type CharacterProps } from "./parts";

const WALL: [number, number][] = [[0.27, 0.12], [0.31, 0.22], [0.36, 0.42], [0.42, 0.66], [0.47, 0.88], [0.5, 1.06]];
const CUP = new LatheGeometry([[0, 0.12], ...WALL, [0.46, 1.06], [0.42, 0.9]].map(([r, y]) => new Vector2(r, y)), 32);

/** How wide the cup is at a height. */
function wall(y: number): number {
  const i = Math.max(1, WALL.findIndex(([, h]) => h >= y));
  const [r0, y0] = WALL[i - 1];
  const [r1, y1] = WALL[i];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
}

const PATTERN = (() => {
  const kit = new Kit();
  const ring = (y: number, thick: number, color: string): void =>
    kit.ring(wall(y), thick, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], color }, 36);
  kit.ring(0.48, 0.032, { at: [0, 1.06, 0], turn: [Math.PI / 2, 0, 0], color: "#fff6e4" }, 36);
  ring(0.99, 0.012, "#ffc62e");
  ring(0.3, 0.014, "#ffc62e");
  // A row of small diamonds near the foot, like on every coffee set.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    kit.box([0.055, 0.055, 0.014], { at: [Math.sin(a) * wall(0.23), 0.23, Math.cos(a) * wall(0.23)], turn: [0, a, Math.PI / 4], color: "#fff6e4" });
  }
  kit.tube(0.455, 0.455, 0.02, { at: [0, 0.97, 0], color: "#c08a50" }, 28);
  kit.tube(0.415, 0.415, 0.02, { at: [0, 0.976, 0], color: "#4a2614" }, 28);
  return kit.build();
})();
const PUFF = new SphereGeometry(1, 8, 6);
const steamRate = (): number => 2;

/** Level 1. A small cup of coffee, without a handle, as it should be. */
export default function Finjan({ color, hat, face, motion }: CharacterProps) {
  const body = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    if (body.current) moveBody(body.current, motion.current, clock.elapsedTime + motion.current.offset, dt);
  });
  return (
    <group>
      <group ref={body}>
        <Feet motion={motion} color="#5a3420" />
        <mesh geometry={CUP}>
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} roughness={0.25} side={2} />
        </mesh>
        <mesh geometry={PATTERN}>
          <meshStandardMaterial vertexColors roughness={0.35} />
        </mesh>
        <Face motion={motion} item={face} position={[0, 0.68, 0.42]} tilt={0.05} />
        <group position={[0, 1.07, 0]} scale={1.15}>
          <Hat id={hat} motion={motion} />
        </group>
      </group>
      {hat === "none" && <Particles motion={motion} geometry={PUFF} color="#fff3e0" rate={steamRate} count={5} size={0.045} life={1.3} lift={0.4} y={1.15} spread={0.12} glow />}
    </group>
  );
}
