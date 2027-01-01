"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SRGBColorSpace,
  SphereGeometry,
  Vector3,
  type DirectionalLight,
  type Group,
  type HemisphereLight,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
  type SpotLight,
} from "three";
import { msg, useT } from "@/lib/i18n";
import { Kit, seeded } from "../lobby/room/kit";
import { ROW_DEPTH, ROW_RISE, STEP_FRONT, type Cast, type Step, type Vec3 } from "./cast";
import { clamp01, dentOf, mix, riseOf, smooth, type Script } from "./timeline";

/** Seconds since the show started. */
export type Clock = () => number;

export interface SceneProps {
  cast: Cast;
  script: Script;
  clock: Clock;
}

export const TEAM_HEX = { A: "#3bb4c9", B: "#ff7a9a" } as const;
const LOOKS: Record<Step["look"], { face: string; dark: string; lip: string; ink: string }> = {
  gold: { face: "#f2a531", dark: "#a85a14", lip: "#ffe2a0", ink: "#5c2c06" },
  silver: { face: "#a9b4cf", dark: "#5d6687", lip: "#eef2ff", ink: "#2e3450" },
  bronze: { face: "#c9774a", dark: "#7a3c22", lip: "#ffcfa8", ink: "#4a1f0e" },
  A: { face: TEAM_HEX.A, dark: "#1f6f7d", lip: "#d5f7ff", ink: "#0c3942" },
  B: { face: TEAM_HEX.B, dark: "#a63a57", lip: "#ffe0e8", ink: "#571228" },
};

const LAMP_Y = 7.6;
const ARCH = { radius: 3.45, y: 1.1, z: -4.1 };

