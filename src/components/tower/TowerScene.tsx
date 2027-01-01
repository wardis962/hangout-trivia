"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { RingGeometry, type DirectionalLight, type Group, type HemisphereLight, type Mesh, type MeshBasicMaterial, type PerspectiveCamera } from "three";
import CharacterModel from "@/components/lobby/characters";
import { ADD_LIGHT, Glow } from "@/components/lobby/characters/effects";
import type { Motion, Pose } from "@/components/lobby/characters/motion";
import Label, { LabelLayer } from "@/components/lobby/Label";
import { seeded } from "@/components/lobby/room/kit";
import { play, playStep, vibrate } from "@/lib/sound";
import { DEFAULT_EQUIPPED, findColor } from "@/shared/cosmetics";
import { COLLAPSE, DEEP, ENTER, FALL, FLOOR, FULL, GROUND, streakOf, type Placed, type TowerView } from "@/shared/tower";
import type { PlayerPublic } from "@/shared/types";
import Backdrop, { floorsOf, moodAt, newMood, type Lift, type Mood } from "./Backdrop";
import { Thrower } from "./sprites";
import { PLATFORM, buildSling, buildStorey } from "./storey";
import { BASE_Y, BREAK, HALF_WIDTH, LEAN, PITCH, SHOWN, YAW, clamp01, fallAt, hangingAt, mix, postAt, rescueAt, settle, sideOf, smooth, swayAt, topOf, yOf, type Clock, type Hanging } from "./timing";

const FOV = 30;

/** What every part of the picture shares. Filled in by the camera, before anything else is drawn. */
interface Stage {
  view: TowerView;
  clock: Clock;
  liftRef: RefObject<Lift>;
  hangingRef: RefObject<Hanging>;
  /** Where the last floor hung on this screen when it was let go. */
  seenRef: RefObject<number>;
  calm: boolean;
}

const shutters = (players: readonly PlayerPublic[], id: string): string => findColor(players.find((p) => p.playerId === id)?.equipped.color ?? "")?.hex ?? "#4f8f9a";

function CameraRig({ view, clock, liftRef, hangingRef, seenRef, calm, mood }: Stage & { mood: Mood }) {
  const sun = useRef<DirectionalLight>(null);
  const air = useRef<HemisphereLight>(null);
  const near = useRef(1);
  const raised = useRef(0);
  const last = useRef({ stage: view.stage, turn: view.turn, x: 0 });
  useFrame(({ camera, size, clock: r3f }, delta) => {
    const s = clock();
    const time = r3f.elapsedTime;
    const before = last.current;
    if (before.stage !== view.stage || before.turn !== view.turn) {
      if (before.stage === "swing") seenRef.current = before.x;
      last.current = { stage: view.stage, turn: view.turn, x: before.x };
    }
    hangingAt(view, s, seenRef.current, hangingRef.current);
    last.current.x = hangingRef.current.x;

    const now = liftRef.current;
    const goal = topOf(view, s);
    // During the fall it follows exactly. Otherwise it glides.
    now.y = view.stage === "fell" && s > BREAK ? goal : now.y + (goal - now.y) * (1 - Math.exp(-4.2 * Math.min(delta, 0.05)));
    now.floors = floorsOf(now.y);

    const lens = Math.tan((FOV * Math.PI) / 360);
    const aspect = size.width / size.height;
    // Closer while people gather and when somebody has won.
    const calmNow = view.stage === "open" || view.stage === "over" ? 0.86 : 1;
    near.current += (calmNow - near.current) * (1 - Math.exp(-2.2 * Math.min(delta, 0.05)));
    const distance = Math.max(HALF_WIDTH / (lens * aspect), 5.1 / lens) * near.current;
    now.tall = distance * lens * 2;
    now.wide = now.tall * aspect;
    // On the ground the terrace is at the bottom, not in the middle.
    const middle = Math.max(now.y + now.tall * 0.04 + 0.7, now.tall * 0.5 - 2.9 * near.current);
    // The card between two games needs the lower part.
    raised.current += ((calmNow < 1 ? now.tall * 0.14 : 0) - raised.current) * (1 - Math.exp(-2.2 * Math.min(delta, 0.05)));
    let jolt = 0;
    if (!calm) {
      if (view.stage === "landed") jolt = settle(s - FALL, 30, 9) * 0.07;
      if (view.stage === "fell") jolt = Math.sin(time * 43) * 0.07 * smooth((s - LEAN) / 0.5) * (1 - smooth((s - 2.4) / 1.1));
    }
    const turn = YAW + (calm ? 0 : Math.sin(time * 0.17) * 0.035);
    const y = middle + jolt - raised.current;
    camera.position.set(Math.sin(turn) * Math.cos(PITCH) * distance, y + Math.sin(PITCH) * distance, Math.cos(turn) * Math.cos(PITCH) * distance);
    camera.lookAt(0, y, 0);
    const lensed = camera as PerspectiveCamera;
    if (lensed.fov !== FOV) {
      lensed.fov = FOV;
      lensed.updateProjectionMatrix();
    }

    moodAt(now.floors, mood);
    if (sun.current) {
      sun.current.position.set(-5.5, now.y + 9, 10.5);
      sun.current.target.position.set(0, now.y - 1.5, 0);
      sun.current.target.updateMatrixWorld();
      sun.current.color.copy(mood.light);
    }
    if (air.current) {
      air.current.color.copy(mood.fill);
      air.current.groundColor.copy(mood.ground);
    }
  }, -1);
  return (
    <>
      <hemisphereLight ref={air} intensity={1.45} />
      <directionalLight
        ref={sun}
        intensity={2.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6.5}
        shadow-camera-right={6.5}
        shadow-camera-top={6.5}
        shadow-camera-bottom={-7.5}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.0012}
        shadow-normalBias={0.03}
        shadow-radius={3}
      />
      {/* The sky from behind, along every edge. */}
      <directionalLight position={[7, 5, -8]} color="#ff9ec4" intensity={1.1} />
    </>
  );
}

