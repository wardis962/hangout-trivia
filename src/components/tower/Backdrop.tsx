"use client";

// Everything behind the tower: a sunset over the city, then clouds, stars, the moon and northern lights.
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Object3D, PlaneGeometry, ShaderMaterial, Vector2, type BufferGeometry, type InstancedMesh, type MeshBasicMaterial } from "three";
import { Kit, seeded } from "@/components/lobby/room/kit";
import { FLOOR } from "@/shared/tower";
import { Sprites } from "./sprites";
import { BASE_Y, YAW, smooth } from "./timing";

/** What the camera looks at right now. */
export interface Lift {
  /** The smoothed top of the tower. */
  y: number;
  /** In floors. */
  floors: number;
  /** How much of the world fits on the screen. */
  tall: number;
  wide: number;
}

/** Colors from high up to the horizon, and the floor where they are reached. */
const SKIES: { at: number; colors: [string, string, string]; light: string; fill: string; ground: string }[] = [
  { at: 0, colors: ["#2c2a68", "#a24e7c", "#ffb169"], light: "#ffd2a0", fill: "#ffd9c4", ground: "#6a4468" },
  { at: 9, colors: ["#171a52", "#5b3c8c", "#f0806c"], light: "#ffc0a0", fill: "#e9c8e6", ground: "#4d3b74" },
  { at: 18, colors: ["#090d34", "#1f2468", "#7355a8"], light: "#cfd2ff", fill: "#b9c2ff", ground: "#39407e" },
  { at: 30, colors: ["#040618", "#0a1140", "#2b3f86"], light: "#c8dcff", fill: "#a4bdf6", ground: "#2b3a78" },
];

export interface Mood {
  sky: [Color, Color, Color];
  light: Color;
  fill: Color;
  ground: Color;
}

export const newMood = (): Mood => ({ sky: [new Color(), new Color(), new Color()], light: new Color(), fill: new Color(), ground: new Color() });

const other = new Color();
/** The colors of this height. */
export function moodAt(floors: number, out: Mood): Mood {
  let i = 0;
  while (i < SKIES.length - 2 && SKIES[i + 1].at < floors) i++;
  const a = SKIES[i];
  const b = SKIES[i + 1];
  const k = Math.min(1, Math.max(0, (floors - a.at) / (b.at - a.at)));
  out.sky.forEach((c, n) => c.set(a.colors[n]).lerp(other.set(b.colors[n]), k));
  out.light.set(a.light).lerp(other.set(b.light), k);
  out.fill.set(a.fill).lerp(other.set(b.fill), k);
  out.ground.set(a.ground).lerp(other.set(b.ground), k);
  return out;
}