/** Heavy cloth: a sheet folded like an accordion. */
function cloth(width: number, height: number, folds: number, depth: number): BufferGeometry {
  const geo = new PlaneGeometry(width, height, folds * 6, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = (pos.getX(i) / width) * folds * Math.PI * 2;
    pos.setZ(i, Math.sin(a) * depth + Math.sin(a * 0.37) * depth * 0.6);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Everything that stands still, as one mesh. */
const SET = (() => {
  const kit = new Kit(true);
  const random = seeded(7);
  const woods = ["#6d4327", "#7a4c2c", "#633b22", "#74472a"];
  for (let i = 0; i < 50; i++) {
    kit.box([0.78, 0.1, 24], { at: [(i - 24.5) * 0.8, -0.05, 6], color: woods[Math.floor(random() * 4)] });
  }
  kit.box([60, 0.1, 30], { at: [0, -0.12, 6], color: "#1d1013" });
  // The rug runs from the podium to the audience.
  kit.box([3.3, 0.02, 14], { at: [0, 0.01, 7.6], color: "#d9a441" });
  kit.box([3, 0.03, 14], { at: [0, 0.012, 7.6], color: "#a32a3d" });
  // Curtains: one behind, and one gathered on each side.
  kit.add(cloth(46, 11, 46, 0.16), { at: [0, 5.4, -5.2], color: "#8c2338", top: "#4a1022" });
  for (const side of [-1, 1]) {
    kit.add(cloth(7, 11, 9, 0.26), { at: [side * 11, 5.4, -3.6], color: "#a32c44", top: "#5c1529" });
  }
  // The bar with the lamps.
  kit.tube(0.09, 0.09, 22, { at: [0, LAMP_Y + 0.35, -0.6], turn: [0, 0, Math.PI / 2], color: "#3a2a30" });
  // A round board for the winners to stand in front of.
  kit.add(new RingGeometry(ARCH.radius - 0.3, ARCH.radius + 0.3, 48, 1, -0.35, Math.PI + 0.7), { at: [0, ARCH.y, ARCH.z], color: "#5e3d8a", top: "#7d58b0" });
  kit.add(new RingGeometry(ARCH.radius + 0.28, ARCH.radius + 0.38, 48, 1, -0.35, Math.PI + 0.7), { at: [0, ARCH.y, ARCH.z + 0.02], color: "#e0a63d" });
  kit.add(new RingGeometry(ARCH.radius - 0.38, ARCH.radius - 0.28, 48, 1, -0.35, Math.PI + 0.7), { at: [0, ARCH.y, ARCH.z + 0.02], color: "#e0a63d" });
  return kit.build();
})();

const BULB = new SphereGeometry(0.085, 8, 6);
const BULBS: Vec3[] = Array.from({ length: 27 }, (_, i) => {
  const a = -0.3 + (i / 26) * (Math.PI + 0.6);
  return [Math.cos(a) * ARCH.radius, ARCH.y + Math.sin(a) * ARCH.radius, ARCH.z + 0.1];
});

const helper = new Object3D();
const tint = new Color();

/** The bulbs of the arch: a runner before the winner is known, all of them after. */
function Bulbs({ script, clock }: SceneProps) {
  const mesh = useRef<InstancedMesh>(null);
  useEffect(() => {
    BULBS.forEach((at, i) => {
      helper.position.set(...at);
      helper.rotation.set(0, 0, 0);
      helper.scale.setScalar(1);
      helper.updateMatrix();
      mesh.current?.setMatrixAt(i, helper.matrix);
      mesh.current?.setColorAt(i, tint.set("#ffd98a"));
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(() => {
    const inst = mesh.current;
    if (!inst) return;
    const t = clock();
    const won = t > script.at.land;
    BULBS.forEach((_, i) => {
      const run = (((i - t * 11) % 9) + 9) % 9;
      const level = won ? 0.72 + 0.28 * Math.sin(t * 5 + i * Math.PI) : 0.12 + Math.max(0, 1 - run / 3) * 0.8;
      inst.setColorAt(i, tint.set("#ffd98a").multiplyScalar(level * 1.3));
    });
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[BULB, undefined, BULBS.length]} frustumCulled={false}>
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function stepGeometry(step: Step): BufferGeometry {
  const kit = new Kit(true);
  const look = LOOKS[step.look];
  if (step.role === "mvp") {
    kit.tube(step.width / 2, step.width / 2 + 0.08, step.height, { at: [0, step.height / 2, 0], color: look.dark, top: look.face }, 32);
    kit.tube(step.width / 2 + 0.08, step.width / 2 + 0.08, 0.1, { at: [0, step.height - 0.05, 0], color: look.lip }, 32);
    return kit.build();
  }
  for (let row = 0; row < step.rows; row++) {
    const height = step.height + row * ROW_RISE;
    const depth = row === 0 ? STEP_FRONT * 2 : ROW_DEPTH;
    const z = row === 0 ? 0 : -STEP_FRONT - ROW_DEPTH * (row - 0.5);
    kit.soft([step.width - 0.06, height, depth], { at: [0, height / 2 - 0.02, z], color: look.dark, top: look.face }, 0.05);
    kit.soft([step.width, 0.12, depth + 0.08], { at: [0, height - 0.06, z], color: look.lip }, 0.05);
  }
  kit.soft([step.width + 0.05, 0.16, STEP_FRONT * 2 + 0.1], { at: [0, 0.08, 0], color: look.dark }, 0.05);
  return kit.build();
}

/** The steps that carry more than a number. */
const SIGNS: Record<string, string> = { A: msg("A"), B: msg("B"), MVP: msg("MVP") };

/** The number on the front, in the font of the game. */
function sign(text: string, ink: string, lip: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  if (g) {
    g.font = `800 ${text.length > 1 ? 104 : 210}px ${getComputedStyle(document.body).fontFamily}`;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    // Digits have no part below the line, so the middle of the glyph is measured, not guessed.
    const size = g.measureText(text);
    const y = 128 + (size.actualBoundingBoxAscent - size.actualBoundingBoxDescent) / 2;
    g.fillStyle = lip;
    g.fillText(text, 128, y + 7);
    g.fillStyle = ink;
    g.fillText(text, 128, y);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function StepBlock({ step, cast, script, clock }: SceneProps & { step: Step }) {
  const t = useT();
  const text = t(SIGNS[step.text] ?? step.text);
  const group = useRef<Group>(null);
  const { geometry, texture } = useMemo(
    () => ({ geometry: stepGeometry(step), texture: sign(text, LOOKS[step.look].ink, LOOKS[step.look].lip) }),
    [step, text],
  );
  useEffect(() => () => {
    geometry.dispose();
    texture.dispose();
  }, [geometry, texture]);
  useFrame(() => {
    if (!group.current) return;
    const t = clock();
    const rise = riseOf(step.role, cast, script, t);
    const tall = step.height + (step.rows - 1) * ROW_RISE + 0.15;
    group.current.visible = rise > 0;
    group.current.position.y = (rise - 1) * tall - dentOf(step.role, cast, script, t);
    // Shakes while the machine underneath is working.
    group.current.position.x = step.x + (rise < 0.98 ? Math.sin(t * 70) * 0.012 : 0);
  });
  const size = Math.min(0.95, step.height * 0.72);
  return (
    <group ref={group} position={[step.x, 0, step.z]} visible={false}>
      <mesh geometry={geometry}>
        <meshStandardMaterial vertexColors roughness={0.45} />
      </mesh>
      <mesh position={[0, step.height * 0.42, step.role === "mvp" ? step.width / 2 + 0.08 : STEP_FRONT + 0.012]} scale={size}>
        <planeGeometry />
        <meshStandardMaterial map={texture} transparent depthWrite={false} roughness={0.6} />
      </mesh>
    </group>
  );
}

/** A lamp's beam: a hollow cone that fades toward its edge and its end. The point is at the top. */
const BEAM = new CylinderGeometry(0.05, 1, 1, 28, 1, true).translate(0, -0.5, 0);
const BEAM_SHADER = {
  vertexShader: `
    varying float vDown;
    varying vec3 vSide;
    varying vec3 vSpot;
    varying vec3 vTint;
    void main() {
      vDown = -position.y;
      vTint = instanceColor;
      vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vSpot = p.xyz;
      vSide = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(position.x, 0.0, position.z));
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    varying float vDown;
    varying vec3 vSide;
    varying vec3 vSpot;
    varying vec3 vTint;
    void main() {
      float soft = pow(abs(dot(normalize(vSide), normalize(vSpot))), 2.2);
      float fade = (pow(1.0 - vDown, 1.5) * 0.5 + 0.12 * (1.0 - vDown)) * smoothstep(-0.1, 0.18, vDown);
      gl_FragColor = vec4(vTint * soft * fade, 1.0);
      #include <colorspace_fragment>
    }`,
};

/** A round pool of light that fades to nothing at its edge. */
export const POOL = (() => {
  const geo = new RingGeometry(0, 1, 28, 6);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const left = clamp01(1 - Math.hypot(pos.getX(i), pos.getY(i)));
    colors.fill(smooth(left * 1.3), i * 3, i * 3 + 3);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
})();

const LAMPS = [-5, -3, -1, 1, 3, 5];
const DOWN = new Vector3(0, -1, 0);
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const direction = new Vector3();
const turn = new Quaternion();
const lampPoint = new Vector3();
const focus = new Vector3();

/** What the lights look at right now, and how wide they are open. */
function focusAt(cast: Cast, script: Script, t: number, out: Vector3): { on: number; width: number; split?: number } {
  const { at } = script;
  const middle = (role: Step["role"]): Vec3 => {
    const spots = cast.actors.filter((a) => a.role === role).map((a) => a.spot);
    return [0, 1, 2].map((i) => spots.reduce((sum, s) => sum + s[i], 0) / Math.max(1, spots.length)) as Vec3;
  };
  const wide = (role: Step["role"]): number => Math.max(0, ...cast.actors.filter((a) => a.role === role).map((a) => Math.abs(a.spot[0])));
  if (cast.kind === "nobody") {
    out.set(0, 0, 1.5);
    return { on: t > at.land ? 1 : 0, width: 4 };
  }
  if (t >= at.mvp && t < at.wide) {
    const star = cast.actors.find((a) => a.forward)?.forward ?? [0, 0, 0];
    out.set(...star);
    return { on: 1, width: 1.1 };
  }
  if (t >= at.drums) {
    out.set(...middle("first"));
    // A team's step is still under the floor during the drums.
    if (cast.kind !== "solo" && t < at.land) out.y = 0;
    return { on: t >= at.land ? 1 : 0.45, width: (t >= at.land ? 1.35 : 0.9) + wide("first") * 0.6 };
  }
  for (const [name, role] of [["losers", "floor"], ["second", "second"], ["third", "third"]] as const) {
    if (t < at[name]) continue;
    const xs = cast.actors.filter((a) => a.role === role).map((a) => a.spot[0]);
    out.set(...middle(role));
    const [left, right] = [xs.filter((x) => x < 0), xs.filter((x) => x > 0)];
    const reach = 1.1 + (role === "floor" && xs.length > 2 ? 0.8 : 0);
    if (left.length === 0 || right.length === 0) return { on: 1, width: reach };
    // People on both sides: one lamp for each.
    out.x = 0;
    return { on: 1, width: reach, split: (Math.min(...right) + Math.max(...right) - Math.min(...left) - Math.max(...left)) / 4 };
  }
  out.set(0, 0, 1);
  return { on: 0, width: 1 };
}

/** Six beams and the pools they make, in two draw calls. */
function Beams({ cast, script, clock, calm }: SceneProps & { calm: boolean }) {
  const beams = useRef<InstancedMesh>(null);
  const pools = useRef<InstancedMesh>(null);
  const gold = useMemo(() => {
    const team = cast.kind === "match" ? cast.steps[0].look : null;
    return new Color(team === "A" || team === "B" ? TEAM_HEX[team] : "#ffc46b").lerp(new Color("#fff1dc"), 0.45);
  }, [cast]);
  useFrame(() => {
    if (!beams.current || !pools.current) return;
    const t = clock();
    const { at } = script;
    const { on, width, split = 0 } = focusAt(cast, script, t, focus);
    const drums = t >= at.drums && t < at.land ? smooth((t - at.drums) / 1.3) : 0;
    const won = t >= at.land && cast.kind !== "nobody";
    const ending = smooth((t - at.wide) / 1.2);
    for (let i = 0; i < LAMPS.length; i++) {
      const [x, side] = [LAMPS[i], i % 2 === 0 ? 1 : -1];
      // Free sweep over the floor, used by every lamp that has nothing better to do.
      const speed = calm ? 0 : 1;
      const sweepX = Math.sin(t * 1.5 * speed + i * 1.05) * 4.6 * side;
      const sweepZ = 1.6 + Math.cos(t * 1.1 * speed + i * 2) * 2;
      let follow = 0;
      let level = 0.4 * clamp01((t - 0.25 - Math.floor(i / 2) * 0.35) * 14);
      let radius = 1.05;
      const pair = i === 1 || i === 4;
      if (on > 0) {
        follow = pair ? 1 : 0;
        level = pair ? 0.42 * on : 0;
        radius = width;
      }
      if (drums > 0) {
        // Everyone hunts around, then closes in on the empty step.
        follow = drums;
        level = 0.3 + drums * 0.12;
        radius = mix(1.2, 0.55, drums);
      } else if (won) {
        const flash = Math.exp(-(t - at.land) * 2.2);
        follow = pair ? 1 : 0.75 * (1 - smooth((t - at.land - 0.4) / 1.4));
        level = pair ? 0.32 : 0.16 + flash * 0.16;
        radius = width + (pair ? 0 : 0.2);
      }
      // A big group needs a wide light, and a wide light is a weak one.
      level *= (1 - ending * 0.6) * Math.min(1, 1.6 / Math.max(1, width));
      lampPoint.set(x, LAMP_Y, -0.6);
      const aimX = mix(sweepX, focus.x + Math.sign(x) * split, follow);
      const aimY = mix(0, focus.y, follow);
      const aimZ = mix(sweepZ, focus.z, follow);
      direction.set(aimX - lampPoint.x, aimY - lampPoint.y, aimZ - lampPoint.z);
      const length = direction.length();
      turn.setFromUnitVectors(DOWN, direction.normalize());
      helper.position.copy(lampPoint);
      helper.quaternion.copy(turn);
      helper.scale.set(radius, length, radius);
      helper.updateMatrix();
      beams.current.setMatrixAt(i, helper.matrix);
      if (won && !pair) tint.setHSL((i * 0.17 + t * 0.03) % 1, 0.55, 0.6).lerp(gold, 0.35);
      else tint.copy(gold);
      beams.current.setColorAt(i, tint.multiplyScalar(level));
      // Slightly in front of the surface it lands on, or it would flicker.
      helper.position.set(aimX, aimY + 0.035, aimZ);
      helper.quaternion.copy(FLAT);
      const pool = focus.y > 0.1 ? mix(radius * 1.25, Math.min(radius, 0.8), follow) : radius * 1.25;
      helper.scale.set(pool, pool, 1);
      helper.updateMatrix();
      pools.current.setMatrixAt(i, helper.matrix);
      pools.current.setColorAt(i, tint.multiplyScalar(0.55));
    }
    for (const inst of [beams.current, pools.current]) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
  });
  // The color buffer has to exist before the shader is built, or the beams stay black.
  const paint = (inst: InstancedMesh | null): void => {
    if (inst && !inst.instanceColor) for (let i = 0; i < LAMPS.length; i++) inst.setColorAt(i, tint.set("#000000"));
  };
  return (
    <>
      <instancedMesh ref={(inst) => { beams.current = inst; paint(inst); }} args={[BEAM, undefined, LAMPS.length]} frustumCulled={false} renderOrder={3}>
        <shaderMaterial args={[BEAM_SHADER]} transparent blending={AdditiveBlending} depthWrite={false} side={2} />
      </instancedMesh>
      <instancedMesh ref={(inst) => { pools.current = inst; paint(inst); }} args={[POOL, undefined, LAMPS.length]} frustumCulled={false} renderOrder={2}>
        <meshBasicMaterial vertexColors transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

/** The real lights. Always the same ones: adding a light in the middle of the show would make it stutter. */
function Lights({ cast, script, clock }: SceneProps) {
  const fill = useRef<HemisphereLight>(null);
  const front = useRef<DirectionalLight>(null);
  const back = useRef<DirectionalLight>(null);
  const spot = useRef<SpotLight>(null);
  useFrame(() => {
    if (!fill.current || !front.current || !back.current || !spot.current) return;
    const t = clock();
    const { at } = script;
    const { on, width, split = 0 } = focusAt(cast, script, t, focus);
    const house = smooth((t - at.wide) / 1.3);
    const land = cast.kind === "nobody" ? 0 : t - at.land;
    const flash = land >= 0 ? Math.exp(-land * 3) : 0;
    const won = land >= 0 ? 1 : 0;
    fill.current.intensity = mix(0.22 + won * 0.2 + on * 0.1, 0.85, house) + flash * 0.3;
    front.current.intensity = mix(won * 0.15, 0.9, house);
    back.current.intensity = mix(0.3 + won * 0.6, 0.5, house);
    const lamp = spot.current;
    lamp.intensity = mix(on * 1.5, 0.7, house) + flash * 0.4;
    lamp.target.position.set(focus.x, focus.y + 0.7, focus.z);
    lamp.target.updateMatrixWorld();
    lamp.position.set(focus.x * 0.6 + 1.6, focus.y + 6, focus.z + 8);
    lamp.angle = Math.atan((width + split + 0.7) / 9);
  });
  const rim = cast.kind === "match" ? TEAM_HEX[cast.steps[0].text === "A" ? "A" : "B"] : "#ffb347";
  return (
    <>
      <hemisphereLight ref={fill} args={["#ffecd6", "#4a2c3c", 0.2]} />
      <directionalLight ref={front} position={[4, 8, 9]} color="#ffdcb0" intensity={0} />
      <directionalLight ref={back} position={[-3, 6, -7]} color={rim} intensity={0.3} />
      <spotLight ref={spot} color="#fff0d8" intensity={0} decay={0} penumbra={0.6} angle={0.2} />
    </>
  );
}

/** Rays on the curtain behind the winner. */
const RAYS = (() => {
  const position: number[] = [];
  const color: number[] = [];
  const count = 14;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const half = (Math.PI / count) * 0.55;
    const far = i % 2 === 0 ? 1 : 0.8;
    for (const [angle, r, light] of [[a, 0, 1], [a - half, far, 0], [a + half, far, 0]]) {
      position.push(Math.cos(angle) * r, Math.sin(angle) * r, 0);
      color.push(light, light, light);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(position, 3));
  geo.setAttribute("color", new Float32BufferAttribute(color, 3));
  return geo;
})();
const RING = new RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2);

/** Rays that stay, and a flash and a ring for the moment of the landing. */
function Burst({ cast, script, clock, calm }: SceneProps & { calm: boolean }) {
  const rays = useRef<Mesh>(null);
  const flash = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  const top = cast.steps.find((s) => s.role === "first");
  const height = top ? top.height + (top.rows - 1) * ROW_RISE : 0;
  const reach = top ? Math.max(3, top.width * 0.8) : 0;
  useFrame(() => {
    if (!rays.current || !flash.current || !ring.current) return;
    const t = clock();
    const since = t - script.at.land;
    const on = top !== undefined && cast.kind !== "nobody" && since >= 0;
    rays.current.visible = on;
    // Tiny before the landing instead of hidden, so their shaders are ready when it matters.
    flash.current.visible = ring.current.visible = !on || since < 1.2;
    const glow = (o: Mesh, level: number): void => void ((o.material as MeshBasicMaterial).opacity = level);
    rays.current.scale.setScalar(4.6 * (1 - Math.exp(-Math.max(0, since) * 5)) + 0.01);
    rays.current.rotation.z = calm ? 0 : t * 0.12;
    glow(rays.current, 0.15 + 0.15 * Math.exp(-Math.max(0, since) * 1.5));
    const k = on ? clamp01(since / 0.6) : 0;
    flash.current.scale.setScalar(on ? 1.5 + k * 5 : 0.001);
    glow(flash.current, on ? 0.45 * (1 - k) ** 2 : 0);
    ring.current.scale.setScalar(on ? 0.5 + reach * (1 - (1 - k) ** 3) : 0.001);
    glow(ring.current, on ? 1 - k : 0);
  });
  const color = cast.kind === "match" ? TEAM_HEX[top?.text === "A" ? "A" : "B"] : "#ffc46b";
  const light = { transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false } as const;
  return (
    <>
      <mesh ref={rays} geometry={RAYS} position={[0, height + 1, ARCH.z - 0.3]} visible={false}>
        <meshBasicMaterial color={color} vertexColors {...light} />
      </mesh>
      <mesh ref={flash} geometry={POOL} position={[0, height + 0.9, -1.2]} renderOrder={4}>
        <meshBasicMaterial color="#fff3d0" vertexColors {...light} />
      </mesh>
      <mesh ref={ring} geometry={RING} position={[0, height + 0.06, 0]} renderOrder={4}>
        <meshBasicMaterial color={color} side={2} {...light} />
      </mesh>
    </>
  );
}

const PIECES = 150;
const PAPER = new PlaneGeometry(0.11, 0.17);
const GRAVITY = 6;
const DRAG = 1.7;
const lie = new Quaternion();
const tumble = new Quaternion();
const AXIS = new Vector3();

/** Shot from both sides, then it floats down and stays on the floor. A formula of the time, so skipping works. */
function Paper({ cast, script, clock }: SceneProps) {
  const mesh = useRef<InstancedMesh>(null);
  const pieces = useMemo(() => {
    const random = seeded(41);
    return Array.from({ length: PIECES }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const rain = i % 3 === 0;
      return {
        from: rain ? [(random() - 0.5) * 8, 7 + random() * 5, (random() - 0.4) * 4] : [side * 3.9, 0.4, 1],
        push: rain ? [0, 0, 0] : [-side * (1.5 + random() * 7), 9 + random() * 8.5, (random() - 0.45) * 5],
        delay: rain ? random() * 1.2 : random() * 0.16,
        spin: 3 + random() * 7,
        turn: random() * 6.28,
        wave: random() * 6.28,
      };
    });
  }, []);
  useEffect(() => {
    const team = cast.kind === "match" ? TEAM_HEX[cast.steps[0].text === "A" ? "A" : "B"] : null;
    const colors = team ? [team, "#fff1dc", "#ffcf5c"] : ["#ffb347", "#e2475a", "#4cc38a", "#3bb4c9", "#ff7a9a", "#fff1dc"];
    for (let i = 0; i < PIECES; i++) mesh.current?.setColorAt(i, tint.set(colors[i % colors.length]));
    if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [cast]);
  useFrame(() => {
    const inst = mesh.current;
    if (!inst) return;
    const since = clock() - script.at.land;
    pieces.forEach((p, i) => {
      const age = since - p.delay;
      const gone = Math.max(0, age);
      const slow = (1 - Math.exp(-DRAG * gone)) / DRAG;
      const x = p.from[0] + p.push[0] * slow + Math.sin(gone * 2.2 + p.wave) * 0.25 * Math.min(1, gone);
      const z = p.from[2] + p.push[2] * slow;
      const y = p.from[1] + (p.push[1] + GRAVITY / DRAG) * slow - (GRAVITY / DRAG) * gone;
      let ground = 0.045;
      for (const s of cast.steps) {
        if (Math.abs(x - s.x) > s.width / 2 || z > s.z + STEP_FRONT) continue;
        const row = Math.max(0, Math.ceil((s.z - STEP_FRONT - z) / ROW_DEPTH));
        if (row < s.rows) ground = Math.max(ground, s.height + row * ROW_RISE + 0.02);
      }
      const down = y <= ground;
      AXIS.set(Math.sin(p.turn), 0.4, Math.cos(p.turn)).normalize();
      tumble.setFromAxisAngle(AXIS, gone * p.spin);
      lie.copy(FLAT);
      helper.position.set(x, down ? ground + (i % 7) * 0.002 : y, z);
      helper.quaternion.copy(down ? lie : tumble);
      helper.scale.setScalar(age > 0 ? 1 : 0.0001);
      helper.updateMatrix();
      inst.setMatrixAt(i, helper.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[PAPER, undefined, PIECES]} frustumCulled={false}>
      <meshStandardMaterial side={2} roughness={0.7} emissive="#ffffff" emissiveIntensity={0.05} />
    </instancedMesh>
  );
}

const LAMP_HEADS = (() => {
  const kit = new Kit();
  for (const x of LAMPS) {
    kit.tube(0.16, 0.28, 0.45, { at: [x, LAMP_Y + 0.05, -0.6], color: "#2b1e25" }, 14);
    kit.add(new CircleGeometry(0.24, 18).rotateX(Math.PI / 2), { at: [x, LAMP_Y - 0.18, -0.6], color: "#fff3cf" });
  }
  return kit.build();
})();

export default function Stage({ calm, ...scene }: SceneProps & { calm: boolean }) {
  return (
    <>
      <color attach="background" args={["#140b10"]} />
      <Lights {...scene} />
      <mesh geometry={SET}>
        <meshStandardMaterial vertexColors roughness={0.8} />
      </mesh>
      <mesh geometry={LAMP_HEADS}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <Bulbs {...scene} />
      {scene.cast.steps.map((step) => (
        <StepBlock key={step.key} step={step} {...scene} />
      ))}
      <Burst {...scene} calm={calm} />
      <Beams {...scene} calm={calm} />
      {!calm && scene.cast.kind !== "nobody" && <Paper {...scene} />}
    </>
  );
}