/** One floor as a model. Everything that moves it is up to the parent. */
function StoreyModel({ w, index, color, glass }: { w: number; index: number; color: string; glass: React.Ref<MeshBasicMaterial> }) {
  const model = useMemo(() => buildStorey(w, index, color), [w, index, color]);
  useEffect(
    () => () => {
      model.solid.dispose();
      model.lit.dispose();
    },
    [model],
  );
  return (
    <>
      <mesh geometry={model.solid} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.78} />
      </mesh>
      <mesh geometry={model.lit}>
        <meshBasicMaterial ref={glass} vertexColors toneMapped={false} />
      </mesh>
    </>
  );
}

/** How bright the windows are: dark on the ropes, then they flicker on. */
const lampAt = (since: number): number => (since < 0.12 ? 0.16 : since < 0.2 ? 0.75 : since < 0.27 ? 0.3 : mix(1.35, 1, clamp01((since - 0.27) / 0.5)));

/** One floor of the tower, from the moment it stands until it all comes down. */
function Floor({ stage, block, index, color }: { stage: Stage; block: Placed; index: number; color: string }) {
  const group = useRef<Group>(null);
  const glass = useRef<MeshBasicMaterial>(null);
  const fate = useMemo(() => {
    const random = seeded(index * 97 + 3);
    return { out: 0.7 + random() * 1.1, deep: (random() - 0.35) * 2.2, spin: 1.2 + random() * 1.8, roll: (random() - 0.5) * 2, late: random() * 0.06 };
  }, [index]);
  useFrame(({ clock: r3f }) => {
    const g = group.current;
    if (!g) return;
    const { view } = stage;
    const s = stage.clock();
    const time = r3f.elapsedTime;
    const count = view.blocks.length;
    const newest = index === count - 1;
    g.visible = !(view.stage === "landed" && newest && s < FALL);
    const y = yOf(index);
    let x = block.x + swayAt(y, time);
    let dy = 0;
    let dz = 0;
    let tilt = (swayAt(y + FLOOR, time) - swayAt(y, time)) * -1;
    let roll = 0;
    let squash = 0;
    let size = 1;
    if (view.stage === "landed") {
      // The blow runs down through the tower.
      const since = s - FALL - (count - 1 - index) * 0.035;
      squash = -settle(since, 24, 9) * 0.085 * 0.72 ** (count - 1 - index);
      for (let i = index; i < count; i++) dy += -settle(s - FALL - (count - 1 - i) * 0.035, 24, 9) * 0.05 * 0.72 ** (count - 1 - i);
      dy -= squash * FLOOR * 0.5;
    } else if (view.stage === "fell") {
      const side = sideOf(view);
      const from = Math.max(0, count - SHOWN);
      const up = (index - from + 1) / Math.max(4, count - from);
      // First it only leans, slowly, like something that heavy does.
      const lean = smooth((s - LEAN) / (BREAK - LEAN)) ** 1.6;
      const free = s - BREAK - (count - 1 - index) * 0.055 - fate.late;
      const held = free < 0 ? lean : 1;
      x += side * held * up ** 1.7 * 1.5;
      tilt -= side * held * up ** 1.2 * 0.24;
      if (free > 0) {
        x += side * (fate.out + up * 1.6) * free;
        dz = fate.deep * free;
        const ground = 0.25 - y;
        dy = Math.max(ground, 0.4 * free - 7.5 * free * free);
        const down = dy <= ground ? Math.sqrt(Math.max(0, (y + 0.1) / 7.5)) : free;
        tilt -= side * fate.spin * Math.min(free, down);
        roll = fate.roll * Math.min(free, down);
      }
      size = 1 - smooth((s - COLLAPSE + 0.75) / 0.6);
    }
    g.position.set(x, y + dy, dz);
    g.rotation.set(roll, 0, tilt);
    g.scale.set((1 - squash * 0.5) * size, Math.max(0.0001, (1 + squash) * size), (1 - squash * 0.5) * size);
    const lit = view.stage === "landed" && newest ? lampAt(s - FALL) : view.stage === "fell" ? (s > BREAK ? 0.3 : 0.75 + 0.25 * Math.sin(time * 30 + index)) : 1;
    glass.current?.color.setScalar(lit);
  });
  return (
    <group ref={group}>
      <StoreyModel w={block.w} index={index} color={color} glass={glass} />
    </group>
  );
}