const SKY_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uHigh, uMiddle, uLow;
  uniform float uTime, uFloors, uHorizon;
  uniform vec2 uScreen;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float stars(vec2 p, float size, float share) {
    vec2 cell = floor(p * size), at = fract(p * size) - 0.5;
    float h = hash(cell);
    vec2 off = (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.7;
    float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + h * 3.0) + h * 60.0);
    return step(1.0 - share, h) * smoothstep(0.11, 0.0, length(at - off)) * twinkle;
  }
  void main() {
    // Square units, so the moon is round on every screen.
    vec2 p = (vUv - 0.5) * uScreen / uScreen.y;
    float y = vUv.y - uHorizon;
    vec3 c = mix(uLow, uMiddle, smoothstep(-0.02, 0.3, y));
    c = mix(c, uHigh, smoothstep(0.2, 0.75, y));
    float day = 1.0 - smoothstep(4.0, 15.0, uFloors);
    vec2 sun = p - vec2(-0.16, uHorizon - 0.5 + 0.06);
    c += day * (vec3(1.0, 0.55, 0.25) * exp(-length(sun * vec2(1.0, 1.5)) * 4.2) * 0.75 + vec3(1.0, 0.8, 0.5) * smoothstep(0.062, 0.054, length(sun)) * 0.9);
    // Long thin clouds that catch the last light.
    float streak = noise(vec2(p.x * 2.4 + uTime * 0.006, (y - uFloors * 0.01) * 17.0)) * noise(vec2(p.x * 5.0 - uTime * 0.01, y * 30.0 + 9.0));
    c += (uLow * 0.55 + vec3(0.05)) * smoothstep(0.28, 0.6, streak) * smoothstep(0.02, 0.14, y) * smoothstep(0.62, 0.3, y) * (0.35 + 0.65 * day);
    float night = smoothstep(3.0, 19.0, uFloors);
    vec2 drift = p + vec2(uTime * 0.0006, -uFloors * 0.006);
    float band = smoothstep(0.3, 0.0, abs(dot(drift, normalize(vec2(0.55, 1.0))) - 0.1)) * noise(drift * 4.0) * (0.5 + noise(drift * 11.0));
    c += night * smoothstep(0.0, 0.35, y) * (stars(drift, 15.0, 0.16) + stars(drift + 4.0, 32.0, 0.13) * 0.7 + stars(drift + 9.0, 64.0, 0.1 + band * 0.25) * 0.45) * vec3(0.95, 0.97, 1.1);
    c += night * band * vec3(0.16, 0.14, 0.34) * smoothstep(8.0, 26.0, uFloors);
    // The moon comes up behind the clouds.
    float up = smoothstep(7.0, 22.0, uFloors);
    vec2 moon = p - vec2(0.13, mix(-0.1, 0.27, up));
    float r = length(moon);
    float face = smoothstep(0.066, 0.063, r);
    float spots = noise(moon * 32.0) * 0.16 + noise(moon * 70.0) * 0.08;
    c = mix(c, vec3(1.0, 0.96, 0.86) * (1.02 - spots - 0.25 * smoothstep(0.0, 0.066, r)), face * up);
    c += up * vec3(0.55, 0.6, 0.95) * (exp(-max(0.0, r - 0.06) * 13.0) * 0.5 + exp(-r * 3.5) * 0.13) * (1.0 - face);
    // Northern lights, far above the clouds.
    float north = smoothstep(21.0, 32.0, uFloors);
    if (north > 0.0) {
      for (int i = 0; i < 2; i++) {
        float n = float(i);
        float line = 0.16 + n * 0.13 + 0.07 * sin(p.x * 5.0 + uTime * 0.18 + n * 2.0) + 0.04 * sin(p.x * 11.0 - uTime * 0.13);
        float d = p.y - line;
        float folds = 0.45 + 0.55 * noise(vec2(p.x * 22.0 + uTime * 0.25 + n * 7.0, n));
        float curtain = smoothstep(-0.012, 0.02, d) * exp(-max(0.0, d) * 7.5) * folds;
        c += north * curtain * mix(vec3(0.1, 0.85, 0.55), vec3(0.5, 0.3, 0.95), clamp(d * 5.0 + n * 0.25, 0.0, 1.0)) * 0.6;
      }
    }
    // Without this, long fades show stripes.
    c += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 190.0;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

function Sky({ lift, mood }: { lift: RefObject<Lift>; mood: Mood }) {
  const quad = useMemo(() => new PlaneGeometry(2, 2), []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",
        fragmentShader: SKY_FRAGMENT,
        uniforms: {
          uHigh: { value: mood.sky[0] },
          uMiddle: { value: mood.sky[1] },
          uLow: { value: mood.sky[2] },
          uTime: { value: 0 },
          uFloors: { value: 0 },
          uHorizon: { value: 0.5 },
          uScreen: { value: new Vector2(1, 1) },
        },
        depthTest: false,
        depthWrite: false,
      }),
    [mood],
  );
  useEffect(
    () => () => {
      quad.dispose();
      material.dispose();
    },
    [quad, material],
  );
  const ref = useRef<ShaderMaterial>(null);
  useFrame(({ clock, size }) => {
    const u = ref.current?.uniforms;
    if (!u) return;
    u.uTime.value = clock.elapsedTime;
    u.uFloors.value = lift.current.floors;
    u.uHorizon.value = Math.max(-0.25, 0.5 - lift.current.floors * 0.017);
    (u.uScreen.value as Vector2).set(size.width, size.height);
  });
  return (
    <mesh geometry={quad} frustumCulled={false} renderOrder={-100}>
      <primitive object={material} ref={ref} attach="material" />
    </mesh>
  );
}

