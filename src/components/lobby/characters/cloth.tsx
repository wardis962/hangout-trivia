"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { DoubleSide, Quaternion, Vector3, type BufferGeometry, type Group, type Texture } from "three";

/** Cloth at rest. `hang` says for every point how far down it is: 0 is held in place, 1 is the free hem. */
export interface Sheet {
  geometry: BufferGeometry;
  hang: Float32Array;
}

/** Sideways, forward, turned around the middle, and puffed out. */
type Sway = [number, number, number, number];

/** A push from outside, like a hand that flicks the cloth. Used up by the next frame. */
export type Flick = RefObject<Sway>;

const ROWS = 5;
/** Lower rows are looser, so a movement runs down the cloth like a wave. */
const STIFF = [0, 170, 125, 95, 75];
const DAMPING = 0.42;
const LIMIT: Sway = [0.3, 0.3, 0.4, 0.4];
const clamp = (v: number, max: number): number => Math.min(max, Math.max(-max, v));

/** Rows of springs, each one following the row above it. */
class Springs {
  private rows = Array.from({ length: ROWS }, (): Sway => [0, 0, 0, 0]);
  private speeds = Array.from({ length: ROWS }, (): Sway => [0, 0, 0, 0]);
  private last: Vector3 | null = null;
  private lastTurn = 0;
  private spot = new Vector3();
  private turn = new Quaternion();
  private ahead = new Vector3();
  private drag: Sway = [0, 0, 0, 0];
  /** How hard the air pulls on it right now. */
  rush = 0;

  step(anchor: Group, dt: number, t: number, gain: number, flick: Sway | null): void {
    anchor.getWorldPosition(this.spot);
    anchor.getWorldQuaternion(this.turn);
    this.ahead.set(0, 0, 1).applyQuaternion(this.turn);
    const facing = Math.atan2(this.ahead.x, this.ahead.z);
    if (!this.last) {
      this.last = this.spot.clone();
      this.lastTurn = facing;
    }
    const speed = this.last.subVectors(this.spot, this.last).divideScalar(Math.max(dt, 0.001)).clampLength(0, 5);
    const rise = speed.y;
    speed.applyQuaternion(this.turn.invert());
    const spun = Math.atan2(Math.sin(facing - this.lastTurn), Math.cos(facing - this.lastTurn)) / Math.max(dt, 0.001);
    this.lastTurn = facing;
    this.rush += (Math.min(1, speed.length() / 3) - this.rush) * (1 - Math.exp(-6 * dt));

    // The cloth stays behind, and a fall or a fast turn lifts it.
    this.drag[0] = -speed.x * 0.022 + Math.sin(t * 1.3) * 0.006;
    this.drag[1] = -speed.z * 0.022 + Math.sin(t * 1.7 + 1) * 0.005;
    this.drag[2] = clamp(-spun * 0.014, 0.12);
    this.drag[3] = clamp(-rise * 0.028, 0.07) + Math.min(0.07, Math.abs(spun) * 0.009);
    this.last.copy(this.spot);

    for (let r = 1; r < ROWS; r++) {
      const k = STIFF[r];
      for (let c = 0; c < 4; c++) {
        const goal = this.rows[r - 1][c] + this.drag[c] * gain;
        if (flick) this.speeds[r][c] += (flick[c] * r) / (ROWS - 1);
        this.speeds[r][c] += ((goal - this.rows[r][c]) * k - this.speeds[r][c] * 2 * DAMPING * Math.sqrt(k)) * dt;
        this.rows[r][c] = clamp(this.rows[r][c] + this.speeds[r][c] * dt, LIMIT[c]);
      }
    }
  }

  at(hang: number, channel: number): number {
    const f = Math.min(1, hang) * (ROWS - 1);
    const r = Math.min(ROWS - 2, Math.floor(f));
    return this.rows[r][channel] + (this.rows[r + 1][channel] - this.rows[r][channel]) * (f - r);
  }
}

