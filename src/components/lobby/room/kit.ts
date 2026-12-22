import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Vec3 = [number, number, number];

export interface Placing {
  at?: Vec3;
  turn?: Vec3;
  scale?: Vec3;
}

export interface Paint extends Placing {
  color: string;
  /** Color at the top, fading from `color` at the bottom. */
  top?: string;
}

/** Repeatable random numbers, so the room looks the same for everyone and on every visit. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Collects painted shapes and merges them into one mesh. Color lives in the vertices, so hundreds
 * of pieces cost a single draw call.
 */
export class Kit {
  private parts: BufferGeometry[] = [];
  private frames: Matrix4[] = [new Matrix4()];

  /** `grounded` darkens surfaces near the floor a little, like light does in a real corner. */
  constructor(private grounded = false) {}

  /** Everything drawn inside `draw` is placed relative to this spot. */
  within(place: Placing, draw: () => void): void {
    this.frames.push(this.frames[this.frames.length - 1].clone().multiply(toMatrix(place)));
    draw();
    this.frames.pop();
  }

  add(source: BufferGeometry, paint: Paint): void {
    const geo = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(geo.attributes)) {
      if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    }
    geo.computeBoundingBox();
    const low = geo.boundingBox?.min.y ?? 0;
    const height = (geo.boundingBox?.max.y ?? 1) - low || 1;
    const local = geo.attributes.position.clone();
    geo.applyMatrix4(this.frames[this.frames.length - 1].clone().multiply(toMatrix(paint)));

    const world = geo.attributes.position;
    const base = new Color(paint.color);
    const top = new Color(paint.top ?? paint.color);
    const c = new Color();
    const colors = new Float32Array(world.count * 3);
    for (let i = 0; i < world.count; i++) {
      c.copy(base).lerp(top, (local.getY(i) - low) / height);
      if (this.grounded && world.getY(i) > 0.03) c.multiplyScalar(0.68 + 0.32 * Math.min(1, world.getY(i) / 0.55));
      c.toArray(colors, i * 3);
    }
    geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
    this.parts.push(geo);
  }

  /** Soft-edged box. One segment is enough for trim and stones; cushions use more. */
  soft(size: Vec3, paint: Paint, radius = 0.06, segments = 1): void {
    this.add(new RoundedBoxGeometry(...size, segments, Math.min(radius, ...size.map((s) => s / 2 - 0.001))), paint);
  }

  box(size: Vec3, paint: Paint): void {
    this.add(new BoxGeometry(...size), paint);
  }

  tube(top: number, bottom: number, height: number, paint: Paint, sides = 14, open = false): void {
    this.add(new CylinderGeometry(top, bottom, height, sides, 1, open), paint);
  }

  ball(radius: number, paint: Paint, detail = 12): void {
    this.add(new SphereGeometry(radius, detail, Math.max(4, Math.round(detail * 0.7))), paint);
  }

  ring(radius: number, thickness: number, paint: Paint, sides = 20): void {
    this.add(new TorusGeometry(radius, thickness, 6, sides), paint);
  }

  /** Spun profile: [radius, height] pairs from bottom to top. */
  spin(profile: [number, number][], paint: Paint, sides = 16): void {
    this.add(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides), paint);
  }

  /** Lies on the floor. */
  floorRect(w: number, d: number, radius: number, paint: Paint): void {
    if (radius === 0) return this.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), paint);
    this.add(new ShapeGeometry(roundedRect(w, d, radius), 8).rotateX(-Math.PI / 2), paint);
  }

  floorOval(rx: number, rz: number, paint: Paint): void {
    this.add(new CircleGeometry(1, 40).scale(rx, rz, 1).rotateX(-Math.PI / 2), paint);
  }

  disc(radius: number, paint: Paint, sides = 20): void {
    this.add(new CircleGeometry(radius, sides), paint);
  }

  /** Flat polygon facing the viewer. */
  poly(points: [number, number][], paint: Paint): void {
    this.add(new ShapeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y)))), paint);
  }

  build(): BufferGeometry {
    const merged = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return merged;
  }
}

function toMatrix({ at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] }: Placing): Matrix4 {
  return new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...scale));
}

export function roundedRect(w: number, h: number, r: number): Shape {
  const x = w / 2;
  const y = h / 2;
  const s = new Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Soft contact shadows, merged into one mesh. Vertex alpha fades each one out at its edge. */
export function contactShadows(spots: { x: number; z: number; w: number; d: number }[]): BufferGeometry {
  const SPILL = 0.45;
  return mergeGeometries(
    spots.map(({ x, z, w, d }) => {
      const geo = new PlaneGeometry(w + SPILL * 2, d + SPILL * 2, 14, 14).rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const rgba = new Float32Array(pos.count * 4);
      for (let i = 0; i < pos.count; i++) {
        const outX = Math.max(0, Math.abs(pos.getX(i)) - w / 2 + 0.1);
        const outZ = Math.max(0, Math.abs(pos.getZ(i)) - d / 2 + 0.1);
        rgba[i * 4 + 3] = 0.5 * Math.max(0, 1 - Math.hypot(outX, outZ) / (SPILL + 0.1)) ** 1.6;
      }
      geo.setAttribute("color", new Float32BufferAttribute(rgba, 4));
      return geo.translate(x, 0.024, z);
    }),
  );
}

/** Painted light: additive discs that fade to nothing. Costs far less than a real light. */
export function glowDiscs(spots: { at: Vec3; rx: number; ry: number; color: string; strength: number; flat: boolean }[]): BufferGeometry {
  return mergeGeometries(
    spots.map(({ at, rx, ry, color, strength, flat }) => {
      const geo = new RingGeometry(0, 1, 28, 8);
      const pos = geo.attributes.position;
      const c = new Color(color);
      const rgb = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const k = strength * Math.max(0, 1 - Math.hypot(pos.getX(i), pos.getY(i))) ** 2.2;
        rgb.set([c.r * k, c.g * k, c.b * k], i * 3);
      }
      geo.setAttribute("color", new Float32BufferAttribute(rgb, 3));
      geo.scale(rx, ry, 1);
      if (flat) geo.rotateX(-Math.PI / 2);
      return geo.translate(...at);
    }),
  );
}