/** The floor on the ropes. */
function HangingFloor({ stage, color }: { stage: Stage; color: string }) {
  const group = useRef<Group>(null);
  const ropes = useRef<Group>(null);
  const glass = useRef<MeshBasicMaterial>(null);
  const { view } = stage;
  const swinging = view.stage === "swing";
  const w = swinging ? (view.blocks[view.blocks.length - 1] ?? GROUND).w : (view.drop?.w ?? FULL);
  const index = view.stage === "landed" ? view.blocks.length - 1 : view.blocks.length;
  const sling = useMemo(() => buildSling(w), [w]);
  useEffect(() => () => sling.dispose(), [sling]);
  useFrame(({ clock: r3f }) => {
    const g = group.current;
    const r = ropes.current;
    if (!g || !r) return;
    const h = stage.hangingRef.current;
    const s = stage.clock();
    const sway = swayAt(yOf(index), r3f.elapsedTime);
    g.visible = view.stage !== "landed" || s < FALL;
    g.position.set(h.x + sway, h.y, 0);
    g.rotation.z = h.tilt;
    // The ropes let go first, and that is the last you see of them.
    r.visible = h.ropes < 0.7;
    const top = view.stage === "swing" ? h.y : yOf(index) + 0.85;
    r.position.set((view.stage === "swing" ? h.x : (view.drop?.x ?? h.x)) + sway, top + FLOOR + h.ropes * h.ropes * 26, 0);
    r.rotation.z = h.tilt + Math.sin(h.ropes * 20) * 0.1;
    glass.current?.color.setScalar(0.16);
  });
  return (
    <>
      <group ref={group}>
        <StoreyModel w={w} index={index} color={color} glass={glass} />
      </group>
      <mesh ref={ropes} geometry={sling}>
        <meshStandardMaterial vertexColors roughness={0.5} metalness={0.2} emissive="#5a3d20" emissiveIntensity={0.5} />
      </mesh>
    </>
  );
}

