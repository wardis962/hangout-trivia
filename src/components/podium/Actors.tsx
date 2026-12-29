"use client";

import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Object3D,
  RingGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import CharacterModel, { HAS_HANDS } from "../lobby/characters";
import { GLOVE } from "../lobby/characters/glove";
import type { Motion } from "../lobby/characters/motion";
import { Kit, seeded } from "../lobby/room/kit";
import type { Actor } from "./cast";
import { POOL, type SceneProps } from "./Stage";
import { actOf, clamp01, cloudOf, type Act, type Cloud } from "./timeline";

const helper = new Object3D();
const newAct = (): Act => ({ visible: false, x: 0, y: 0, z: 0, stretch: 1, turn: 0, moving: false, pose: "idle", clapping: false });

/** Shared by the actors, their shadows and their gloves: who is doing what in this frame. */
type Acts = RefObject<Act[]>;

function Player({ actor, index, acts, pitchRef }: { actor: Actor; index: number; acts: Acts; pitchRef: RefObject<number> }) {
  const group = useRef<Group>(null);
  const motion = useRef<Motion>({ moving: false, pose: "idle", offset: index * 1.37 });
  useFrame(() => {
    const act = acts.current[index];
    const g = group.current;
    if (!g || !act) return;
    g.visible = act.visible;
    g.position.set(act.x, act.y, act.z);
    const wide = 1 / Math.sqrt(act.stretch);
    g.scale.set(wide, act.stretch, wide);
    // Characters lean back for the lounge camera high above. A low camera would see chins, so bend them forward again.
    g.rotation.set(Math.max(0, 0.4 - pitchRef.current) * 0.75, act.turn, 0, "YXZ");
    motion.current.moving = act.moving;
    motion.current.pose = act.pose;
    motion.current.clapping = act.clapping;
  });
  return (
    <group ref={group} visible={false}>
      <CharacterModel equipped={actor.player.equipped} motion={motion} />
    </group>
  );
}

/** Soft black disc. */
const SHADE = (() => {
  const geo = new RingGeometry(0, 0.72, 20, 4).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const rgba = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) rgba[i * 4 + 3] = 0.6 * clamp01(1 - Math.hypot(pos.getX(i), pos.getZ(i)) / 0.72) ** 1.2;
  geo.setAttribute("color", new Float32BufferAttribute(rgba, 4));
  return geo;
})();

/** Shadows and clapping gloves for everybody, in two draw calls. */
function Extras({ actors, acts, clock }: { actors: Actor[]; acts: Acts; clock: SceneProps["clock"] }) {
  const shades = useRef<InstancedMesh>(null);
  const gloves = useRef<InstancedMesh>(null);
  useFrame(() => {
    if (!shades.current || !gloves.current) return;
    const t = clock();
    for (let i = 0; i < actors.length; i++) {
      const act = acts.current[i];
      const spot = actors[i].forward && act.z > 0.8 ? actors[i].forward : actors[i].spot;
      // Shrinks while its owner is in the air.
      const air = Math.max(0, act.y - (spot?.[1] ?? 0));
      helper.rotation.set(0, 0, 0);
      helper.position.set(act.x, Math.min(act.y, spot?.[1] ?? 0) + 0.03, act.z);
      helper.scale.setScalar(act.visible ? Math.max(0.25, 1 - air * 0.12) : 0.0001);
      helper.updateMatrix();
      shades.current.setMatrixAt(i, helper.matrix);
      const gloved = act.visible && act.clapping && !HAS_HANDS.has(actors[i].player.equipped.character);
      const open = Math.abs(Math.sin(t * 9 + i * 1.7)) ** 0.7;
      for (const side of [-1, 1]) {
        const x = side * (0.07 + open * 0.2);
        const [sin, cos] = [Math.sin(act.turn), Math.cos(act.turn)];
        helper.position.set(act.x + x * cos + 0.68 * sin, act.y + 0.46, act.z + 0.68 * cos - x * sin);
        helper.rotation.set(-0.35, act.turn, -side * (0.15 + open * 0.5), "YXZ");
        helper.scale.setScalar(gloved ? 1.15 : 0.0001);
        helper.updateMatrix();
        gloves.current.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), helper.matrix);
      }
    }
    shades.current.instanceMatrix.needsUpdate = true;
    gloves.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={shades} args={[SHADE, undefined, actors.length]} frustumCulled={false} renderOrder={1}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={gloves} args={[GLOVE, undefined, actors.length * 2]} frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={0.6} emissive="#fff1dc" emissiveIntensity={0.12} />
      </instancedMesh>
    </>
  );
}

