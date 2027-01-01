"use client";

// What makes a rare answer look rare. Everything follows from the clock of the launch, so nothing can drift apart.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, Object3D, PlaneGeometry, RingGeometry, SphereGeometry, type Group, type InstancedMesh, type Mesh, type MeshBasicMaterial, type ShaderMaterial } from "three";
import { ADD_LIGHT } from "@/components/lobby/characters/effects";
import { seeded } from "@/components/lobby/room/kit";
import { AIR, floorOf, type Flight, type RareTier } from "@/shared/throughTheRoof";
import { FLOOR_Y, momentOf, smooth, type Moment, type Seat } from "./flight";
import { BACK, LID, PIGEON, tankLids } from "./tower";

type Clock = () => number;
type SpecialTier = "rare" | "ultra" | "golden";
export const isSpecial = (tier: RareTier | null): tier is SpecialTier => tier === "rare" || tier === "ultra" || tier === "golden";

const LOOKS: Record<SpecialTier, { colors: [string, string]; rays: string; size: number; coils: number }> = {
  rare: { colors: ["#7fe9ff", "#ffffff"], rays: "#4fd0e8", size: 2.1, coils: 1 },
  ultra: { colors: ["#d9b8ff", "#8ff0ff"], rays: "#b98cff", size: 2.7, coils: 2 },
  golden: { colors: ["#ffd76a", "#fff4c8"], rays: "#ffc23d", size: 3.4, coils: 2 },
};

const helper = new Object3D();
const HIDDEN = 0.0001;

const TRAIL = 46;
const DOT = new IcosahedronGeometry(0.1, 1);