const HOUSES = ["#e3d2b0", "#d6c19c", "#cbb592", "#e9dcc0"];

/** Hills full of square stone houses, paler the further away. */
const CITY = (() => {
  const k = new Kit();
  const lit = new Kit();
  const random = seeded(21);
  const haze = [new Color("#3b2a5c"), new Color("#6d4474"), new Color("#b06c7c")];
  const c = new Color();
  const LAYERS = [
    { z: -13, top: 1.4, swing: 1.5, size: 1, mist: 0.55, rows: 6, half: 24 },
    { z: -24, top: 4.6, swing: 2.1, size: 1.25, mist: 0.7, rows: 5, half: 34 },
    { z: -38, top: 9.4, swing: 2.8, size: 1.6, mist: 0.84, rows: 4, half: 46 },
  ];
  LAYERS.forEach(({ z, top, swing, size, mist, rows, half }, layer) => {
    const hill = (x: number): number => top + Math.sin(x * 0.13 + layer * 1.9) * swing + Math.sin(x * 0.31 + layer) * swing * 0.3;
    for (let row = 0; row < rows; row++) {
      for (let x = -half; x < half; ) {
        const w = (1 + random() * 1.3) * size;
        const h = (0.9 + random() * 1.5) * size;
        const roof = hill(x + w / 2) - row * 1.35 * size + random() * 0.7;
        const at = z + row * 0.9 * size;
        const dusk = 0.5 + random() * 0.18;
        c.set(HOUSES[Math.floor(random() * 4)]).multiplyScalar(dusk).lerp(haze[layer], mist);
        const wall = `#${c.getHexString()}`;
        k.box([w, h + 3, size], { at: [x + w / 2, roof - (h + 3) / 2, at], color: wall, top: `#${c.multiplyScalar(1.22).getHexString()}` });
        // A little room or a tank on the roof.
        if (random() < 0.5) k.box([w * 0.3, 0.32 * size, 0.4], { at: [x + w * (0.25 + random() * 0.5), roof + 0.16 * size, at], color: wall });
        for (let wy = roof - 0.35 * size; wy > roof - h; wy -= 0.48 * size) {
          for (let wx = 0.24 * size; wx < w - 0.16; wx += 0.4 * size) {
            if (random() > 0.42) continue;
            lit.box([0.11 * size, 0.18 * size, 0.01], { at: [x + wx, wy, at + size / 2 + 0.01], color: `#${c.set(random() < 0.7 ? "#ffc36b" : "#ffe6b0").lerp(haze[layer], mist * 0.25).getHexString()}` });
          }
        }
        x += w + random() * 0.25;
      }
    }
  });
  // The old columns on the second hill.
  const old = `#${c.set("#f0dcb4").multiplyScalar(0.75).lerp(haze[1], 0.45).getHexString()}`;
  for (const [x, h] of [[6.4, 2.1], [7.15, 2.1], [7.9, 2.1], [8.9, 1.2]]) {
    k.tube(0.15, 0.17, h, { at: [x, 6.6 + h / 2, -23], color: old }, 10);
    k.box([0.44, 0.13, 0.44], { at: [x, 6.6 + h, -23], color: old });
  }
  k.box([2, 0.24, 0.42], { at: [7.15, 8.84, -23], color: old });
  k.box([4.6, 0.6, 2], { at: [7.6, 6.4, -23], color: old });
  return { solid: k.build(), lit: lit.build() };
})();

