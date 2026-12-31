"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Mesh, MeshBasicMaterial } from "three";
import { ADD_LIGHT, Glow } from "../characters/effects";
import { DallahModel } from "../RewardItems";
import Label from "../Label";
import { Kit } from "./kit";

/** On top of the table, on the brass tray that `trayBase` draws. */
const TRAY_Y = 0.89;
const RING = 0.57;
const CUP = (() => {
  const kit = new Kit();
  kit.spin([[0.02, 0], [0.045, 0], [0.06, 0.03], [0.085, 0.12], [0.075, 0.12], [0.05, 0.035], [0.02, 0.025]], { color: "#f3e3c6", top: "#ffffff" }, 16);
  kit.ring(0.076, 0.007, { at: [0, 0.088, 0], turn: [Math.PI / 2, 0, 0], color: "#c8323f" }, 18);
  kit.ring(0.081, 0.008, { at: [0, 0.12, 0], turn: [Math.PI / 2, 0, 0], color: "#ffc62e" }, 18);
  return kit.build();
})();
const POUR = 0.95;

interface ReadyTrayProps {
  /** Cups that are full. */
  ready: number;
  /** One cup for everyone in the room. */
  total: number;
  near: boolean;
  label: string;
  onUse: () => void;
}

/** Coffee for everyone: a cup per player, and the dallah fills one each time somebody is ready. */
export function ReadyTray({ ready, total, near, label, onUse }: ReadyTrayProps) {
  const swing = useRef<Group>(null);
  const pot = useRef<Group>(null);
  const cups = useRef<Group>(null);
  const stream = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  const glow = useRef<MeshBasicMaterial>(null);
  const pouring = useRef({ cup: 0, left: 0 });
  const before = useRef(ready);
  const all = ready >= total;

  useEffect(() => {
    if (ready > before.current) pouring.current = { cup: ready - 1, left: POUR };
    before.current = ready;
  }, [ready]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    const pour = pouring.current;
    pour.left = Math.max(0, pour.left - dt);
    const busy = pour.left > 0;
    const smooth = 1 - Math.exp(-11 * dt);
    if (swing.current && pot.current) {
      // The beak is on the left of the model, so this turns it toward the cup. Always the short way around.
      const goal = busy ? (pour.cup / total) * Math.PI * 2 + Math.PI / 2 : swing.current.rotation.y;
      const way = Math.atan2(Math.sin(goal - swing.current.rotation.y), Math.cos(goal - swing.current.rotation.y));
      swing.current.rotation.y += way * smooth;
      pot.current.rotation.z += ((busy ? 0.62 : all ? Math.sin(t * 3) * 0.05 : 0) - pot.current.rotation.z) * smooth;
      pot.current.position.y += ((busy ? 0.2 : all ? Math.abs(Math.sin(t * 3)) * 0.04 : 0) - pot.current.position.y) * smooth;
      pot.current.position.x += ((busy ? -0.14 : 0) - pot.current.position.x) * smooth;
    }
    if (stream.current) {
      const a = (pour.cup / total) * Math.PI * 2;
      stream.current.visible = busy && pour.left < POUR * 0.7 && pour.left > 0.12;
      stream.current.position.set(Math.sin(a) * RING, 0.2, Math.cos(a) * RING);
    }
    cups.current?.children.forEach((cup, i) => {
      const coffee = cup.children[1];
      // The cup that is being filled waits for the stream.
      const full = i < ready && !(busy && i === pour.cup && pour.left > POUR * 0.55);
      const level = coffee.scale.x + ((full ? 1 : 0.001) - coffee.scale.x) * (1 - Math.exp(-7 * dt));
      coffee.scale.set(level, 1, level);
      coffee.position.y = 0.045 + level * 0.06;
      cup.position.y = all ? Math.max(0, Math.sin(t * 4 - i * 0.7)) * 0.045 : 0;
    });
    if (ring.current) {
      const pulse = 1 + Math.sin(t * 5) * 0.025;
      ring.current.scale.set(pulse, pulse, 1);
    }
    if (glow.current) glow.current.opacity += ((all ? 0.34 + Math.sin(t * 3) * 0.08 : near ? 0.24 : 0.1) - glow.current.opacity) * smooth;
  });

  return (
    <group
      position={[0, TRAY_Y, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onUse();
      }}
    >
      <group ref={swing} rotation={[0, 0.5, 0]}>
        <group ref={pot} scale={0.78}>
          <DallahModel />
        </group>
      </group>
      <group ref={cups}>
        {Array.from({ length: total }, (_, i) => {
          const a = (i / total) * Math.PI * 2;
          return (
            <group key={i} position={[Math.sin(a) * RING, 0, Math.cos(a) * RING]} scale={total > 8 ? 1.2 : 1.5}>
              <mesh geometry={CUP}>
                <meshStandardMaterial vertexColors roughness={0.3} side={2} />
              </mesh>
              <mesh scale={[0.001, 1, 0.001]}>
                <cylinderGeometry args={[0.074, 0.06, 0.012, 18]} />
                <meshStandardMaterial color="#5a2f16" emissive="#3a1a08" roughness={0.2} />
              </mesh>
            </group>
          );
        })}
      </group>
      <mesh ref={stream} visible={false}>
        <cylinderGeometry args={[0.013, 0.009, 0.26, 8]} />
        <meshStandardMaterial color="#6b3a1c" emissive="#3a1a08" roughness={0.2} />
      </mesh>
      <mesh ref={ring} position={[0, 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={near}>
        <ringGeometry args={[0.8, 0.86, 48]} />
        <meshBasicMaterial color={all ? "#7dffb0" : "#ffe08a"} transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
      </mesh>
      <Glow flat color={all ? "#54e08f" : "#ffb347"} size={1.25} position={[0, 0.01, 0]} materialRef={glow} />
      <Label position={[0, 1.05, 0]}>
        {label && <span className="whitespace-nowrap rounded-full bg-night/80 px-2.5 py-0.5 text-sm font-extrabold text-ember">{label}</span>}
      </Label>
    </group>
  );
}