const CLOUD = (() => {
  const kit = new Kit();
  for (const [x, y, z, r] of [[0, 0.05, 0, 0.34], [-0.33, -0.03, 0.02, 0.24], [0.34, -0.02, 0, 0.26], [0.13, 0.17, -0.05, 0.26], [-0.16, 0.13, 0.04, 0.24]]) {
    kit.ball(r, { at: [x, y, z], color: "#8f9cb8", top: "#eef3ff" }, 14);
  }
  // A sleepy little face: it does not mean any harm.
  for (const x of [-0.12, 0.12]) kit.ball(0.035, { at: [x, 0.02, 0.33], color: "#3a4160", scale: [1.2, 0.8, 0.5] }, 8);
  for (const x of [-0.22, 0.22]) kit.ball(0.045, { at: [x, -0.05, 0.3], color: "#ff9fb0", scale: [1.2, 0.7, 0.5] }, 8);
  return kit.build();
})();

const RAINBOW = (() => {
  const geo = new RingGeometry(0.5, 0.95, 28, 6, 0, Math.PI);
  const bands = ["#a77bf0", "#5b9cff", "#4cd38a", "#ffe066", "#ffa04d", "#ff5f6d"].map((c) => new Color(c));
  const pos = geo.attributes.position;
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const band = clamp01((Math.hypot(pos.getX(i), pos.getY(i)) - 0.5) / 0.45) * 5;
    bands[Math.round(band)].toArray(colors, i * 3);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
})();

const DROP = new SphereGeometry(0.032, 6, 5).scale(1, 2, 1);
const DROPS = 14;

