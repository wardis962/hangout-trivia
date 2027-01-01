// Soft round things that always face the camera: clouds, dust, glows and glints. One draw call for a whole pool.
import { AdditiveBlending, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial } from "three";

const VERTEX = /* glsl */ `
  attribute vec3 iAt;
  attribute vec3 iSize;
  attribute vec4 iTint;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vSeed;
  void main() {
    vUv = uv * 2.0 - 1.0;
    vTint = iTint;
    vSeed = iSize.z;
    vec4 mv = modelViewMatrix * vec4(iAt, 1.0);
    mv.xy += position.xy * iSize.xy * 2.0;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vSeed;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    float d = length(vUv);
    #ifdef CLOUD
      vec2 p = vUv * 2.1 + vSeed * 17.0;
      float n = noise(p) * 0.6 + noise(p * 2.3) * 0.3 + noise(p * 5.1) * 0.1;
      float a = smoothstep(1.0, 0.25, d + (n - 0.25) * 0.75);
      // Lit from above.
      vec3 c = vTint.rgb * (0.78 + 0.3 * smoothstep(-0.7, 0.7, vUv.y + (n - 0.5) * 0.8));
    #else
      float a = pow(max(0.0, 1.0 - d), 2.4);
      vec3 c = vTint.rgb;
    #endif
    gl_FragColor = vec4(c, a * vTint.a);
    if (gl_FragColor.a < 0.003) discard;
    #include <colorspace_fragment>
  }`;

const tint = new Color();

export class Sprites extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  private readonly at: InstancedBufferAttribute;
  private readonly size: InstancedBufferAttribute;
  private readonly paint: InstancedBufferAttribute;

  constructor(readonly amount: number, kind: "cloud" | "glow") {
    const quad = new PlaneGeometry(1, 1);
    const geo = new InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute("position", quad.attributes.position);
    geo.setAttribute("uv", quad.attributes.uv);
    geo.instanceCount = amount;
    const attribute = (n: number): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(amount * n), n).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    const at = attribute(3);
    const size = attribute(3);
    const paint = attribute(4);
    geo.setAttribute("iAt", at);
    geo.setAttribute("iSize", size);
    geo.setAttribute("iTint", paint);
    super(
      geo,
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        defines: kind === "cloud" ? { CLOUD: 1 } : {},
        transparent: true,
        depthWrite: false,
        blending: kind === "cloud" ? NormalBlending : AdditiveBlending,
      }),
    );
    this.at = at;
    this.size = size;
    this.paint = paint;
    this.frustumCulled = false;
  }

  /** `alpha` 0 hides it. Call `send` after the last one. */
  put(i: number, x: number, y: number, z: number, w: number, h: number, color: string | Color, alpha: number, seed = i): void {
    this.at.setXYZ(i, x, y, z);
    const on = alpha > 0.003;
    this.size.setXYZ(i, on ? w : 0, on ? h : 0, (seed * 0.618) % 1);
    tint.set(color);
    this.paint.setXYZW(i, tint.r, tint.g, tint.b, alpha);
  }

  send(): void {
    this.at.needsUpdate = true;
    this.size.needsUpdate = true;
    this.paint.needsUpdate = true;
  }

  free(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

interface Grain {
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  alpha: number;
}

export interface Puff {
  x: number;
  y: number;
  z?: number;
  /** How far around that they start. */
  wide?: number;
  deep?: number;
  /** Outward speed. */
  speed?: number;
  lift?: number;
  life?: number;
  size?: number;
  color?: string;
  alpha?: number;
}

/** Throws handfuls of sprites. */
export class Thrower {
  readonly sprites: Sprites;
  private grains: Grain[] = [];
  private next = 0;

  constructor(amount: number, private kind: "cloud" | "glow") {
    this.sprites = new Sprites(amount, kind);
    this.sprites.renderOrder = kind === "cloud" ? 4 : 6;
  }

  burst(n: number, { x, y, z = 0, wide = 0.5, deep = 0.5, speed = 1, lift = 0.4, life = 0.9, size = 0.4, color = "#efe0c8", alpha = 0.5 }: Puff): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const fast = speed * (0.5 + Math.random() * 0.8);
      this.grains[this.next] = {
        age: 0,
        life: life * (0.65 + Math.random() * 0.6),
        x: x + Math.cos(a) * wide,
        y: y + Math.random() * 0.1,
        z: z + Math.sin(a) * deep,
        vx: Math.cos(a) * fast,
        vy: lift * (0.4 + Math.random()),
        vz: Math.sin(a) * fast,
        size: size * (0.6 + Math.random() * 0.7),
        color,
        alpha,
      };
      this.next = (this.next + 1) % this.sprites.amount;
    }
  }

  step(dt: number): void {
    for (let i = 0; i < this.sprites.amount; i++) {
      const g = this.grains[i];
      if (!g || g.age >= g.life) {
        this.sprites.put(i, 0, -99, 0, 0, 0, "#000", 0);
        continue;
      }
      g.age += dt;
      const slow = Math.exp(-(this.kind === "cloud" ? 3 : 1.6) * dt);
      g.vx *= slow;
      g.vz *= slow;
      if (this.kind === "glow") g.vy -= 1.2 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      const k = Math.min(1, g.age / g.life);
      const size = this.kind === "cloud" ? g.size * (0.5 + 1.2 * Math.sqrt(k)) : g.size * (1 - k);
      this.sprites.put(i, g.x, g.y, g.z, size, size, g.color, g.alpha * (this.kind === "cloud" ? (1 - k) ** 1.4 : 1), i);
    }
    this.sprites.send();
  }
}
