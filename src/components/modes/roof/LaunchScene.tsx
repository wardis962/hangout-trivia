"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { BoxGeometry, Color, Object3D, OctahedronGeometry, type Group, type InstancedMesh, type Mesh, type PerspectiveCamera } from "three";
import CharacterModel from "@/components/lobby/characters";
import type { Motion } from "@/components/lobby/characters/motion";
import { Glow } from "@/components/lobby/characters/effects";
import Label, { LabelLayer } from "@/components/lobby/Label";
import { seeded } from "@/components/lobby/room/kit";
import { useT } from "@/lib/i18n";
import { play, vibrate } from "@/lib/sound";
import type { Equipped } from "@/shared/cosmetics";
import { AIR, TIERS, flightOf, floorOf, landsAt, type Flight, type RareTier } from "@/shared/throughTheRoof";
import { BONK_AFTER, COLUMN, FLOOR_Y, ROW_DEPTH, SEAT_Y, SLAB, cameraOf, momentOf, seatsFor, springAt, type Moment, type Seat } from "./flight";
import Specials, { Pigeons, WaterTanks } from "./special";
import { BACK, FLOOR_COLORS, FRONT, SKY, TAYTA, TAYTA_BODY, buildSofa, buildTower, holeDepth } from "./tower";

export interface Jumper {
  id: string;
  name: string;
  equipped: Equipped;
  /** Empty when nothing counted. */
  answer: string;
  /** Null: the springs do nothing. */
  tier: RareTier | null;
  points: number;
}

/** Seconds since the launch, or -1 while everybody is still thinking. */
type Clock = () => number;

interface Show {
  jumpers: readonly Jumper[];
  tiers: readonly (RareTier | null)[];
  seats: readonly Seat[];
  flight: Flight;
  clock: Clock;
}

const FOV = 26;
const PITCH = 0.1;
const BELLY = 0.7;
const helper = new Object3D();
const tint = new Color();

/** Stands so far back that the whole building fits, with the floor always near the lower edge. */
function CameraRig({ tiers, flight, clock, halfWidth, calm }: Show & { halfWidth: number; calm: boolean }) {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  useFrame(({ camera, clock: r3f }) => {
    const t = clock();
    const lens = 2 * Math.tan((FOV * Math.PI) / 360);
    const distance = Math.max(5.3 / lens, (halfWidth * 2 + 0.5) / (lens * (width / height)));
    const tall = distance * lens;
    const { y, shake } = cameraOf(flight, tiers, t);
    const jolt = calm ? 0 : shake;
    const s = r3f.elapsedTime;
    const cx = Math.sin(s * 71) * jolt + Math.sin(s * 0.4) * 0.12;
    const cy = y - 0.75 + tall / 2 + Math.cos(s * 83) * jolt;
    camera.position.set(cx, cy + Math.sin(PITCH) * distance, Math.cos(PITCH) * distance);
    camera.lookAt(cx * 0.6, cy, 0);
    const lensed = camera as PerspectiveCamera;
    if (lensed.fov !== FOV) {
      lensed.fov = FOV;
      lensed.updateProjectionMatrix();
    }
  });
  return null;
}

function Flyer({ show, index, done }: { show: Show; index: number; done: boolean }) {
  const group = useRef<Group>(null);
  const glow = useRef<Group>(null);
  const motion = useRef<Motion>({ moving: false, pose: "idle", offset: index * 1.37 });
  const moment = useRef<Moment>({ y: 0, flip: 0, stretch: 1, turn: 0, tilt: 0, pose: "idle" });
  const { tier, equipped } = show.jumpers[index];
  useFrame(() => {
    const seat = show.seats[index];
    const g = group.current;
    if (!g || !seat) return;
    const t = show.clock();
    const m = momentOf(show.flight, tier, seat, t, index, done ? "idle" : "thinking", moment.current);
    const wide = 1 / Math.sqrt(m.stretch);
    // A cartwheel goes around the belly, but the model turns around its feet.
    g.position.set(seat.x + Math.sin(m.flip) * BELLY, m.y + (1 - Math.cos(m.flip)) * BELLY, seat.z);
    g.scale.set(wide, m.stretch, wide);
    // Characters lean back for the lounge camera high above. Here the camera is level with them.
    g.rotation.set(0.24, m.turn, m.tilt + m.flip, "YXZ");
    motion.current.pose = m.pose;
    if (glow.current) {
      glow.current.visible = t > landsAt(show.flight, tier) - 0.4;
      glow.current.position.set(seat.x, m.y + 0.7, seat.z - 0.8);
    }
  });
  return (
    <>
      <group ref={group}>
        <CharacterModel equipped={equipped} motion={motion} />
      </group>
      {tier === "golden" && (
        <group ref={glow} visible={false}>
          <Glow color="#ffc23d" size={2.3} />
        </group>
      )}
    </>
  );
}