/** The round terrace the tower starts from. */
const TERRACE = (() => {
  const k = new Kit();
  const lit = new Kit();
  const R = 5.6;
  const stone = "#cfb994";
  k.spin([[R + 0.5, -7], [R + 0.1, -0.55], [R + 0.22, -0.5], [R + 0.22, -0.12], [R, -0.02], [0, 0]], { color: "#54405c", top: stone }, 72);
  for (const [r, w, color] of [[1.95, 0.05, "#b88a4a"], [3.1, 0.03, "#a88f6c"], [4.5, 0.09, "#b88a4a"], [4.72, 0.03, "#8c7458"]] as const) k.ring(r, w, { at: [0, 0.004, 0], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 0.12], color }, 72);
  // Paving that runs outward.
  for (let i = 0; i < 36; i++) k.within({ turn: [0, (i / 36) * Math.PI * 2, 0] }, () => k.floorRect(0.02, 2.5, 0, { at: [0, 0.008, 3.2], color: "#a88f6c" }));
  // A star in the floor around the stone.
  for (let i = 0; i < 8; i++) k.within({ turn: [0, (i / 8) * Math.PI * 2, 0] }, () => k.poly([[0, 3.02], [-0.3, 2.05], [0.3, 2.05]], { at: [0, 0.01, 0], turn: [-Math.PI / 2, 0, 0], color: i % 2 ? "#c79a55" : "#9b4a4f" }));
  // Arches with light in them, around the wall below.
  for (let i = 0; i < 26; i++) {
    lit.within({ turn: [0, (i / 26) * Math.PI * 2, 0] }, () => {
      const at = R + 0.2;
      lit.poly([[-0.22, 0], [0.22, 0], [0.22, 0.62], [0.15, 0.8], [0, 0.88], [-0.15, 0.8], [-0.22, 0.62]], { at: [0, -1.85, at + 0.05], turn: [-0.06, 0, 0], color: "#ff9a3d", top: "#ffd58a" });
    });
  }
  // A low wall at the back, with lamps.
  const back = 15;
  for (let i = 0; i <= back; i++) {
    const a = Math.PI + YAW + ((i / back) * 2 - 1) * 1.75;
    k.within({ turn: [0, a, 0] }, () => {
      k.tube(0.07, 0.09, 0.5, { at: [0, 0.25, R - 0.3], color: stone, top: "#f2e3c4" }, 8);
      if (i % 5 === 0) {
        k.tube(0.03, 0.05, 1.7, { at: [0, 1.1, R - 0.3], color: "#3a2a35", top: "#6b4d4a" }, 8);
        k.ring(0.13, 0.02, { at: [0, 1.95, R - 0.3], turn: [Math.PI / 2, 0, 0], color: "#d8a650" }, 14);
        lit.within({ turn: [0, a, 0] }, () => lit.ball(0.15, { at: [0, 2.08, R - 0.3], color: "#ffc76e", top: "#fff3cf" }, 12));
      }
    });
    if (i < back) {
      const b = Math.PI + YAW + (((i + 0.5) / back) * 2 - 1) * 1.75;
      k.within({ turn: [0, b, 0] }, () => k.soft([1.27, 0.09, 0.22], { at: [0, 0.53, R - 0.3], color: "#f2e3c4" }, 0.03));
    }
  }
  // Cypresses, two on each side.
  for (const [a, r, s] of [[2.2, 4.5, 1], [2.55, 4.85, 0.78], [-2.1, 4.6, 0.92], [-2.45, 4.8, 1.12]] as const) {
    const x = Math.sin(a + YAW) * r;
    const z = Math.cos(a + YAW) * r;
    k.spin([[0, 0], [0.26, 0], [0.33, 0.3], [0.3, 0.34], [0, 0.34]], { at: [x, 0, z], color: "#9a5b3c", top: "#c57f55" }, 18);
    k.spin([[0, 0.3], [0.2, 0.36], [0.34, 0.75], [0.32, 1.2], [0.2, 1.9], [0.07, 2.5], [0, 2.7]], { at: [x, 0, z], scale: [s, s, s], color: "#1f4a3a", top: "#5b8a58" }, 14);
  }
  // The stone itself, in steps.
  k.soft([3.5, 0.22, 2.9], { at: [0, 0.11, 0], color: "#c8b088", top: "#e6d5b2" }, 0.05, 2);
  k.soft([3.1, 0.24, 2.5], { at: [0, 0.33, 0], color: "#d2bc96", top: "#eedfbf" }, 0.05, 2);
  k.soft([2.66, 0.3, 2.06], { at: [0, BASE_Y - 0.15, 0], color: "#dcc8a2", top: "#fbf0d8" }, 0.04, 2);
  k.box([2.68, 0.025, 2.08], { at: [0, BASE_Y - 0.09, 0], color: "#d8a650" });
  return { solid: k.build(), lit: lit.build() };
})();

