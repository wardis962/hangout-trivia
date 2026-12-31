"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ExtrudeGeometry, Shape, type Group } from "three";
import type { MotionRef } from "./characters/motion";
import { NashamaShades, PetraCrown } from "./JordanItems";
import { GoldenDallah, MansafTray } from "./RewardItems";

const GOLD = "#ffc62e";

function Gold({ glow = 0.25 }: { glow?: number }) {
  return <meshStandardMaterial color={GOLD} emissive="#b36b00" emissiveIntensity={glow} roughness={0.25} metalness={0.3} />;
}

function Crown() {
  const ref = useRef<Group>(null);
  // Floats, turns and glitters.
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!ref.current) return;
    ref.current.position.y = 0.07 + Math.sin(t * 2.2) * 0.035;
    ref.current.rotation.y = t * 0.7;
  });
  return (
    <group ref={ref}>
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.33, 0.28, 0.18, 20, 1, true]} />
        <meshStandardMaterial color={GOLD} emissive="#b36b00" emissiveIntensity={0.5} roughness={0.25} metalness={0.3} side={2} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.285, 0.035, 8, 20]} />
        <Gold glow={0.5} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        const gem = ["#ff4d6d", "#4dd2ff", "#7dff8a"][i % 3];
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0, 0.25, 0.31]}>
              <coneGeometry args={[0.085, 0.2, 4]} />
              <Gold glow={0.5} />
            </mesh>
            <mesh position={[0, 0.37, 0.31]}>
              <sphereGeometry args={[0.035, 8, 8]} />
              <meshBasicMaterial color="#fff3c4" />
            </mesh>
            <mesh position={[0, 0.09, 0.32]} scale={[1, 1.2, 0.6]}>
              <octahedronGeometry args={[0.055]} />
              <meshStandardMaterial color={gem} emissive={gem} emissiveIntensity={0.8} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Hats sit on y = 0 and fit a head about 0.32 wide there. Each character scales its own socket. */
export function Hat({ id, motion }: { id: string; motion: MotionRef }) {
  switch (id) {
    case "cap":
      return (
        <group rotation={[-0.08, 0, 0]}>
          <mesh scale={[1, 0.8, 1]}>
            <sphereGeometry args={[0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#e2475a" />
          </mesh>
          <mesh position={[0, 0.03, 0.3]} scale={[1, 0.12, 1]}>
            <sphereGeometry args={[0.27, 16, 8]} />
            <meshStandardMaterial color="#8f2233" />
          </mesh>
          <mesh position={[0, 0.29, 0]}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color="#fff1dc" />
          </mesh>
        </group>
      );
    case "cone":
      return (
        <group rotation={[0, 0, -0.12]}>
          <mesh position={[0, 0.29, 0]}>
            <coneGeometry args={[0.26, 0.58, 18]} />
            <meshStandardMaterial color="#e0489b" />
          </mesh>
          {[
            { y: 0.13, r: 0.215 },
            { y: 0.31, r: 0.135 },
          ].map((s) => (
            <mesh key={s.y} position={[0, s.y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[s.r, 0.025, 6, 20]} />
              <meshStandardMaterial color="#ffe08a" />
            </mesh>
          ))}
          <mesh position={[0, 0.6, 0]}>
            <icosahedronGeometry args={[0.09, 1]} />
            <meshStandardMaterial color="#6fe3ff" flatShading />
          </mesh>
        </group>
      );
    case "tophat":
      return (
        <group rotation={[0, 0, 0.1]}>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.48, 0.48, 0.05, 24]} />
            <meshStandardMaterial color="#4a3d63" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <cylinderGeometry args={[0.34, 0.29, 0.48, 24]} />
            <meshStandardMaterial color="#4a3d63" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.11, 0]}>
            <cylinderGeometry args={[0.312, 0.302, 0.12, 24]} />
            <meshStandardMaterial color="#e2475a" />
          </mesh>
          <mesh position={[0, 0.11, 0.31]}>
            <boxGeometry args={[0.13, 0.13, 0.03]} />
            <Gold />
          </mesh>
        </group>
      );
    case "crown":
      return <Crown />;
    case "petra":
      return <PetraCrown motion={motion} />;
    case "dallah":
      return <GoldenDallah motion={motion} />;
    case "mansaf":
      return <MansafTray motion={motion} />;
    default:
      return null;
  }
}

const STAR = (() => {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.165 : 0.085;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1 });
})();

/** Worn in face space: eyes at x = -0.17 and 0.17, mouth just below. */
export function FaceItem({ id, motion }: { id: string; motion: MotionRef }) {
  switch (id) {
    case "glasses":
      return (
        <group position={[0, 0, 0.07]}>
          {[-0.17, 0.17].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <torusGeometry args={[0.13, 0.02, 8, 24]} />
              <meshStandardMaterial color="#fff1dc" />
            </mesh>
          ))}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.017, 0.017, 0.09, 6]} />
            <meshStandardMaterial color="#fff1dc" />
          </mesh>
        </group>
      );
    case "moustache":
      return (
        <group position={[0, -0.09, 0.05]}>
          {[-1, 1].map((s) => (
            <group key={s} scale={[s, 1, 1]}>
              <mesh position={[0.075, 0, 0]} rotation={[0, 0, -0.3]} scale={[1.7, 0.85, 0.7]}>
                <sphereGeometry args={[0.055, 10, 8]} />
                <meshStandardMaterial color="#4a2b18" />
              </mesh>
              <mesh position={[0.165, 0.005, 0]} rotation={[0, 0, -0.95]}>
                <coneGeometry args={[0.038, 0.12, 8]} />
                <meshStandardMaterial color="#4a2b18" />
              </mesh>
            </group>
          ))}
        </group>
      );
    case "starshades":
      return (
        <group position={[0, 0, 0.055]}>
          {[-0.17, 0.17].map((x) => (
            <mesh key={x} geometry={STAR} position={[x, 0, 0]}>
              <meshStandardMaterial color="#ff4fa3" emissive="#ff2f8e" emissiveIntensity={0.45} roughness={0.15} />
            </mesh>
          ))}
          <mesh position={[0, 0.02, 0.015]}>
            <boxGeometry args={[0.1, 0.03, 0.03]} />
            <Gold />
          </mesh>
        </group>
      );
    case "monocle":
      return (
        <group position={[0.17, 0, 0.07]}>
          <mesh>
            <torusGeometry args={[0.135, 0.024, 8, 24]} />
            <Gold glow={0.6} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.13, 20]} />
            <meshBasicMaterial color="#bfeaff" transparent opacity={0.25} depthWrite={false} />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[0.13 + i * 0.012, -0.08 - i * 0.055, -0.01]}>
              <sphereGeometry args={[0.018, 6, 6]} />
              <Gold glow={0.6} />
            </mesh>
          ))}
        </group>
      );
    case "nashama":
      return <NashamaShades motion={motion} />;
    default:
      return null;
  }
}
