"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  OctahedronGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from "three";
import { ARENA_HALF_HEIGHT, ARENA_HALF_WIDTH, zoneCenter, zoneOf } from "@/shared/arena";
import type { Furniture } from "@/shared/lobby";
import type { RunForItView } from "@/shared/types";
import { ZONE_COLORS, ZONE_LETTERS } from "../modes/zones";
import { Glow } from "./characters/effects";
import { ease } from "./characters/motion";
import { addFurniture } from "./room/furniture";
import { Kit, seeded } from "./room/kit";
import { DROP_BREAK_AT } from "./stage";
import type { LobbyController } from "./useLobbyController";

const GAP = 0.09;
const W = ARENA_HALF_WIDTH - GAP * 2;
const D = ARENA_HALF_HEIGHT - GAP * 2;
const THICK = 0.55;
const GRID = 5;
/** Seconds for the pieces to fly back up into a floor. */
const REBUILD = 0.9;
/** How far into the fall a rebuild starts from. */
const DEEP = 1.15;

/**
 * One zone, pre-cut into jagged pieces. It looks whole until the vertex shader pulls it apart,
 * so sixteen or more falling chunks still cost one draw call.
 */
function shatteredTile(seed: number): BufferGeometry {
  const random = seeded(seed);
  const xs: number[][] = [];
  const zs: number[][] = [];
  for (let i = 0; i <= GRID; i++) {
    xs.push([]);
    zs.push([]);
    for (let j = 0; j <= GRID; j++) {
      const wobble = (edge: boolean): number => (edge ? 0 : (random() - 0.5) * 0.62);
      xs[i].push(((i + wobble(i === 0 || i === GRID)) / GRID - 0.5) * W);
      zs[i].push(((j + wobble(j === 0 || j === GRID)) / GRID - 0.5) * D);
    }
  }
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const center: number[] = [];
  const chunk: number[] = [];
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const loop = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [xs[a][b], zs[a][b]]);
      const cx = loop.reduce((s, p) => s + p[0], 0) / 4;
      const cz = loop.reduce((s, p) => s + p[1], 0) / 4;
      const delay = random() * 0.28;
      const spin = (random() - 0.5) * 9;
      const put = (x: number, y: number, z: number, n: [number, number, number], shade: number): void => {
        position.push(x, y, z);
        normal.push(...n);
        // Sides take the plain border color from the corner of the picture.
        uv.push(shade === 1 ? x / W + 0.5 : 0.004, shade === 1 ? 0.5 - z / D : 0.004);
        color.push(shade, shade, shade);
        center.push(cx, -THICK / 2, cz);
        chunk.push(delay, spin);
      };
      for (const k of [0, 1, 2, 0, 2, 3]) put(loop[k][0], 0, loop[k][1], [0, 1, 0], 1);
      loop.forEach(([ax, az], k) => {
        const [bx, bz] = loop[(k + 1) % 4];
        const length = Math.hypot(bx - ax, bz - az);
        const n: [number, number, number] = [-(bz - az) / length, 0, (bx - ax) / length];
        const lowA = [cx + (ax - cx) * 0.8, cz + (az - cz) * 0.8];
        const lowB = [cx + (bx - cx) * 0.8, cz + (bz - cz) * 0.8];
        put(ax, 0, az, n, 0.62);
        put(lowA[0], -THICK, lowA[1], n, 0.3);
        put(lowB[0], -THICK, lowB[1], n, 0.3);
        put(ax, 0, az, n, 0.62);
        put(lowB[0], -THICK, lowB[1], n, 0.3);
        put(bx, 0, bz, n, 0.62);
      });
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(position, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new Float32BufferAttribute(color, 3));
  geo.setAttribute("aCenter", new Float32BufferAttribute(center, 3));
  geo.setAttribute("aChunk", new Float32BufferAttribute(chunk, 2));
  return geo;
}

const TILES = [11, 23, 37, 51].map(shatteredTile);