const LAMPS = Array.from({ length: 4 }, (_, i) => {
  const a = Math.PI + YAW + ((i / 3) * 2 - 1) * 1.75;
  return { x: Math.sin(a) * 5.3, y: 2.08, z: Math.cos(a) * 5.3 };
});

const LANTERN = (() => {
  const k = new Kit();
  k.spin([[0.1, 0], [0.15, 0.1], [0.17, 0.26], [0.13, 0.38], [0, 0.42]], { color: "#ffb04a", top: "#e0562f" }, 10);
  k.spin([[0, 0.02], [0.1, 0]], { color: "#fff0b8" }, 10);
  return k.build();
})();
const LANTERNS = 24;
const CLOUDS = 46;
const SEA = 30;
const helper = new Object3D();

/** Things that hang in the air: clouds to climb through, a sea of them below, and lanterns on their way up. */
function Air({ lift, mood, calm }: { lift: RefObject<Lift>; mood: Mood; calm: boolean }) {
  const lanterns = useRef<InstancedMesh>(null);
  const plan = useMemo(() => {
    const random = seeded(5);
    return {
      clouds: Array.from({ length: CLOUDS }, (_, i) => ({
        x: (random() - 0.5) * 26,
        // None near the city, most of them between the 9th and the 20th floor, and then again higher up.
        y: i < 30 ? 9.5 + random() * 11 : 22 + random() * 40,
        z: i % 7 === 0 ? 3.4 : -3.5 - random() * 11,
        w: 2.6 + random() * 3.4,
        drift: 0.08 + random() * 0.16,
      })),
      sea: Array.from({ length: SEA }, () => ({ x: (random() - 0.5) * 24, y: random(), z: -2.5 - random() * 15, w: 4 + random() * 3.5, drift: 0.1 + random() * 0.2 })),
      lanterns: Array.from({ length: LANTERNS }, () => ({ x: (random() - 0.5) * 15, at: random(), z: -3 - random() * 12, speed: 0.22 + random() * 0.22, size: 0.75 + random() * 0.5, turn: random() * 6 })),
    };
  }, []);
  const clouds = useMemo(() => new Sprites(CLOUDS + SEA, "cloud"), []);
  const glows = useMemo(() => new Sprites(LANTERNS + LAMPS.length, "glow"), []);
  useEffect(
    () => () => {
      clouds.free();
      glows.free();
    },
    [clouds, glows],
  );
  const paint = useRef(new Color());
  const cloudRef = useRef<Sprites>(null);
  const glowRef = useRef<Sprites>(null);
  useFrame(({ clock }) => {
    const puffs = cloudRef.current;
    const lights = glowRef.current;
    if (!puffs || !lights) return;
    const time = calm ? 0 : clock.elapsedTime;
    const { y, floors, tall } = lift.current;
    const color = paint.current;
    plan.clouds.forEach((c, i) => {
      const x = ((c.x + time * c.drift + 200) % 30) - 15;
      const away = Math.abs(c.y - y);
      const edge = smooth((15 - Math.abs(x)) / 3);
      color.copy(mood.sky[2]).lerp(mood.light, 0.55);
      puffs.put(i, x, c.y, c.z, c.w, c.w * 0.42, color, away > tall ? 0 : (c.z > 0 ? 0.16 : 0.62) * edge, i);
    });
    const sea = smooth((floors - 13) / 7);
    plan.sea.forEach((c, i) => {
      const x = ((c.x + time * c.drift + 200) % 28) - 14;
      color.copy(mood.sky[1]).lerp(mood.light, 0.3 + c.y * 0.3);
      // Further away is higher on the screen.
      puffs.put(CLOUDS + i, x, y - tall * 0.5 - 0.4 - c.z * 0.13 + c.y * 1.1, c.z, c.w, c.w * 0.38, color, sea * 0.72 * smooth((14 - Math.abs(x)) / 3), i + 50);
    });
    puffs.send();

    const span = tall * 1.5;
    plan.lanterns.forEach((l, i) => {
      const travel = l.at * span + time * l.speed;
      // They keep their place in the world, and come back in from below.
      const up = (((travel - y) % span) + span) % span;
      const ly = y - tall * 0.62 + up;
      const on = smooth(up / 1.5) * smooth((span - up) / 2) * (1 - smooth((floors - 24) / 9)) * smooth((ly - 1.5) / 2);
      const lx = l.x + Math.sin(time * 0.3 + l.turn) * 0.5;
      helper.position.set(lx, ly, l.z);
      helper.rotation.set(Math.sin(time * 0.6 + l.turn) * 0.08, l.turn, Math.cos(time * 0.5 + l.turn) * 0.08);
      helper.scale.setScalar(Math.max(0.0001, l.size * on));
      helper.updateMatrix();
      lanterns.current?.setMatrixAt(i, helper.matrix);
      const flicker = 0.85 + 0.15 * Math.sin(time * 5 + i * 2);
      lights.put(i, lx, ly + 0.16, l.z, 0.85 * l.size, 0.85 * l.size, "#ff9a3d", 0.5 * on * flicker);
    });
    if (lanterns.current) lanterns.current.instanceMatrix.needsUpdate = true;
    LAMPS.forEach((l, i) => {
      // These belong to the terrace, and this group is turned.
      const x = l.x * Math.cos(YAW) - l.z * Math.sin(YAW);
      const z = l.x * Math.sin(YAW) + l.z * Math.cos(YAW);
      lights.put(LANTERNS + i, x, l.y, z, 1.25, 1.25, "#ffae55", 0.6);
    });
    lights.send();
  });
  return (
    <group rotation={[0, YAW, 0]}>
      <primitive object={clouds} ref={cloudRef} renderOrder={2} />
      <primitive object={glows} ref={glowRef} renderOrder={3} />
      <instancedMesh ref={lanterns} args={[LANTERN, undefined, LANTERNS]} frustumCulled={false}>
        <meshBasicMaterial vertexColors toneMapped={false} side={2} />
      </instancedMesh>
    </group>
  );
}