/** A comet's tail: every spark is where the flyer was a moment ago, so it bends with the flight by itself. */
function Trail({ flight, tier, seat, index, clock }: { flight: Flight; tier: SpecialTier; seat: Seat; index: number; clock: Clock }) {
  const mesh = useRef<InstancedMesh>(null);
  const past = useRef<Moment>({ y: 0, flip: 0, stretch: 1, turn: 0, tilt: 0, pose: "idle" });
  const { colors, coils } = LOOKS[tier];
  const paint = useMemo(() => colors.map((c) => new Color(c)), [colors]);
  useFrame(() => {
    if (!mesh.current) return;
    const t = clock();
    const start = flight.stops[0].burstAt;
    const landed = flight.stops[floorOf(tier)].burstAt + (tier === "golden" ? 0.9 : AIR[floorOf(tier)]);
    for (let i = 0; i < TRAIL; i++) {
      const then = t - i * 0.013;
      const on = then > start + 0.05 && then < landed;
      const age = i / TRAIL;
      if (on) {
        const { y } = momentOf(flight, tier, seat, then, index, "idle", past.current);
        const coil = i % coils;
        const a = then * 13 + coil * Math.PI;
        const wide = i % 3 === 0 ? 0.12 : 0.3 + age * 0.35;
        helper.position.set(seat.x + Math.cos(a) * wide, y + 0.65, seat.z - 0.25 + Math.sin(a) * wide * 0.7);
        helper.scale.setScalar((i % 3 === 0 ? 2.6 : 1.1) * (1 - age) ** 1.3);
      } else helper.scale.setScalar(HIDDEN);
      helper.updateMatrix();
      mesh.current.setMatrixAt(i, helper.matrix);
      mesh.current.setColorAt(i, paint[i % 3 === 0 ? 0 : (i + (i % coils)) % 2]);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[DOT, undefined, TRAIL]} frustumCulled={false} renderOrder={2}>
      <meshBasicMaterial transparent opacity={0.45} {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}

/** Long thin triangles around a middle, bright inside and gone at their ends. */
const RAYS = (() => {
  const count = 14;
  const positions: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const half = i % 2 ? 0.09 : 0.15;
    const long = i % 2 ? 0.78 : 1;
    positions.push(0, 0, 0, Math.cos(a - half) * long, Math.sin(a - half) * long, 0, Math.cos(a + half) * long, Math.sin(a + half) * long, 0);
    colors.push(0.8, 0.8, 0.8, 0, 0, 0, 0, 0, 0);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
})();
const WAVE = new RingGeometry(0.86, 1, 56);

/** Light that opens behind somebody at the top of their flight, and a ring that runs out where they came through. */
function Halo({ flight, tier, seat, index, clock, calm }: { flight: Flight; tier: SpecialTier; seat: Seat; index: number; clock: Clock; calm: boolean }) {
  const rays = useRef<Mesh>(null);
  const waves = useRef<(Mesh | null)[]>([]);
  const now = useRef<Moment>({ y: 0, flip: 0, stretch: 1, turn: 0, tilt: 0, pose: "idle" });
  const { size, rays: color, colors } = LOOKS[tier];
  const floor = floorOf(tier);
  useFrame(() => {
    const t = clock();
    const since = t - flight.stops[floor].burstAt;
    if (rays.current) {
      rays.current.visible = since > 0;
      if (since > 0) {
        const { y } = momentOf(flight, tier, seat, t, index, "idle", now.current);
        const open = smooth(since / 0.5);
        const settled = smooth((since - AIR[floor]) / 0.8);
        rays.current.position.set(seat.x, y + 0.75, seat.z - 0.9);
        rays.current.rotation.z = calm ? 0 : since * 0.55;
        rays.current.scale.setScalar(size * open * (1 - settled * 0.18) * (1 + Math.sin(since * 3) * 0.03));
        (rays.current.material as MeshBasicMaterial).opacity = 0.6 - settled * 0.22;
      }
    }
    waves.current.forEach((wave, i) => {
      if (!wave) return;
      // One on the way in, one when they land.
      const at = since - (i === 0 ? 0 : AIR[floor]);
      const k = at / 0.75;
      wave.visible = k > 0 && k < 1 && !calm;
      if (!wave.visible) return;
      wave.scale.setScalar(0.3 + (1 - (1 - k) ** 3) * (i === 0 ? 2.6 : 1.9));
      (wave.material as MeshBasicMaterial).opacity = (1 - k) ** 1.5;
    });
  });
  return (
    <>
      <mesh ref={rays} geometry={RAYS} visible={false} renderOrder={1}>
        <meshBasicMaterial color={color} vertexColors transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={i} ref={(m) => void (waves.current[i] = m)} geometry={WAVE} visible={false} position={[seat.x, FLOOR_Y[floor] + (floor === 4 ? 0.9 : 0.12), seat.z]} rotation={[floor === 4 ? 0 : -Math.PI / 2 + 0.12, 0, 0]} renderOrder={2}>
          <meshBasicMaterial color={colors[i]} transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

const DROPS = 54;
const DROP = new SphereGeometry(0.075, 8, 6);

/** Whoever lands on the roof lands hard: the lids of the water tanks come off, and it rains. */
export function WaterTanks({ flight, half, clock, hit, calm }: { flight: Flight; half: number; clock: Clock; hit: boolean; calm: boolean }) {
  const lids = useRef<(Mesh | null)[]>([]);
  const water = useRef<InstancedMesh>(null);
  const spots = useMemo(() => tankLids(half), [half]);
  const throws = useMemo(() => {
    const random = seeded(31);
    return Array.from({ length: DROPS }, (_, i) => ({ delay: (Math.floor(i / 2) / (DROPS / 2)) * 1.1, x: (random() - 0.5) * 2.1, y: 3.6 + random() * 1.6, z: random() * 1.1, size: 0.7 + random() * 0.9 }));
  }, []);
  const burst = hit ? flight.stops[2].burstAt : Infinity;
  useFrame(() => {
    const t = clock();
    lids.current.forEach((lid, i) => {
      if (!lid) return;
      const [x, y, z] = spots[i];
      const since = t - burst - 0.12 - i * 0.14;
      if (since <= 0) {
        lid.position.set(x, y, z);
        lid.rotation.set(0, 0, 0);
        return;
      }
      // Up, over, and down on the roof behind.
      const side = i === 0 ? 1 : -1;
      const fall = Math.min(since, 1.35);
      lid.position.set(x + side * fall * 0.75, Math.max(FLOOR_Y[2] + 0.05, y + 5.4 * fall - 7.2 * fall * fall), z + fall * 0.75);
      lid.rotation.set(fall * 5, 0, side * fall * 7);
      if (since >= 1.35) lid.rotation.set(0.1, 0, side * 0.12);
    });
    if (!water.current) return;
    throws.forEach((d, i) => {
      const [x, y, z] = spots[i % 2];
      const since = t - burst - 0.16 - (i % 2) * 0.14 - d.delay;
      const on = since > 0 && since < 1.25 && !calm;
      helper.position.set(x + d.x * since, y + d.y * since - 5.6 * since * since, z + d.z * since);
      helper.rotation.set(0, 0, 0);
      const size = on ? d.size * Math.min(1, since * 12, (1.25 - since) * 4) : HIDDEN;
      helper.scale.set(size, size * (1 + Math.min(1.2, Math.abs(d.y - 11.2 * since) * 0.16)), size);
      helper.updateMatrix();
      water.current?.setMatrixAt(i, helper.matrix);
    });
    water.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {spots.map((_, i) => (
        <mesh key={i} ref={(m) => void (lids.current[i] = m)} geometry={LID}>
          <meshStandardMaterial vertexColors roughness={0.6} />
        </mesh>
      ))}
      {hit && (
        <instancedMesh ref={water} args={[DROP, undefined, DROPS]} frustumCulled={false}>
          <meshStandardMaterial color="#8fe0ff" emissive="#2a8fc4" emissiveIntensity={0.55} roughness={0.15} />
        </instancedMesh>
      )}
    </>
  );
}

/** They sit on the edge until somebody comes through the floor. */
export function Pigeons({ flight, clock, hit }: { flight: Flight; clock: Clock; hit: boolean }) {
  const birds = useRef<(Group | null)[]>([]);
  const burst = hit ? flight.stops[2].burstAt : Infinity;
  useFrame(({ clock: r3f }) => {
    const t = clock();
    birds.current.forEach((bird, i) => {
      if (!bird) return;
      const home = [-0.75, -0.3, 0.25, 0.9][i];
      const since = Math.max(0, t - burst + 0.05 - i * 0.06);
      const side = i % 2 ? 1 : -1;
      // Nervous little steps until then.
      const nod = since > 0 ? 0 : Math.max(0, Math.sin(r3f.elapsedTime * 2.2 + i * 1.9)) ** 8;
      const flap = since > 0 ? Math.sin(since * 34 + i) : 0;
      bird.position.set(home + side * since * (1.5 + i * 0.35), FLOOR_Y[2] + 0.55 + since * (2.1 + i * 0.4) + flap * 0.05, BACK - 0.02 - since * 0.9);
      bird.rotation.set(0, side < 0 ? Math.PI : 0, nod * -0.3 + (since > 0 ? 0.5 : 0));
      bird.scale.set(1, 1 + flap * 0.35, 1 + Math.abs(flap) * 0.5);
      bird.visible = since < 2.6;
    });
  });
  return [0, 1, 2, 3].map((i) => (
    <group key={i} ref={(g) => void (birds.current[i] = g)}>
      <mesh geometry={PIGEON}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </mesh>
    </group>
  ));
}

const PUFFS = 22;
const PUFF = new SphereGeometry(0.34, 12, 9);

/** The cloud opens like water when somebody shoots out of it, and gives when they come back down. */
function CloudBurst({ flight, seat, clock }: { flight: Flight; seat: Seat; clock: Clock }) {
  const mesh = useRef<InstancedMesh>(null);
  useFrame(() => {
    if (!mesh.current) return;
    const t = clock() - flight.stops[3].burstAt;
    for (let i = 0; i < PUFFS; i++) {
      const second = i % 3 === 2;
      const since = t - (second ? AIR[3] : 0);
      const life = second ? 0.9 : 1.5;
      const k = since / life;
      const a = (i / PUFFS) * Math.PI * 2 + (i % 2) * 0.4;
      const out = 0.35 + (1 - (1 - Math.min(1, Math.max(0, k))) ** 3) * (second ? 1.1 : 1.9);
      helper.position.set(seat.x + Math.cos(a) * out, FLOOR_Y[3] + 0.05 + (second ? 0.35 : 1.5) * Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * (0.6 + (i % 4) * 0.25), seat.z + Math.sin(a) * out * 0.7);
      helper.scale.setScalar(k > 0 && k < 1 ? (0.6 + (i % 3) * 0.3) * Math.sin(Math.sqrt(k) * Math.PI) : HIDDEN);
      helper.updateMatrix();
      mesh.current.setMatrixAt(i, helper.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[PUFF, undefined, PUFFS]} frustumCulled={false}>
      <meshStandardMaterial color="#ffffff" emissive="#b79cf0" emissiveIntensity={0.25} roughness={1} />
    </instancedMesh>
  );
}

const SHEET = new PlaneGeometry(30, 7.5, 1, 1);
const northernLights = {
  uniforms: { time: { value: 0 }, on: { value: 0 } },
  vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  // Three curtains of light that wander, brightest at their lower hem.
  fragmentShader: `
    varying vec2 at; uniform float time; uniform float on;
    void main() {
      vec3 light = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        float n = float(i);
        float x = at.x * 6.0 + n * 2.1;
        float hem = 0.16 + n * 0.13 + 0.09 * sin(x * 1.3 + time * (0.55 + n * 0.2)) + 0.05 * sin(x * 3.1 - time * 0.8);
        float up = at.y - hem;
        float folds = 0.6 + 0.4 * sin(x * 7.0 + 2.5 * sin(x * 1.7 + time * 0.6) + time);
        float glow = smoothstep(0.0, 0.05, up) * exp(-up * (4.6 - n)) * folds;
        light += glow * mix(vec3(0.25, 1.0, 0.75), vec3(0.72, 0.4, 1.0), clamp(up * 2.4 + n * 0.25, 0.0, 1.0));
      }
      float sides = smoothstep(0.0, 0.16, at.x) * smoothstep(1.0, 0.84, at.x) * smoothstep(1.0, 0.55, at.y);
      gl_FragColor = vec4(light * sides * on * 0.75, 1.0);
    }`,
};

/** Northern lights over the clouds, for ultra rare only. */
function Aurora({ flight, clock }: { flight: Flight; clock: Clock }) {
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ time: { value: 0 }, on: { value: 0 } }), []);
  useFrame(({ clock: r3f }) => {
    if (!material.current) return;
    material.current.uniforms.time.value = r3f.elapsedTime;
    material.current.uniforms.on.value = smooth((clock() - flight.stops[3].burstAt + 0.25) / 1);
  });
  return (
    <mesh geometry={SHEET} position={[0, FLOOR_Y[3] + 4.1, -10.5]} renderOrder={1}>
      <shaderMaterial ref={material} vertexShader={northernLights.vertexShader} fragmentShader={northernLights.fragmentShader} uniforms={uniforms} transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

const STREAK = (() => {
  const geo = new PlaneGeometry(2.4, 0.05, 6, 1);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const k = ((pos.getX(i) + 1.2) / 2.4) ** 2.5;
    colors.push(k, k, k);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
})();

/** Shooting stars, one after another. */
function ShootingStars({ flight, floor, clock }: { flight: Flight; floor: number; clock: Clock }) {
  const stars = useRef<(Mesh | null)[]>([]);
  useFrame(() => {
    const t = clock() - flight.stops[floor].burstAt - 0.3;
    stars.current.forEach((star, i) => {
      if (!star) return;
      const k = ((t - i * 0.42) % 2.4) / 0.7;
      star.visible = t > i * 0.42 && k > 0 && k < 1;
      const from = [-5, 1.5, -2, 4][i];
      star.position.set(from + k * 5, FLOOR_Y[floor] + 5.2 - (i % 3) * 0.7 - k * 2.1, -8.5);
      star.scale.y = Math.sin(k * Math.PI) * 1.6;
    });
  });
  return [0, 1, 2, 3].map((i) => (
    <mesh key={i} ref={(m) => void (stars.current[i] = m)} geometry={STREAK} rotation={[0, 0, -0.4]} visible={false} renderOrder={1}>
      <meshBasicMaterial color="#e8f4ff" vertexColors transparent {...ADD_LIGHT} depthWrite={false} toneMapped={false} />
    </mesh>
  ));
}

/** Everything around the flyers with a rare, ultra rare or golden answer. */
export default function Specials({ tiers, seats, flight, clock, calm }: { tiers: readonly (RareTier | null)[]; seats: readonly Seat[]; flight: Flight; clock: Clock; calm: boolean }) {
  const special = tiers.flatMap((tier, index) => (isSpecial(tier) && seats[index] ? [{ tier, index, seat: seats[index] }] : []));
  return (
    <>
      {special.map(({ tier, index, seat }) => (
        <group key={index}>
          {!calm && <Trail flight={flight} tier={tier} seat={seat} index={index} clock={clock} />}
          <Halo flight={flight} tier={tier} seat={seat} index={index} clock={clock} calm={calm} />
          {tier === "ultra" && !calm && <CloudBurst flight={flight} seat={seat} clock={clock} />}
        </group>
      ))}
      {tiers.includes("ultra") && <Aurora flight={flight} clock={clock} />}
      {!calm && tiers.includes("ultra") && <ShootingStars flight={flight} floor={3} clock={clock} />}
      {!calm && tiers.includes("golden") && <ShootingStars flight={flight} floor={4} clock={clock} />}
    </>
  );
}