/** The part that hung over the edge. */
function Offcut({ stage, color }: { stage: Stage; color: string }) {
  const group = useRef<Group>(null);
  const glass = useRef<MeshBasicMaterial>(null);
  const { view } = stage;
  const index = view.blocks.length - 1;
  const block = view.blocks[index];
  const drop = view.drop ?? { x: block.x, w: block.w };
  const side = drop.x >= block.x ? 1 : -1;
  const w = drop.w - block.w;
  const edge = drop.x + (side * drop.w) / 2;
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const t = stage.clock() - FALL;
    g.visible = t >= 0;
    const fall = Math.max(0, t);
    g.position.set(edge - (side * w) / 2 + side * fall * 1.25, yOf(index) - 6.5 * fall * fall, fall * 0.9);
    g.rotation.set(fall * 1.1, fall * side * 0.5, -side * fall * 3.1);
    glass.current?.color.setScalar(0.14);
  });
  return (
    <group ref={group}>
      <StoreyModel w={w} index={index} color={color} glass={glass} />
    </group>
  );
}

/** A square ring of light that runs out from a perfect floor. */
const FRAME = new RingGeometry(0.93 * Math.SQRT1_2, Math.SQRT1_2, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);

function PerfectLight({ stage, streak }: { stage: Stage; streak: number }) {
  const rings = useRef<(Mesh | null)[]>([]);
  const { view } = stage;
  const index = view.blocks.length - 1;
  const block = view.blocks[index];
  useFrame(() => {
    rings.current.forEach((ring, i) => {
      if (!ring) return;
      const k = (stage.clock() - FALL - i * 0.11) / 0.75;
      ring.visible = k > 0 && k < 1;
      const grow = 1 + (1 - (1 - clamp01(k)) ** 3) * (0.55 + i * 0.25);
      ring.scale.set((block.w + 0.1) * grow, 1, (DEEP + 0.1) * (1 + (grow - 1) * 1.25));
      ring.position.set(block.x, yOf(index) + 0.06 + i * 0.02, 0);
      (ring.material as MeshBasicMaterial).opacity = (1 - clamp01(k)) ** 1.5;
    });
  });
  return Array.from({ length: Math.min(3, 1 + streak) }, (_, i) => (
    <mesh key={i} ref={(m) => void (rings.current[i] = m)} geometry={FRAME} visible={false} renderOrder={5}>
      <meshBasicMaterial color={streak >= 2 ? "#9fe8ff" : "#ffd27a"} transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} side={2} />
    </mesh>
  ));
}

const JUMP = 0.58;