function Still({ lift }: { lift: RefObject<Lift> }) {
  const city = useRef<MeshBasicMaterial>(null);
  const shown = useRef<{ visible: boolean }>(null);
  useFrame(() => {
    // Night falls over the houses while the windows stay bright.
    city.current?.color.setScalar(1 - 0.5 * smooth(lift.current.floors / 14));
    if (shown.current) shown.current.visible = lift.current.floors < 34;
  });
  const solid = (geometry: BufferGeometry) => (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.9} />
    </mesh>
  );
  return (
    <group ref={(g) => void (shown.current = g)}>
      <group rotation={[0, YAW, 0]} position={[0, -5.2, 0]}>
        <mesh geometry={CITY.solid}>
          <meshBasicMaterial ref={city} vertexColors />
        </mesh>
        <mesh geometry={CITY.lit}>
          <meshBasicMaterial vertexColors toneMapped={false} />
        </mesh>
      </group>
      {solid(TERRACE.solid)}
      <mesh geometry={TERRACE.lit}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
    </group>
  );
}

export const floorsOf = (y: number): number => Math.max(0, (y - BASE_Y) / FLOOR);

export default function Backdrop({ lift, mood, calm }: { lift: RefObject<Lift>; mood: Mood; calm: boolean }) {
  return (
    <>
      <Sky lift={lift} mood={mood} />
      <Still lift={lift} />
      <Air lift={lift} mood={mood} calm={calm} />
    </>
  );
}