const PULL_APART = {
  head: `
    attribute vec3 aCenter;
    attribute vec2 aChunk;
    uniform float uFall;
    uniform float uShake;
    uniform float uClock;
    vec3 tumble(vec3 v, float a) {
      vec3 k = normalize(vec3(sin(aChunk.y * 3.1), 0.25, cos(aChunk.y * 2.3)));
      return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a));
    }
    #include <common>`,
  normal: `
    #include <beginnormal_vertex>
    float pieceAge = max(0.0, uFall - aChunk.x);
    objectNormal = tumble(objectNormal, pieceAge * aChunk.y);`,
  vertex: `
    vec3 transformed = tumble(position - aCenter, pieceAge * aChunk.y) * max(0.0, 1.0 - pieceAge * 0.45) + aCenter;
    transformed.xz += normalize(aCenter.xz + 0.01) * pieceAge * 0.7;
    transformed.y -= 11.0 * pieceAge * pieceAge;
    transformed.y += sin(uClock * 55.0 + aChunk.y * 7.0) * uShake * 0.07;
    transformed.x += cos(uClock * 47.0 + aChunk.x * 40.0) * uShake * 0.04;`,
};

/** Paints a zone: a bold border, a giant letter, and the answer once it is out. */
function paintZone(canvas: HTMLCanvasElement, zone: number, answer: string): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  const { width: w, height: h } = canvas;
  const { base, deep, pale } = ZONE_COLORS[zone];
  const font = getComputedStyle(document.body).fontFamily;
  g.fillStyle = deep;
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, h * 0.72);
  glow.addColorStop(0, pale);
  glow.addColorStop(0.55, base);
  glow.addColorStop(1, base);
  g.fillStyle = glow;
  g.beginPath();
  g.roundRect(16, 16, w - 32, h - 32, 46);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.75)";
  g.lineWidth = 7;
  g.beginPath();
  g.roundRect(34, 34, w - 68, h - 68, 34);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  if (!answer) {
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.font = `800 ${h * 0.52}px ${font}`;
    g.fillText(ZONE_LETTERS[zone], w / 2, h * 0.53);
    return;
  }
  // The letter becomes a badge, and the answer takes the floor.
  g.fillStyle = "rgba(255,255,255,0.95)";
  g.beginPath();
  g.arc(w / 2, 104, 50, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = deep;
  g.font = `800 74px ${font}`;
  g.fillText(ZONE_LETTERS[zone], w / 2, 109);

  let size = 104;
  let lines: string[] = [];
  for (; size > 36; size -= 6) {
    g.font = `800 ${size}px ${font}`;
    lines = [];
    for (const word of answer.split(" ")) {
      const last = lines[lines.length - 1];
      if (last !== undefined && g.measureText(`${last} ${word}`).width <= w - 100) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    if (lines.length <= 3 && lines.every((l) => g.measureText(l).width <= w - 100)) break;
  }
  const middle = h * 0.58;
  lines.forEach((line, i) => {
    const y = middle + (i - (lines.length - 1) / 2) * size * 1.02;
    g.strokeStyle = "rgba(20,10,16,0.85)";
    g.lineWidth = size * 0.2;
    g.strokeText(line, w / 2, y);
    g.fillStyle = "#ffffff";
    g.fillText(line, w / 2, y);
  });
}

function Zone({ zone, view, controller }: { zone: number; view: RunForItView; controller: LobbyController }) {
  const mesh = useRef<Mesh>(null);
  const material = useRef<MeshStandardMaterial>(null);
  const beam = useRef<Mesh>(null);
  const beamLight = useRef<MeshBasicMaterial>(null);
  const phase = useRef({ stage: "", round: 0, at: 0 });
  const fallen = useRef(false);
  const { x, y } = zoneCenter(zone);
  const answer = view.answers[zone] ?? "";
  const wrong = view.correct !== null && view.correct !== zone;
  const safe = view.correct === zone;

  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = Math.round((512 * D) / W);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  // Repainted only when the answer changes, twice a round.
  useEffect(() => {
    paintZone(texture.image as HTMLCanvasElement, zone, answer);
    // eslint-disable-next-line react-hooks/immutability -- three.js textures are uploaded again by flagging them
    texture.needsUpdate = true;
  }, [texture, zone, answer]);

  const uniforms = useRef({ uFall: { value: 0 }, uShake: { value: 0 }, uClock: { value: 0 } });
  const tint = useRef(new Color());

  useFrame(({ clock }, dt) => {
    const now = clock.elapsedTime;
    const p = phase.current;
    if (p.stage !== view.stage || p.round !== view.round) phase.current = { stage: view.stage, round: view.round, at: now };
    const age = now - phase.current.at;
    const u = uniforms.current;
    u.uClock.value = now;
    u.uShake.value = 0;
    let lift = 0;
    let glow = 0.22;
    let red = 0;

    if (view.stage === "drop" && wrong) {
      u.uShake.value = age < DROP_BREAK_AT ? 0.3 + (age / DROP_BREAK_AT) * 1.2 : 0;
      red = age < DROP_BREAK_AT ? 0.5 + Math.sin(age * 34) * 0.5 : 0.35;
      u.uFall.value = Math.max(0, age - DROP_BREAK_AT);
      fallen.current = true;
    } else if (view.stage === "results") {
      if (wrong) {
        u.uFall.value = 9;
        fallen.current = true;
      }
    } else if (fallen.current) {
      // The same fall played backwards: the pieces fly up and fit together again.
      const k = Math.min(1, age / REBUILD);
      u.uFall.value = DEEP * (1 - k) * (1 - k * 0.4);
      if (k >= 1) {
        u.uFall.value = 0;
        fallen.current = false;
      }
    } else u.uFall.value = 0;

    if (view.stage === "lock") {
      // Suspense: the light jumps from zone to zone.
      glow = Math.floor(age * 9) % 4 === [0, 1, 3, 2].indexOf(zone) ? 0.75 : 0.08;
      u.uShake.value = 0.12;
    } else if (safe) {
      lift = Math.sin(Math.min(1, age / 0.45) * Math.PI) * 0.35;
      glow = 0.5 + Math.sin(now * 6) * 0.15;
    } else if (view.stage === "run" || view.stage === "ready") {
      const me = controller.myPosRef.current;
      if (view.stage === "run" && zoneOf(me.x, me.y) === zone) glow = 0.48;
      if (view.stage === "run" && age < 0.4) lift = Math.sin((age / 0.4) * Math.PI) * 0.16;
    }
    if (mesh.current) {
      mesh.current.visible = u.uFall.value < 2.2;
      mesh.current.position.y = lift;
    }
    if (material.current) {
      material.current.emissiveIntensity = ease(material.current.emissiveIntensity, glow, dt, view.stage === "lock" ? 40 : 12);
      material.current.color.lerp(tint.current.setRGB(1, 1 - red * 0.75, 1 - red * 0.75), 1 - Math.exp(-30 * dt));
    }
    if (beam.current && beamLight.current) {
      const on = safe ? 0.55 + Math.sin(now * 5) * 0.12 : 0;
      beamLight.current.opacity = ease(beamLight.current.opacity, on, dt, 7);
      beam.current.visible = beamLight.current.opacity > 0.01;
    }
  });

  return (
    <group position={[x, 0, y]}>
      <mesh ref={mesh} geometry={TILES[zone]} frustumCulled={false}>
        <meshStandardMaterial
          ref={material}
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.22}
          vertexColors
          roughness={0.55}
          onBeforeCompile={(shader) => {
            Object.assign(shader.uniforms, uniforms.current);
            shader.vertexShader = shader.vertexShader
              .replace("#include <common>", PULL_APART.head)
              .replace("#include <beginnormal_vertex>", PULL_APART.normal)
              .replace("#include <begin_vertex>", PULL_APART.vertex);
          }}
        />
      </mesh>
      <mesh ref={beam} geometry={BEAM} position={[0, 1.7, 0]} visible={false}>
        <meshBasicMaterial
          ref={beamLight}
          color={ZONE_COLORS[zone].pale}
          vertexColors
          transparent
          opacity={0}
          side={2}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/** Open box of light, bright at the floor and gone at the top. */
const BEAM = (() => {
  const geo = new CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 3.4, 4, 1, true).rotateY(Math.PI / 4).scale(W, 1, D);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const c = pos.getY(i) < 0 ? 0.75 : 0;
    colors.push(c, c, c);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
})();

/** The rest of the lounge, blown away and drifting around the arena. */
const ADRIFT = (() => {
  const solid = new Kit();
  const lit = new Kit();
  const pieces: { item: Furniture; at: [number, number, number]; turn: [number, number, number] }[] = [
    { item: { kind: "bookshelf", x: 0, y: 0, halfW: 1.1, halfH: 0.4 }, at: [-7.4, -3, -6], turn: [0.25, 0.5, -0.3] },
    { item: { kind: "armchair", x: 0.01, y: 0, halfW: 0.6, halfH: 0.6 }, at: [2.9, -4.2, 7.2], turn: [-0.3, 0.9, 0.35] },
    { item: { kind: "sofa", x: -1, y: 0, halfW: 0.7, halfH: 1.8 }, at: [8, -3, 1], turn: [0.3, 0.3, 0.25] },
    { item: { kind: "lamp", x: 0, y: 0, halfW: 0.25, halfH: 0.25 }, at: [-2.4, -5, -9.2], turn: [0.3, 0, 0.5] },
    { item: { kind: "tv", x: 0, y: 0, halfW: 1.5, halfH: 0.55 }, at: [7.8, -4, -7], turn: [0.2, -0.5, 0.25] },
    { item: { kind: "plant", x: 1, y: 1, halfW: 0.45, halfH: 0.45 }, at: [2.8, -5, -9.4], turn: [-0.3, 0, -0.4] },
    { item: { kind: "plant", x: -1, y: 1, halfW: 0.45, halfH: 0.45 }, at: [-6.8, -3, 5.5], turn: [0.4, 0, 0.4] },
    { item: { kind: "armchair", x: -0.01, y: 0, halfW: 0.6, halfH: 0.6 }, at: [-8.6, -3, 0.5], turn: [0.3, 0.3, -0.4] },
  ];
  for (const { item, at, turn } of pieces) {
    // Pieces place themselves by x and y, so cancel that out first.
    const undo: [number, number, number] = [-item.x, 0, -item.y];
    solid.within({ at, turn }, () =>
      solid.within({ at: undo }, () => lit.within({ at, turn }, () => lit.within({ at: undo }, () => addFurniture(solid, lit, item)))),
    );
  }
  return { solid: solid.build(), lit: lit.build() };
})();

const SPARK = new OctahedronGeometry(1);
const SPARKS = 44;
const matrix = new Matrix4();
const place = new Vector3();
const size = new Vector3();
const still = new Quaternion();

/** The pit below: a glowing hearth, rising sparks and drifting furniture. */
function Pit({ view }: { view: RunForItView }) {
  const lava = useRef<MeshBasicMaterial>(null);
  const core = useRef<MeshBasicMaterial>(null);
  const sparks = useRef<InstancedMesh>(null);
  const drift = useRef<Group>(null);
  const phase = useRef({ stage: "", at: 0 });
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (phase.current.stage !== view.stage) phase.current = { stage: view.stage, at: t };
    // Flares up when something lands in it.
    const since = view.stage === "drop" ? t - phase.current.at - DROP_BREAK_AT - 1.1 : -1;
    const flare = since > 0 ? Math.exp(-since * 2.2) * 0.8 : 0;
    if (lava.current) lava.current.opacity = Math.min(1, 0.6 + Math.sin(t * 1.3) * 0.08 + flare);
    if (core.current) core.current.opacity = Math.min(1, 0.5 + Math.sin(t * 2.1) * 0.12 + flare);
    if (drift.current) {
      drift.current.position.y = Math.sin(t * 0.6) * 0.3;
      drift.current.rotation.z = Math.sin(t * 0.35) * 0.02;
    }
    const s = sparks.current;
    if (!s) return;
    for (let i = 0; i < SPARKS; i++) {
      const life = (t * (0.07 + (i % 5) * 0.018) * (1 + flare) + i * 0.137) % 1;
      place.set(Math.sin(i * 12.9) * 9 + Math.sin(t * 0.7 + i) * 0.5, -12 + life * 15, Math.cos(i * 7.7) * 9 - (1 - life) * 6);
      s.setMatrixAt(i, matrix.compose(place, still, size.setScalar(0.07 * Math.sin(life * Math.PI))));
    }
    s.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      {/* Pushed back so that, seen from the tilted camera, it sits right under the arena. */}
      <Glow flat color="#ff5a1f" size={17} position={[0, -13, -9]} materialRef={lava} />
      <Glow flat color="#ffb52e" size={8} position={[0, -12.9, -9]} materialRef={core} />
      <instancedMesh ref={sparks} args={[SPARK, undefined, SPARKS]} frustumCulled={false}>
        <meshBasicMaterial color="#ffb14a" toneMapped={false} />
      </instancedMesh>
      <group ref={drift}>
        <mesh geometry={ADRIFT.solid}>
          <meshStandardMaterial vertexColors roughness={0.85} emissive="#ff6a2a" emissiveIntensity={0.06} />
        </mesh>
        <mesh geometry={ADRIFT.lit}>
          <meshBasicMaterial vertexColors side={2} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Four floating answers over a very hot fireplace. */
export default function Arena({ view, controller }: { view: RunForItView; controller: LobbyController }) {
  return (
    <group>
      <Pit view={view} />
      {[0, 1, 2, 3].map((zone) => (
        <Zone key={zone} zone={zone} view={view} controller={controller} />
      ))}
    </group>
  );
}