/** A player: on their platform, in the air, on top of the swinging floor, or falling. */
function Actor({ stage, player, index, state, wide }: { stage: Stage; player: PlayerPublic; index: number; state: "in" | "out" | "next"; wide: boolean }) {
  const body = useRef<Group>(null);
  const platform = useRef<Group>(null);
  const glow = useRef<MeshBasicMaterial>(null);
  const tag = useRef<Group>(null);
  const motion = useRef<Motion>({ moving: false, pose: "idle", offset: index * 1.7 });
  const at = useRef({ role: "", since: 0, from: { x: 0, y: 0, z: 0 }, pos: { x: 0, y: -1, z: 0 }, goal: { x: 0, y: 0, z: 0 }, post: { x: 0, y: 0, z: 0 }, turn: 0 });
  const color = findColor(player.equipped.color)?.hex ?? "#ff8a2b";

  useFrame(({ clock: r3f }, delta) => {
    const g = body.current;
    const p = platform.current;
    if (!g || !p) return;
    const { view } = stage;
    const a = at.current;
    const s = stage.clock();
    const time = r3f.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const riding = view.riderId === player.playerId;
    const won = view.stage === "over" && (view.winnerId ? view.winnerId === player.playerId : state === "out" && view.seats.filter((x) => x.state !== "next").length === 1);

    const spot = postAt(index, view.seats.length, wide);
    const c = Math.cos(YAW);
    const n = Math.sin(YAW);
    a.post.x = spot.x * c + spot.z * n;
    a.post.z = -spot.x * n + spot.z * c;
    a.post.y = Math.max(spot.low, stage.liftRef.current.y - spot.down) + Math.sin(time * 1.3 + index * 1.9) * 0.07;

    const role = riding && view.stage === "fell" ? `fall${view.turn}` : riding ? `ride${view.turn}` : won ? `won${view.turn}` : "post";
    if (a.role !== role) {
      // The first time everybody is simply there.
      if (a.role === "") a.since = time - 9;
      else a.since = time;
      a.from = { ...a.pos };
      a.role = role;
    }
    const since = time - a.since;
    const goal = a.goal;
    let squash = 0;
    let pose: Pose = "idle";
    let tilt = 0;
    const h = stage.hangingRef.current;
    if (role.startsWith("fall")) {
      fallAt(view, s, a.post, goal);
      tilt = -sideOf(view) * Math.sin(clamp01(s / 1.15) * Math.PI) * 0.5;
      pose = s < 1.25 ? "panic" : "slump";
      a.pos = { ...goal };
      squash = settle(s - 1, 13, 5) * -0.16;
    } else {
      if (role.startsWith("ride")) {
        const landed = h.landed;
        const count = view.blocks.length;
        const block = view.stage === "landed" ? view.blocks[count - 1] : null;
        const sway = swayAt(h.y, time);
        // After a cut the middle is somewhere else.
        goal.x = (block && landed > 0 ? mix(h.x, block.x, smooth(landed / 0.25)) : h.x) + sway;
        goal.y = h.y + FLOOR;
        goal.z = 0;
        if (landed >= 0) {
          squash = settle(landed, 15, 5.5) * -0.2;
          goal.y += Math.max(0, Math.sin(clamp01(landed / 0.34) * Math.PI)) * 0.2;
          if (block?.perfect) pose = "cheer";
        } else if (view.stage === "swing") {
          tilt = h.tilt * 1.4;
          pose = s > ENTER ? "thinking" : "idle";
        } else {
          // In the air for a moment, a little behind the floor.
          goal.y += Math.sin(clamp01(s / FALL) * Math.PI) * 0.16;
          squash = 0.1 * Math.sin(clamp01(s / FALL) * Math.PI);
        }
      } else if (won) {
        goal.x = 0;
        goal.y = BASE_Y;
        goal.z = 0;
        pose = view.winnerId || view.isRecord ? "cheer" : "idle";
      } else {
        goal.x = a.post.x;
        goal.y = a.post.y;
        goal.z = a.post.z;
        if (view.stage === "landed" && s > FALL && view.blocks[view.blocks.length - 1].perfect) pose = "cheer";
        else if (view.stage === "fell" && s > 0.2 && s < 2) pose = "panic";
        else if (state === "out" && view.stage !== "over") pose = "slump";
      }
      const k = clamp01((since - 0.06) / JUMP);
      if (k < 1) {
        // Down a little, up in a curve, and around once on a long way.
        const e = k * k * (3 - 2 * k);
        const far = Math.hypot(goal.x - a.from.x, goal.z - a.from.z);
        const lifted = 0.75 + far * 0.26 + Math.max(0, a.from.y - goal.y) * 0.1;
        a.pos.x = mix(a.from.x, goal.x, e);
        a.pos.z = mix(a.from.z, goal.z, e);
        a.pos.y = mix(a.from.y, goal.y, e) + Math.sin(k * Math.PI) * lifted;
        squash = since < 0.06 ? -0.16 * (since / 0.06) : 0.16 * Math.sin(k * Math.PI);
        pose = "idle";
        a.turn = far > 1.6 ? (1 - e) * Math.PI * 2 * (goal.x > a.from.x ? -1 : 1) : 0;
      } else {
        a.turn = 0;
        const fresh = since - 0.06 - JUMP;
        if (fresh < 1 && !(h.landed >= 0 && riding)) squash += settle(fresh, 17, 6.5) * -0.2;
        a.pos.x = goal.x;
        a.pos.y = goal.y;
        a.pos.z = goal.z;
      }
    }
    motion.current.pose = pose;
    const thin = 1 / Math.sqrt(1 + squash);
    g.position.set(a.pos.x, a.pos.y, a.pos.z);
    g.scale.set(0.92 * thin, 0.92 * (1 + squash), 0.92 * thin);
    // Characters lean back for the camera high above the lounge. Here it is almost level with them.
    g.rotation.set(0.25, YAW + a.turn, tilt, "YXZ");
    if (tag.current) tag.current.position.set(a.pos.x, a.pos.y + 2.15 + (player.equipped.hat === "none" ? 0 : 0.35), a.pos.z);

    // The platform goes where it is needed: under whoever falls.
    const rescue = role.startsWith("fall") ? rescueAt(s) : 0;
    const dip = role === "post" ? settle(since - 0.06 - JUMP, 9, 3.5) * -0.14 : 0;
    p.position.set(mix(a.post.x, a.pos.x, rescue), mix(a.post.y, a.pos.y, rescue) + dip, mix(a.post.z, a.pos.z, rescue));
    p.rotation.y += dt * 0.25;
    if (glow.current) glow.current.opacity = riding && view.stage !== "fell" ? 0.25 : 0.7 + Math.sin(time * 2 + index) * 0.12;
  });

  return (
    <>
      <group ref={platform}>
        <mesh geometry={PLATFORM} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.6} />
        </mesh>
        <Glow color={color} size={0.95} position={[0, -0.42, 0]} flat materialRef={glow} />
      </group>
      <group ref={body}>
        <CharacterModel equipped={player.equipped} motion={motion} />
      </group>
      <group ref={tag}>
        <Label position={[0, 0, 0]}>
          <span dir="auto" className={`block max-w-24 truncate rounded-full px-2 py-0.5 text-xs font-extrabold whitespace-nowrap ${stage.view.riderId === player.playerId ? "bg-ember text-night" : "bg-night/70 text-cream"} ${state === "out" && stage.view.stage !== "over" ? "opacity-50" : ""}`}>
            {player.nickname}
          </span>
        </Label>
      </group>
    </>
  );
}

