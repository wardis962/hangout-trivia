"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { IcosahedronGeometry, Material, Mesh, type Group } from "three";
import { msg, useT } from "@/lib/i18n";
import { SLAP_REACH } from "@/shared/slap";
import type { PlayerPublic } from "@/shared/types";
import { absenceOf } from "@/components/ui/attention";
import CharacterModel from "./characters";
import { GLOVE } from "./characters/glove";
import type { Motion, Pose } from "./characters/motion";
import { Particles } from "./characters/effects";
import Label from "./Label";
import { DROP_BREAK_AT, FALL_HANG } from "./stage";
import type { SlapAct } from "./useSlaps";
import type { LobbyController } from "./useLobbyController";

/** Stable small hash, used to put players out of step with each other. */
function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** How a character takes part in a running game. */
export interface Performance {
  /** Where to stand, overriding the player's own position. */
  spot?: { x: number; y: number };
  pose: Pose;
  bubble: string | null;
  tone: "neutral" | "good" | "bad";
  /** Shown next to the name. */
  badge?: string;
  /** Run For It!: dropping through the floor, dropping back in, or haunting it. */
  fate?: Fate;
}

export type Fate = "standing" | "falling" | "landing" | "ghost";

/** Seconds before a returning player starts to drop, and how long the drop takes. */
const LAND_WAIT = 0.55;
const LAND_FALL = 0.45;

const PUFF = new IcosahedronGeometry(1, 0);
const puffRate = (m: Motion): number => (m.pose === "panic" ? 26 : 0);

/** Makes everything inside see-through. The parent remounts it to go back. */
function Haunted({ on, children }: { on: boolean; children: React.ReactNode }) {
  const ref = useRef<Group>(null);
  useEffect(() => {
    if (!on) return;
    ref.current?.traverse((o) => {
      if (!(o instanceof Mesh) || !(o.material instanceof Material)) return;
      o.material.transparent = true;
      o.material.opacity *= 0.38;
      o.material.depthWrite = false;
      o.material.needsUpdate = true;
    });
  }, [on]);
  return <group ref={ref}>{children}</group>;
}

const BUBBLE_TONES = {
  neutral: "bg-cream text-night shadow-[0_3px_0_rgb(0_0_0/0.3)]",
  good: "bg-leaf text-night shadow-[0_3px_0_var(--color-leaf-deep)]",
  bad: "bg-rug text-cream shadow-[0_3px_0_var(--color-rug-deep)]",
};

const SLAP_BUBBLES: Record<SlapAct["role"], { text: string; tone: Performance["tone"] } | null> = {
  slap: null,
  miss: { text: msg("Too far!"), tone: "neutral" },
  slapped: { text: msg("OUCH!"), tone: "bad" },
};

/** The glove comes round from one side to the other in this many seconds. */
const SWING = 0.26;

interface AvatarProps {
  player: PlayerPublic;
  isMe: boolean;
  controller: LobbyController;
  performance?: Performance;
  slap?: SlapAct;
  /** Sitting at the low table, `h` above the floor, looking at `turn`. */
  seat?: { x: number; y: number; h: number; turn: number };
  onSlap?: (playerId: string) => void;
}