/** Angle, radius and height of every point at rest, worked out once per sheet and shared by everyone who wears it. */
const measured = new WeakMap<Sheet, Float32Array>();
function measure(sheet: Sheet): Float32Array {
  const known = measured.get(sheet);
  if (known) return known;
  const rest = sheet.geometry.attributes.position;
  const polar = new Float32Array(rest.count * 3);
  for (let i = 0; i < rest.count; i++) {
    polar[i * 3] = Math.atan2(rest.getX(i), rest.getZ(i));
    polar[i * 3 + 1] = Math.hypot(rest.getX(i), rest.getZ(i));
    polar[i * 3 + 2] = rest.getY(i);
  }
  measured.set(sheet, polar);
  return polar;
}

/** Moves every point of a sheet to where the springs say it is. `solid` is the body the cloth cannot enter. */
function drape(sheet: Sheet, moved: BufferGeometry, springs: Springs, t: number, solid: number): void {
  const polar = measure(sheet);
  const now = moved.attributes.position;
  const out = now.array;
  const ripple = 0.007 + springs.rush * 0.02;
  const phase = t * 4 + springs.rush * 2;
  // Points in one row share these, and rows come one after the other.
  let h = -1;
  let dx = 0;
  let dz = 0;
  let twist = 0;
  let puff = 0;
  for (let i = 0; i < sheet.hang.length; i++) {
    if (sheet.hang[i] !== h) {
      h = sheet.hang[i];
      dx = springs.at(h, 0);
      dz = springs.at(h, 1);
      twist = springs.at(h, 2);
      puff = springs.at(h, 3);
    }
    if (h <= 0) continue;
    const reach = polar[i * 3 + 1];
    const angle = polar[i * 3] + twist;
    const r = reach * (1 + puff) + Math.sin(angle * 5 + phase - h * 5) * ripple * h;
    let x = Math.sin(angle) * r + dx;
    let z = Math.cos(angle) * r + dz;
    const from = Math.sqrt(x * x + z * z);
    const least = Math.min(solid, reach);
    if (from < least && from > 0.001) {
      x *= least / from;
      z *= least / from;
    }
    out[i * 3] = x;
    // Cloth does not stretch: what swings out also comes up.
    out[i * 3 + 1] = polar[i * 3 + 2] + (dx * dx + dz * dz) * 0.9 + Math.max(0, puff) * h * 0.25;
    out[i * 3 + 2] = z;
  }
  now.needsUpdate = true;
}

interface ClothProps {
  sheet: Sheet;
  /** Tassels along the hem, in their own colors. */
  trim?: Sheet;
  map?: Texture;
  color?: string;
  emissive?: string;
  /** How much it gives. 1 is a scarf. */
  gain?: number;
  /** Radius around the middle that stays free of cloth. */
  solid?: number;
  flick?: Flick;
}

/** Cloth that trails behind, swings and settles by itself, from how its parent moves. */
export function Cloth({ sheet, trim, map, color, emissive, gain = 1, solid = 0, flick }: ClothProps) {
  const anchor = useRef<Group>(null);
  const [springs] = useState(() => new Springs());
  const [cloth] = useState(() => sheet.geometry.clone());
  const [fringe] = useState(() => trim?.geometry.clone());
  useEffect(
    () => () => {
      cloth.dispose();
      fringe?.dispose();
    },
    [cloth, fringe],
  );
  useFrame(({ clock }, delta) => {
    if (!anchor.current) return;
    const t = clock.elapsedTime;
    const push = flick?.current;
    springs.step(anchor.current, Math.min(delta, 0.04), t, gain, push ?? null);
    push?.fill(0);
    drape(sheet, cloth, springs, t, solid);
    cloth.computeVertexNormals();
    if (trim && fringe) drape(trim, fringe, springs, t, solid);
  });
  return (
    <group ref={anchor}>
      <mesh geometry={cloth} frustumCulled={false}>
        <meshStandardMaterial map={map ?? null} color={color ?? "#ffffff"} emissive={emissive ?? "#000000"} roughness={0.85} side={DoubleSide} />
      </mesh>
      {fringe && (
        <mesh geometry={fringe} frustumCulled={false}>
          <meshStandardMaterial vertexColors roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}