/** Dust, glints and every sound: things that happen once, at their moment. */
function Moments({ stage }: { stage: Stage }) {
  const dust = useMemo(() => new Thrower(120, "cloud"), []);
  const glints = useMemo(() => new Thrower(90, "glow"), []);
  const dustRef = useRef<Thrower>(dust);
  const glintRef = useRef<Thrower>(glints);
  useEffect(
    () => () => {
      dust.sprites.free();
      glints.sprites.free();
    },
    [dust, glints],
  );
  const done = useRef({ key: "", step: 0 });
  useFrame((_, delta) => {
    const { view, calm } = stage;
    const s = stage.clock();
    const puffs = dustRef.current;
    const sparks = glintRef.current;
    const key = `${view.stage}${view.turn}`;
    const d = done.current;
    if (d.key !== key) done.current = { key, step: 0 };
    const now = done.current;
    /** True once, as soon as `at` is over. Anything long gone is skipped: this phone was asleep. */
    const due = (step: number, at: number): boolean => {
      if (now.step !== step || s < at) return false;
      now.step += 1;
      return s < at + 0.5;
    };
    const count = view.blocks.length;
    if (view.stage === "swing" && due(0, 0.02)) play("whoosh");
    if (view.stage === "landed" && due(0, FALL)) {
      const block = view.blocks[count - 1];
      const y = yOf(count - 1);
      const streak = streakOf(view.blocks);
      play("place");
      vibrate(block.perfect ? 30 : 18);
      if (!calm) puffs.burst(20, { x: block.x, y, wide: block.w / 2, deep: DEEP / 2, speed: 1.5, lift: 0.25, size: 0.42, life: 0.75, alpha: 0.5 });
      if (block.perfect) {
        playStep(streak);
        sparks.burst(calm ? 8 : 20 + Math.min(20, streak * 5), { x: block.x, y: y + 0.1, wide: block.w / 2 + 0.1, deep: DEEP / 2, speed: 1.1, lift: 2.2, size: 0.2, life: 1, color: streak >= 3 ? "#a8ecff" : "#ffd480", alpha: 1 });
      } else if (view.drop && view.drop.w - block.w > 0.1) {
        const side = view.drop.x > block.x ? 1 : -1;
        if (!calm) puffs.burst(8, { x: block.x + (side * block.w) / 2, y: y + 0.4, wide: 0.08, deep: DEEP / 2, speed: 0.7, lift: 0.1, size: 0.3, life: 0.6 });
      }
    }
    if (view.stage === "fell") {
      const side = sideOf(view);
      if (due(0, FALL * 0.9)) {
        play("crack");
        if (!calm) puffs.burst(10, { x: side * 0.8, y: yOf(count), wide: 0.3, deep: 0.8, size: 0.35, life: 0.7 });
      }
      if (due(1, 1)) play("boing");
      if (due(2, BREAK)) {
        play("crumble");
        vibrate([60, 40, 90]);
      }
      // A cloud of dust that runs down along with it.
      for (let i = 0; i < 9; i++) {
        if (due(3 + i, BREAK + 0.08 + i * 0.13) && count > 0 && !calm) {
          const y = Math.max(0.3, yOf(count) - i * 1.5);
          puffs.burst(9, { x: side * i * 0.25, y, wide: 1.5, deep: 1, speed: 2.2, lift: 0.8, size: 0.95, life: 1.3, color: "#d9c3aa", alpha: 0.42 });
        }
      }
      if (due(12, 2.75) && count > 0) play("thud");
    }
    if (view.stage === "over") {
      const good = view.winnerId !== null || view.isRecord;
      if (due(0, 0.5) && good) play("win");
      for (let i = 0; i < 5; i++) {
        if (due(1 + i, 0.55 + i * 0.35) && good) sparks.burst(calm ? 5 : 16, { x: 0, y: BASE_Y + 0.2, wide: 0.9, deep: 0.9, speed: 1.3, lift: 3.6, size: 0.24, life: 1.5, color: ["#ffd480", "#ff9ec4", "#a8ecff"][i % 3], alpha: 1 });
      }
    }
    const dt = Math.min(delta, 0.05);
    puffs.step(dt);
    sparks.step(dt);
  });
  return (
    <>
      <primitive object={dust.sprites} />
      <primitive object={glints.sprites} />
    </>
  );
}