export default function Avatar({ player, isMe, controller, performance, slap, seat, onSlap }: AvatarProps) {
  const groupRef = useRef<Group>(null);
  const bodyRef = useRef<Group>(null);
  const placedRef = useRef(false);
  // One-off animations: a hop when readying up, a spin when changing outfit.
  const look = Object.values(player.equipped).join("/");
  // A hat on top of the shemagh would hide behind the name.
  const tall = ["nashmi", "glim", "jamal"].includes(player.equipped.character) && player.equipped.hat !== "none";
  const seenRef = useRef({ look, ready: player.ready });
  const hopRef = useRef(0);
  const spinRef = useRef(0);
  const motionRef = useRef<Motion>({ moving: false, pose: "idle", offset: (hash(player.playerId) % 1000) / 37 });

  const gloveRef = useRef<Group>(null);
  /** The hand next to the name of anybody I can reach. */
  const handRef = useRef<HTMLSpanElement>(null);
  const slapRef = useRef({ id: 0, at: 0 });
  const t = useT();
  const absence = absenceOf(player);
  const slapped = slap ? SLAP_BUBBLES[slap.role] : null;
  // What people do in a game may be their own words, so only the slaps are translated here.
  const bubble = performance ? performance.bubble && { text: performance.bubble, tone: performance.tone } : slapped && { ...slapped, text: t(slapped.text) };

  const shadowRef = useRef<Mesh>(null);
  const tagRef = useRef<Group>(null);
  const fate = performance?.fate ?? "standing";
  const fateRef = useRef<{ kind: Fate; at: number }>({ kind: "standing", at: 0 });

  // Positions live in refs and are applied here every frame, so React never re-renders for movement.
  useFrame(({ clock }, dt) => {
    const group = groupRef.current;
    const body = bodyRef.current;
    if (!group || !body) return;
    const target =
      performance?.spot ?? seat ?? (isMe ? controller.myPosRef.current : controller.targetsRef.current.get(player.playerId));
    if (!target) return;
    if (fateRef.current.kind !== fate) {
      fateRef.current = { kind: fate, at: clock.elapsedTime };
      if (fate === "landing") placedRef.current = false; // reappears somewhere else, no gliding there
    }
    const age = clock.elapsedTime - fateRef.current.at;
    const prevX = group.position.x;
    const prevZ = group.position.z;
    if (!placedRef.current) {
      group.position.set(target.x, 0, target.y);
      placedRef.current = true;
      if (fate === "landing") body.position.y = 9;
      return;
    }
    // Others are smoothed toward the latest ~12 Hz server position; my own avatar is exact.
    // Walking to the stage is smoothed for everyone, so it reads as a walk.
    const k = performance?.spot || seat ? 1 - Math.exp(-5 * dt) : isMe ? 1 : 1 - Math.exp(-12 * dt);
    group.position.x += (target.x - prevX) * k;
    group.position.z += (target.y - prevZ) * k;

    const dx = group.position.x - prevX;
    const dz = group.position.z - prevZ;
    const moving = Math.hypot(dx, dz) > 0.005;
    if (moving) {
      // Turn toward the walking direction along the shortest arc.
      const want = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(want - body.rotation.y), Math.cos(want - body.rotation.y));
      body.rotation.y += diff * Math.min(1, dt * 12);
    }
    body.position.y = 0;
    body.position.z = 0;
    // Up onto the cushion once they are close to it.
    if (seat) body.position.y = seat.h * Math.max(0, 1 - Math.hypot(seat.x - group.position.x, seat.y - group.position.z) * 1.5);

    const seen = seenRef.current;
    if (seen.look !== look) spinRef.current = 1;
    if (!seen.ready && player.ready) hopRef.current = 1;
    seenRef.current = { look, ready: player.ready };
    if (hopRef.current > 0) {
      hopRef.current = Math.max(0, hopRef.current - dt * 2);
      body.position.y += Math.sin(hopRef.current * Math.PI) * 0.7;
    }
    if (spinRef.current > 0) {
      spinRef.current = Math.max(0, spinRef.current - dt * 1.8);
      body.rotation.y = spinRef.current * Math.PI * 4; // two turns, ending facing the camera
    }
    if (performance && !moving) body.rotation.y *= 1 - Math.min(1, dt * 8); // face the camera
    if (seat && !moving) body.rotation.y += Math.atan2(Math.sin(seat.turn - body.rotation.y), Math.cos(seat.turn - body.rotation.y)) * Math.min(1, dt * 8);

    let pose = performance?.pose ?? "idle";
    let size = 1;
    let squash = 1;
    body.rotation.x = 0;
    body.rotation.z = 0;
    if (fate === "falling") {
      const hang = age - DROP_BREAK_AT;
      const t = hang - FALL_HANG;
      pose = t < 0.25 ? "panic" : "idle";
      if (hang < 0) body.position.x = Math.sin(age * 60) * 0.04;
      else if (t < 0) {
        // Hangs in the air with the legs still going, like in a cartoon.
        body.position.x = 0;
        body.position.y = Math.sin((hang / FALL_HANG) * Math.PI) * 0.45;
      } else {
        body.position.y = -13 * t * t;
        body.rotation.x = t * 7;
        body.rotation.z = Math.sin(t * 9) * 0.6;
        squash = 1 + Math.min(0.5, t * 0.9);
        size = Math.max(0.001, 1 - (t / 1.15) ** 2);
      }
    } else if (fate === "landing") {
      body.position.x = 0;
      // Waits up high until the floor is back together.
      const t = Math.max(0, age - LAND_WAIT) / LAND_FALL;
      if (t < 1) {
        body.position.y = 9 * (1 - t * t);
        squash = 1.25;
      } else {
        // Two shrinking bounces, squashed at every touch.
        const b = (age - LAND_WAIT - LAND_FALL) / 0.32;
        const height = b < 1 ? 0.8 : b < 2 ? 0.25 : 0;
        const arc = Math.sin((b % 1) * Math.PI);
        body.position.y = height * arc;
        squash = b < 2 ? 0.72 + arc * 0.4 : 1;
      }
    } else if (fate === "ghost") {
      body.position.x = 0;
      const up = 1 - Math.exp(-age * 2.5);
      body.position.y = -5 * (1 - up) + 0.45 + Math.sin(clock.elapsedTime * 2.4 + motionRef.current.offset) * 0.14;
      size = 0.8;
    } else body.position.x = 0;

    if (slap) {
      if (slapRef.current.id !== slap.id) slapRef.current = { id: slap.id, at: clock.elapsedTime };
      const p = clock.elapsedTime - slapRef.current.at;
      if (slap.role === "slapped") {
        const t = Math.min(1, p / 0.75);
        body.rotation.y = slap.angle + (1 - (1 - t) ** 2) * Math.PI * 4;
        body.position.y += Math.sin(t * Math.PI) * 0.75;
        squash = 1 + Math.sin(t * Math.PI) * 0.15;
        // Still dizzy after landing.
        if (t === 1) body.rotation.z = Math.sin(p * 11) * 0.22 * Math.max(0, 1.5 - p);
        pose = "panic";
      } else {
        if (p < 0.6) body.rotation.y = slap.angle;
        // Leans into it.
        const lunge = Math.sin(Math.min(1, p / 0.4) * Math.PI) * 0.35;
        body.position.x += Math.sin(body.rotation.y) * lunge;
        body.position.z += Math.cos(body.rotation.y) * lunge;
      }
      if (gloveRef.current) {
        gloveRef.current.visible = p < SWING + 0.12;
        gloveRef.current.rotation.y = 1.5 - Math.min(1, p / SWING) ** 1.5 * 2.7;
      }
    }
    if (handRef.current) {
      const me = controller.myPosRef.current;
      const near = Math.hypot(me.x - group.position.x, me.y - group.position.z) <= SLAP_REACH;
      handRef.current.style.display = near ? "inline" : "none";
    }
    body.scale.set(size / Math.sqrt(squash), size * squash, size / Math.sqrt(squash));
    if (shadowRef.current) {
      shadowRef.current.visible =
        fate !== "ghost" &&
        !(fate === "falling" && age > DROP_BREAK_AT) &&
        !(fate === "landing" && age < LAND_WAIT + LAND_FALL / 2);
    }
    // The name goes down with its owner.
    if (tagRef.current) tagRef.current.position.y = fate === "falling" || fate === "landing" ? body.position.y : 0;

    motionRef.current.moving = moving && fate !== "falling";
    motionRef.current.pose = pose;
  });

  return (
    <group ref={groupRef}>
      <mesh ref={shadowRef} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 16]} />
        <meshBasicMaterial color="#000" transparent opacity={0.25} />
      </mesh>
      <group ref={bodyRef}>
        <Haunted key={fate === "ghost" ? "ghost" : "alive"} on={fate === "ghost"}>
          <CharacterModel equipped={player.equipped} motion={motionRef} />
        </Haunted>
        {slap && slap.role !== "slapped" && (
          <group ref={gloveRef} position={[0, 1, 0]} visible={false}>
            <mesh geometry={GLOVE} position={[0, 0, 0.95]} scale={3.4}>
              <meshStandardMaterial vertexColors roughness={0.6} />
            </mesh>
          </group>
        )}
      </group>
      {onSlap && !isMe && (
        // Bigger than the character, for thumbs. Drawn by nobody, but it can be tapped.
        <mesh
          position={[0, 1.2, 0]}
          visible={false}
          onPointerDown={(e) => {
            e.stopPropagation();
            onSlap(player.playerId);
          }}
          // Or the same tap would also press the table behind.
          onClick={(e) => e.stopPropagation()}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <cylinderGeometry args={[0.8, 0.8, 2.8, 8]} />
        </mesh>
      )}
      {performance?.fate && (
        <Particles motion={motionRef} geometry={PUFF} color="#fff1dc" rate={puffRate} count={14} size={0.2} life={0.7} lift={0.7} y={0.1} spread={0.5} />
      )}
      <Label position={[0, 3.5, 0]}>
        {bubble && (
          /* Keyed by its text, so every new answer pops in. */
          <span
            key={`${slap?.id}-${bubble.text}`}
            dir="auto"
            className={`anim-pop block max-w-28 truncate whitespace-nowrap rounded-2xl px-2.5 py-1 text-base font-extrabold ${BUBBLE_TONES[bubble.tone]}`}
          >
            {bubble.text}
          </span>
        )}
      </Label>
      <group ref={tagRef}>
        <Label position={[0, tall ? 3.2 : 2.6, 0]}>
          <span
            dir="auto"
            className={`flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-extrabold ${
              isMe ? "bg-ember text-night" : "bg-night/75 text-cream"
            } ${player.connected || player.attention === "cheating" ? "" : "opacity-60"}`}
          >
            {!performance && player.ready && <span className={`me-1 ${isMe ? "" : "text-leaf"}`}>✓</span>}
            {/* In a game everyone stands close together, so long names have to give way. */}
            <span className={performance ? "max-w-16 truncate" : ""}>{player.nickname}</span>
            {onSlap && !isMe && player.connected && <span ref={handRef} className="ms-1" style={{ display: "none" }} aria-hidden>🖐️</span>}
            {/* In a game there is only room for the icon. The bar at the top has the words. */}
            {absence && <span className="ms-1">{absence.icon}{!performance && ` ${t(absence.text)}`}</span>}
            {performance?.badge && <span className="ms-1">{performance.badge}</span>}
          </span>
        </Label>
      </group>
    </group>
  );
}