function RainCloud({ cast, script, clock }: SceneProps) {
  const group = useRef<Group>(null);
  const drops = useRef<InstancedMesh>(null);
  const bow = useRef<Mesh>(null);
  const cloud = useRef<Cloud>({ visible: false, spot: [0, 0, 0], rain: 0, rainbow: 0, size: 0 });
  const falls = useMemo(() => {
    const random = seeded(5);
    return Array.from({ length: DROPS }, () => ({ x: (random() - 0.5) * 0.95, z: (random() - 0.5) * 0.35 + 0.1, late: random(), speed: 1.3 + random() * 0.5 }));
  }, []);
  useFrame(() => {
    if (!group.current || !drops.current || !bow.current) return;
    const t = clock();
    const c = cloudOf(cast, script, t, cloud.current);
    group.current.visible = c.visible;
    if (!c.visible) return;
    group.current.position.set(c.spot[0] + Math.sin(t * 0.9) * 0.06, c.spot[1] + 2.2 + Math.sin(t * 1.7) * 0.05, c.spot[2] + 0.1);
    group.current.scale.setScalar(Math.max(0.001, c.size));
    falls.forEach((f, i) => {
      const k = (t * f.speed + f.late) % 1;
      helper.rotation.set(0, 0, 0);
      helper.position.set(f.x, -0.2 - k * 1.95, f.z);
      helper.scale.setScalar(Math.max(0.0001, c.rain));
      helper.updateMatrix();
      drops.current?.setMatrixAt(i, helper.matrix);
    });
    drops.current.instanceMatrix.needsUpdate = true;
    bow.current.visible = c.rainbow > 0.01;
    bow.current.scale.setScalar(Math.max(0.001, c.rainbow));
    (bow.current.material as MeshBasicMaterial).opacity = c.rainbow * 0.9;
  });
  return (
    <group ref={group} visible={false}>
      <mesh geometry={CLOUD}>
        <meshStandardMaterial vertexColors roughness={0.9} emissive="#9fb0d8" emissiveIntensity={0.25} />
      </mesh>
      <mesh ref={bow} geometry={RAINBOW} position={[0, 0.02, -0.2]}>
        <meshBasicMaterial vertexColors transparent side={2} toneMapped={false} />
      </mesh>
      <instancedMesh ref={drops} args={[DROP, undefined, DROPS]} frustumCulled={false}>
        <meshBasicMaterial color="#8fd0ff" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

const STAR = (() => {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.34 : 0.17;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).center();
})();

/** Floats down to the MVP. A star and not a crown, because it goes with every hat. */
function MvpStar({ index, acts, script, clock }: { index: number; acts: Acts } & Omit<SceneProps, "cast">) {
  const group = useRef<Group>(null);
  const star = useRef<Mesh>(null);
  useFrame(() => {
    const act = acts.current[index];
    if (!group.current || !star.current || !act) return;
    const t = clock();
    const k = clamp01((t - script.at.mvp - 0.75) / 0.7);
    group.current.visible = k > 0;
    group.current.position.set(act.x, act.y + 2.35 + (1 - k) ** 2 * 3 + Math.sin(t * 2) * 0.06, act.z);
    star.current.rotation.y = Math.sin(t * 1.6) * 0.7 + (1 - k) * 12;
  });
  return (
    <group ref={group} visible={false}>
      <mesh geometry={POOL} scale={0.85} position={[0, 0, -0.15]}>
        <meshBasicMaterial color="#ffb347" vertexColors transparent opacity={0.4} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={star} geometry={STAR}>
        <meshStandardMaterial color="#ffd04a" emissive="#ff9d1f" emissiveIntensity={0.55} roughness={0.25} />
      </mesh>
    </group>
  );
}

const WEED = (() => {
  const kit = new Kit();
  const random = seeded(3);
  for (let i = 0; i < 13; i++) {
    const ring: BufferGeometry = new TorusGeometry(0.3 + random() * 0.14, 0.018, 4, 14, 4 + random() * 2);
    kit.add(ring, { turn: [random() * 6, random() * 6, random() * 6], color: ["#b98a4e", "#8f6433", "#d3a868"][i % 3] });
  }
  kit.add(new CylinderGeometry(0.02, 0.02, 0.5, 5), { turn: [1, 0.4, 0.8], color: "#8f6433" });
  return kit.build();
})();
const WEED_EVERY = 9;
const WEED_TAKES = 4.6;

/** Nobody scored: something has to cross that quiet stage. */
function Tumbleweed({ script, clock, z }: Omit<SceneProps, "cast"> & { z: number }) {
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (!mesh.current) return;
    const since = clock() - script.at.land - 0.3;
    const k = (since % WEED_EVERY) / WEED_TAKES;
    mesh.current.visible = since > 0 && k < 1;
    const x = -6.5 + k * 13;
    mesh.current.position.set(x, 0.45 + Math.abs(Math.sin(k * Math.PI * 5)) * 0.55, z);
    mesh.current.rotation.set(0.3, 0, -x * 1.9);
  });
  return (
    <mesh ref={mesh} geometry={WEED} visible={false}>
      <meshStandardMaterial vertexColors roughness={1} />
    </mesh>
  );
}

/** Works out this frame for everybody. Comes first in the tree, so it runs before the players read it. */
function Director({ cast, script, clock, acts }: SceneProps & { acts: Acts }) {
  useFrame(() => {
    const t = clock();
    cast.actors.forEach((actor, i) => {
      acts.current[i] = actOf(actor, cast, script, t, acts.current[i] ?? newAct());
    });
  });
  return null;
}

export default function Actors({ cast, script, clock, pitchRef }: SceneProps & { pitchRef: RefObject<number> }) {
  const acts = useRef<Act[]>([]);
  const mvp = cast.actors.findIndex((a) => a.forward);
  return (
    <>
      <Director cast={cast} script={script} clock={clock} acts={acts} />
      {cast.actors.map((actor, i) => (
        <Player key={actor.player.playerId} actor={actor} index={i} acts={acts} pitchRef={pitchRef} />
      ))}
      <Extras actors={cast.actors} acts={acts} clock={clock} />
      <RainCloud cast={cast} script={script} clock={clock} />
      {mvp >= 0 && <MvpStar index={mvp} acts={acts} script={script} clock={clock} />}
      {cast.kind === "nobody" && (
        <Tumbleweed script={script} clock={clock} z={Math.max(...cast.actors.map((a) => a.spot[2])) + 1.1} />
      )}
    </>
  );
}