const PIECES = 12;
const CHIP = new BoxGeometry(0.26, 0.1, 0.2);

interface Burst {
  at: number;
  x: number;
  y: number;
  z: number;
  size: number;
  color: string;
}

/** Everything that breaks: the pieces of floor above every seat, and the rubble that comes off them. */
function Breaking({ show, rows, columns }: { show: Show; rows: number; columns: number }) {
  const tiles = useRef<InstancedMesh>(null);
  const chips = useRef<InstancedMesh>(null);
  const depth = holeDepth(rows);
  const tile = useMemo(() => new BoxGeometry(COLUMN - 0.02, SLAB, depth), [depth]);
  useEffect(() => () => tile.dispose(), [tile]);

  const { jumpers, tiers, seats, flight } = show;
  const plan = useMemo(() => {
    /** Per floor and column: somebody lands on this piece, only flies through it, or never touches it. */
    const fate = [1, 2].map((floor) =>
      Array.from({ length: columns }, (_, column) => {
        const here = tiers.filter((_, i) => seats[i]?.column === column).map(floorOf);
        return here.includes(floor) ? "lands" : here.some((f) => f > floor) ? "gone" : "whole";
      }),
    );
    const bursts: Burst[] = [];
    tiers.forEach((tier, i) => {
      const seat = seats[i];
      if (!seat) return;
      if (tier === "common") bursts.push({ at: flight.stops[0].burstAt + BONK_AFTER, x: seat.x, y: FLOOR_Y[1] - SLAB, z: seat.z, size: 0.5, color: "#efe6d2" });
      for (const floor of [1, 2]) {
        if (floorOf(tier) >= floor) bursts.push({ at: flight.stops[floor].burstAt, x: seat.x, y: FLOOR_Y[floor], z: seat.z, size: 1, color: FLOOR_COLORS[floor - 1] });
      }
    });
    const random = seeded(9);
    const throws = Array.from({ length: PIECES }, () => ({ x: (random() - 0.5) * 3.4, y: 3 + random() * 4.5, z: random() * 2.4 - 0.6, spin: (random() - 0.5) * 18 }));
    return { fate, bursts, throws };
  }, [tiers, seats, flight, columns]);

  useEffect(() => {
    const mesh = chips.current;
    if (!mesh) return;
    plan.bursts.forEach((b, i) => {
      for (let p = 0; p < PIECES; p++) mesh.setColorAt(i * PIECES + p, tint.set(b.color).multiplyScalar(0.7 + (p % 4) * 0.12));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [plan]);
  useEffect(() => {
    for (let i = 0; i < columns * 2; i++) tiles.current?.setColorAt(i, tint.set(FLOOR_COLORS[i < columns ? 0 : 1]));
    if (tiles.current?.instanceColor) tiles.current.instanceColor.needsUpdate = true;
  }, [columns]);

  useFrame(() => {
    const t = show.clock();
    if (tiles.current) {
      for (let f = 0; f < 2; f++) {
        for (let c = 0; c < columns; c++) {
          const fate = plan.fate[f][c];
          const since = fate === "whole" ? -1 : t - (flight.stops[f + 1]?.burstAt ?? Infinity);
          helper.position.set((c - (columns - 1) / 2) * COLUMN, FLOOR_Y[f + 1] - SLAB / 2, FRONT - depth / 2);
          helper.rotation.set(0, 0, 0);
          helper.scale.setScalar(1);
          if (since > 0 && fate === "gone") helper.scale.setScalar(0.0001);
          else if (since > 0) {
            // It goes up with whoever lands on it, and never fits quite right again.
            const k = Math.min(1, since / 0.55);
            helper.position.y += 5.4 * k * (1 - k) + 0.04 * k;
            helper.rotation.z = Math.sin(k * Math.PI) * 0.5 * (c % 2 ? 1 : -1) + 0.035 * k * (c % 2 ? 1 : -1);
          }
          helper.updateMatrix();
          tiles.current.setMatrixAt(f * columns + c, helper.matrix);
        }
      }
      tiles.current.instanceMatrix.needsUpdate = true;
    }
    if (chips.current) {
      plan.bursts.forEach((b, i) => {
        const since = t - b.at;
        plan.throws.forEach((p, n) => {
          const on = since > 0 && since < 1.5;
          helper.position.set(b.x + p.x * since * b.size, b.y + (b.size < 1 ? 0 : p.y * since) - 7.5 * since * since, b.z + 0.3 + p.z * since * b.size);
          helper.rotation.set(p.spin * since, n, p.spin * since * 0.7);
          helper.scale.setScalar(on ? b.size * (0.6 + (n % 3) * 0.35) * Math.min(1, (1.5 - since) * 2) : 0.0001);
          helper.updateMatrix();
          chips.current?.setMatrixAt(i * PIECES + n, helper.matrix);
        });
      });
      chips.current.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      <instancedMesh ref={tiles} args={[tile, undefined, columns * 2]} frustumCulled={false}>
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      {plan.bursts.length > 0 && (
        <instancedMesh key={`${jumpers.length}-${plan.bursts.length}`} ref={chips} args={[CHIP, undefined, plan.bursts.length * PIECES]} frustumCulled={false}>
          <meshStandardMaterial roughness={0.9} />
        </instancedMesh>
      )}
    </>
  );
}

/** Holds everybody up, until it does not. */
function Sofas({ show, rows, width }: { show: Show; rows: number; width: number }) {
  const cushions = useRef<(Mesh | null)[]>([]);
  const springs = useRef<(Mesh | null)[]>([]);
  const parts = useMemo(() => buildSofa(width), [width]);
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts]);
  useFrame(() => {
    const top = SEAT_Y + springAt(show.clock(), show.flight.stops[0].burstAt);
    for (let r = 0; r < rows; r++) {
      const cushion = cushions.current[r];
      const spring = springs.current[r];
      if (cushion) cushion.position.y = top;
      if (spring) spring.scale.y = Math.max(0.05, top - 0.24 - 0.36);
    }
  });
  return Array.from({ length: rows }, (_, r) => (
    <group key={r} position={[0, r * 0.6, -r * ROW_DEPTH]}>
      <mesh geometry={parts.base}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </mesh>
      <mesh ref={(m) => void (cushions.current[r] = m)} geometry={parts.cushion}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </mesh>
      <mesh ref={(m) => void (springs.current[r] = m)} geometry={parts.springs} position={[0, 0.36, 0]}>
        <meshStandardMaterial vertexColors roughness={0.35} metalness={0.4} />
      </mesh>
    </group>
  ));
}

/** The neighbor. Her chair stays, she does not. */
function Tayta({ show, x }: { show: Show; x: number }) {
  const body = useRef<Mesh>(null);
  const burst = show.flight.stops[1]?.burstAt;
  useFrame(({ clock }) => {
    if (!body.current) return;
    const since = burst === undefined ? -1 : show.clock() - burst;
    const hop = since > 0 ? Math.abs(Math.sin(since * 7)) * Math.exp(-since * 1.6) * 0.75 : 0;
    body.current.position.y = hop + Math.sin(clock.elapsedTime * 2) * 0.012;
    body.current.rotation.z = since > 0 ? Math.sin(since * 26) * Math.exp(-since * 2.4) * 0.18 : 0;
  });
  return (
    <group position={[x, FLOOR_Y[1], BACK + 0.85]} rotation={[0, 0.35, 0]}>
      <mesh geometry={TAYTA}>
        <meshStandardMaterial vertexColors roughness={0.85} />
      </mesh>
      <mesh ref={body} geometry={TAYTA_BODY}>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </mesh>
      {burst !== undefined && show.clock() >= 0 && (
        <Label position={[0.2, 2.15, 0]}>
          <span dir="rtl" className="anim-pop block rounded-2xl rounded-br-sm bg-cream px-2.5 py-1 text-sm font-extrabold whitespace-nowrap text-night shadow-lg" style={{ animationDelay: `${burst * 1000 + 150}ms` }}>
            يا ساتر!
          </span>
        </Label>
      )}
    </group>
  );
}

const SPARK = new OctahedronGeometry(0.09);
const SPARKS = 46;

/** Gold rains upward around whoever found the golden answer. */
function Gold({ show }: { show: Show }) {
  const mesh = useRef<InstancedMesh>(null);
  const index = show.tiers.indexOf("golden");
  useFrame(() => {
    const seat = show.seats[index];
    if (!mesh.current || !seat) return;
    const since = show.clock() - landsAt(show.flight, "golden") + 0.3;
    for (let i = 0; i < SPARKS; i++) {
      const a = i * 2.4;
      const life = (since * 0.45 + (i * 0.618) % 1) % 1;
      const r = 0.5 + life * 2.4;
      helper.position.set(seat.x + Math.cos(a) * r, FLOOR_Y[4] + 1.2 + Math.sin(a * 1.7) * r * 0.8, -0.5 + Math.sin(a) * 0.8);
      helper.rotation.set(since * 3 + i, since * 2, 0);
      helper.scale.setScalar(since > 0 ? Math.sin(life * Math.PI) * 1.1 : 0.0001);
      helper.updateMatrix();
      mesh.current.setMatrixAt(i, helper.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[SPARK, undefined, SPARKS]} frustumCulled={false}>
      <meshBasicMaterial color="#ffd04a" toneMapped={false} />
    </instancedMesh>
  );
}

const TAG: Record<RareTier, string> = {
  common: "bg-cream/90 text-night",
  good: "bg-leaf text-night",
  rare: "bg-team-a text-night",
  ultra: "bg-lilac text-night",
  golden: "bg-ember text-night",
};

/** What somebody said, over their head once they have landed. */
function Tag({ jumper, seat, flight, crowded }: { jumper: Jumper; seat: Seat; flight: Flight; crowded: boolean }) {
  const floor = floorOf(jumper.tier);
  const base = floor === 0 ? SEAT_Y + seat.rise : FLOOR_Y[floor] + (floor === 4 ? 0.7 : 0);
  return (
    <Label position={[seat.x, base + (jumper.equipped.hat === "none" ? 1.75 : 2.1), seat.z]}>
      <span
        className={`anim-pop flex w-max max-w-32 flex-col items-center rounded-xl px-2 py-0.5 text-center leading-tight font-extrabold shadow-[0_3px_8px_rgb(0_0_0/0.45)] ${jumper.tier ? TAG[jumper.tier] : "bg-night/85 text-cream"}`}
        style={{ animationDelay: `${landsAt(flight, jumper.tier) * 1000}ms` }}
      >
        {!crowded && <span dir="auto" className="text-sm wrap-anywhere">{jumper.answer || "..."}</span>}
        <span dir="ltr" className={crowded ? "text-sm" : "text-xs opacity-80"}>{jumper.tier ? `+${jumper.points}` : "0"}</span>
      </span>
    </Label>
  );
}

/** Begins the launch once the first picture is really on the screen. */
function Ignition({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(onReady);
    });
    return () => cancelAnimationFrame(frame);
  }, [onReady]);
  return null;
}

/** The sounds of a launch, in the order things happen. */
function soundsOf(flight: Flight, tiers: readonly (RareTier | null)[]): { at: number; run: () => void }[] {
  const first = flight.stops[0].burstAt;
  const cues = [
    { at: 0.05, run: () => play("crack") },
    { at: first, run: () => play("boing") },
  ];
  if (tiers.includes("common")) cues.push({ at: first + BONK_AFTER, run: () => play("thud") });
  if (tiers.includes(null)) cues.push({ at: first + 0.45, run: () => play("reject") });
  flight.stops.forEach(({ burstAt }, floor) => {
    if (floor === 0) return;
    const here = tiers.some((tier) => tier !== null && floorOf(tier) === floor);
    cues.push({ at: burstAt - 0.25, run: () => play("whoosh") });
    if (here && floor > 1) cues.push({ at: burstAt + 0.05, run: () => play(floor === 2 ? "splat" : "riser") });
    if (floor < 3) {
      cues.push({ at: burstAt, run: () => play("crumble") });
      cues.push({ at: burstAt, run: () => vibrate(40) });
    }
    if (here) cues.push({ at: burstAt + AIR[floor], run: () => play(floor === 4 ? "fanfare" : floor === 3 ? "win" : "correct") });
  });
  return cues;
}

/** Everyone on the springy sofa. Without `launch` they wait, and with it they all fly at once. Fills its parent. */
export default function LaunchScene({ jumpers, launch, doneIds }: { jumpers: readonly Jumper[]; launch: boolean; doneIds?: readonly string[] }) {
  const t = useT();
  const labels = useRef<HTMLDivElement>(null);
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const { seats, columns, rows, halfWidth } = useMemo(() => seatsFor(jumpers.length), [jumpers.length]);
  // The same view is sent again whenever anybody comes, goes or presses Next. Only another result is another launch.
  const code = jumpers.map((j) => j.tier ?? "-").join(",");
  const tiers = useMemo(() => code.split(",").map((c) => (c === "-" || c === "" ? null : (c as RareTier))), [code]);
  const flight = useMemo(() => flightOf(tiers), [tiers]);
  const tower = useMemo(() => buildTower(halfWidth, rows, columns), [halfWidth, rows, columns]);
  useEffect(
    () => () => {
      tower.solid.dispose();
      tower.lit.dispose();
    },
    [tower],
  );

  const start = useRef<number | null>(null);
  const clock = useCallback<Clock>(() => (start.current === null ? -1 : (performance.now() - start.current) / 1000), []);
  const [ready, setReady] = useState(false);
  const [flying, setFlying] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    if (!launch || !ready) return;
    start.current = performance.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the tags count from the moment the clock starts
    setFlying(true);
    const timers = soundsOf(flight, tiers).map(({ at, run }) => setTimeout(run, at * 1000));
    return () => {
      timers.forEach(clearTimeout);
      start.current = null;
      setFlying(false);
    };
  }, [launch, ready, flight, tiers]);

  const show: Show = { jumpers, tiers, seats, flight, clock };
  return (
    <div ref={labels} className="absolute inset-0 overflow-hidden" aria-hidden>
      <Canvas dpr={[1, 2]} camera={{ fov: FOV, near: 1, far: 80 }}>
        <LabelLayer value={labels}>
          <CameraRig {...show} halfWidth={halfWidth} calm={calm} />
          <hemisphereLight args={["#fff0de", "#6a4658", 1.7]} />
          <directionalLight position={[4, 6, 9]} color="#ffe2bd" intensity={1.7} />
          <mesh geometry={SKY}>
            <meshBasicMaterial vertexColors toneMapped={false} />
          </mesh>
          <mesh geometry={tower.solid}>
            <meshStandardMaterial vertexColors roughness={0.85} />
          </mesh>
          <mesh geometry={tower.lit}>
            <meshBasicMaterial vertexColors toneMapped={false} />
          </mesh>
          <Sofas show={show} rows={rows} width={columns * COLUMN + 0.1} />
          <Tayta key={flying ? "fly" : "wait"} show={show} x={-halfWidth + 1.1} />
          <Breaking show={show} rows={rows} columns={columns} />
          <WaterTanks flight={flight} half={halfWidth} clock={clock} hit={flight.stops.length > 2} calm={calm} />
          <Pigeons flight={flight} clock={clock} hit={flight.stops.length > 2} />
          <Specials tiers={tiers} seats={seats} flight={flight} clock={clock} calm={calm} />
          {tiers.includes("golden") && <Gold show={show} />}
          {jumpers.map((j, i) => (
            <Flyer key={j.id} show={show} index={i} done={doneIds?.includes(j.id) ?? false} />
          ))}
          {flying && jumpers.map((j, i) => seats[i] && <Tag key={j.id} jumper={j} seat={seats[i]} flight={flight} crowded={jumpers.length > 4} />)}
          <Ignition onReady={onReady} />
        </LabelLayer>
      </Canvas>
      <span className="sr-only">{jumpers.map((j) => `${j.name}: ${j.tier ? t(TIERS[j.tier].place) : t("nothing")}`).join(". ")}</span>
    </div>
  );
}