interface TowerSceneProps {
  view: TowerView;
  clock: Clock;
  players: readonly PlayerPublic[];
}

export default function TowerScene({ view, clock, players }: TowerSceneProps) {
  const labels = useRef<HTMLDivElement>(null);
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [wide, setWide] = useState(() => window.innerWidth > window.innerHeight);
  useEffect(() => {
    const onSize = (): void => setWide(window.innerWidth > window.innerHeight);
    window.addEventListener("resize", onSize);
    return () => window.removeEventListener("resize", onSize);
  }, []);
  const [mood] = useState(newMood);
  // Somebody who sits down in the middle starts where the tower already is.
  const liftRef = useRef<Lift>({ y: topOf(view, 0), floors: 0, tall: 12, wide: 7 });
  const hangingRef = useRef<Hanging>({ x: 0, y: 0, tilt: 0, ropes: 0, landed: -1 });
  const seenRef = useRef(view.drop?.x ?? 0);
  const stage: Stage = { view, clock, liftRef, hangingRef, seenRef, calm };
  const count = view.blocks.length;
  const newest = view.blocks[count - 1];
  const riderColor = shutters(players, view.riderId ?? "");

  return (
    <div ref={labels} className="absolute inset-0 overflow-hidden" aria-hidden>
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: FOV, near: 1, far: 140 }}>
        <LabelLayer value={labels}>
          <CameraRig {...stage} mood={mood} />
          <Backdrop lift={liftRef} mood={mood} calm={calm} />
          {view.blocks.map((block, i) => (i < count - SHOWN ? null : <Floor key={i} stage={stage} block={block} index={i} color={shutters(players, block.by)} />))}
          {view.riderId && (view.stage === "swing" || view.stage === "landed" || view.stage === "fell") && <HangingFloor stage={stage} color={riderColor} />}
          {view.stage === "landed" && view.drop && !newest.perfect && <Offcut key={view.turn} stage={stage} color={shutters(players, newest.by)} />}
          {view.stage === "landed" && newest.perfect && <PerfectLight key={view.turn} stage={stage} streak={streakOf(view.blocks)} />}
          {view.seats.map((seat, i) => {
            const player = players.find((p) => p.playerId === seat.playerId);
            return player && <Actor key={seat.playerId} stage={stage} player={{ ...player, equipped: player.equipped ?? DEFAULT_EQUIPPED }} index={i} state={seat.state} wide={wide} />;
          })}
          <Moments stage={stage} />
        </LabelLayer>
      </Canvas>
    </div>
  );
}

