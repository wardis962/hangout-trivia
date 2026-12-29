// The script of the show: what happens at which second. Everything on screen is worked out from
// this and the time, so skipping, dropped frames or a sleeping tab always land in the right place.
import type { SoundName } from "@/lib/sound";
import { type Actor, type Cast, type Role, type Vec3 } from "./cast";

export type BeatName = "intro" | "third" | "second" | "losers" | "drums" | "land" | "mvp" | "wide" | "card";

export interface Beat {
  name: BeatName;
  at: number;
}

export interface Script {
  beats: Beat[];
  /** When it happens. Infinity for things this show does not have. */
  at: Record<BeatName, number>;
  /** Everything has arrived. Skipping jumps here. */
  end: number;
  cues: { at: number; sound: SoundName }[];
}

/** Seconds a winner takes to fall from above. */
export const DROP = 0.5;
export const RISE = 0.85;

export function scriptOf(cast: Cast): Script {
  const beats: Beat[] = [{ name: "intro", at: 0 }];
  const cues: Script["cues"] = [0.25, 0.6, 0.95].map((at) => ({ at, sound: "spotlight" }));
  const has = (role: Role): boolean => cast.steps.some((s) => s.role === role);
  let t = 1.8;
  const beat = (name: BeatName, lasts: number): number => {
    const at = t;
    beats.push({ name, at });
    t += lasts;
    return at;
  };
  if (cast.kind === "nobody") {
    const lights = beat("land", 3);
    cues.push({ at: lights, sound: "spotlight" }, { at: lights + 0.5, sound: "boing" });
  } else {
    if (has("third")) cues.push({ at: beat("third", 1.25), sound: "riser" });
    if (has("second")) cues.push({ at: beat("second", 1.25), sound: "riser" });
    if (cast.kind === "match") cues.push({ at: beat("losers", 2.4), sound: "spotlight" });
    const drums = beat("drums", 1.6);
    const land = beat("land", cast.kind === "solo" ? 1.7 : 2.1);
    cues.push({ at: drums + 0.25, sound: "drumroll" }, { at: land, sound: "thud" }, { at: land + 0.1, sound: "fanfare" });
    if (has("mvp")) cues.push({ at: beat("mvp", 2.3) + 0.2, sound: "win" });
  }
  const wide = beat("wide", 0.75);
  beat("card", 0.75);
  const at: Script["at"] = {
    intro: 0, third: Infinity, second: Infinity, losers: Infinity, drums: Infinity, land: Infinity, mvp: Infinity, wide, card: Infinity,
  };
  for (const b of beats) at[b.name] = b.at;
  return { beats, at, end: t, cues };
}

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const smooth = (v: number): number => {
  const u = clamp01(v);
  return u * u * (3 - 2 * u);
};
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Shoots a little past the end and settles. */
const overshoot = (v: number): number => {
  const u = clamp01(v) - 1;
  return 1 + 2.4 * u * u * u + 1.4 * u * u;
};
/** A wobble that starts at full strength and dies out. */
const settle = (since: number, fade: number, speed: number): number =>
  since < 0 ? 0 : Math.exp(-since * fade) * Math.cos(since * speed);

/** 0: under the floor, 1: all the way up. */
export function riseOf(role: Role, cast: Cast, script: Script, t: number): number {
  if (role === "third" || role === "second") return overshoot((t - script.at[role]) / RISE);
  if (role === "mvp") return overshoot((t - script.at.mvp) / 0.55);
  // The top step grumbles up during the drumroll, so there is something to stare at.
  if (cast.kind === "solo") return smooth((t - script.at.drums) / 1.05);
  return overshoot((t - script.at.land + 0.1) / RISE);
}

/** How far the top step is pushed down by whoever lands on it. */
export function dentOf(role: Role, cast: Cast, script: Script, t: number): number {
  return role === "first" && cast.kind === "solo" ? 0.16 * settle(t - script.at.land, 6, 17) : 0;
}

export interface Act {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  /** Below 1 is flat, above 1 is long. */
  stretch: number;
  turn: number;
  moving: boolean;
  pose: "idle" | "thinking" | "cheer" | "slump";
  clapping: boolean;
}

/** Seconds before the crowd has run in from the sides. */
const RUN_IN = 0.95;

export function actOf(actor: Actor, cast: Cast, script: Script, t: number, out: Act): Act {
  const [x, y, z] = actor.spot;
  const { at } = script;
  out.x = x;
  out.y = y;
  out.z = z;
  out.stretch = 1;
  out.turn = 0;
  out.moving = false;
  out.pose = "idle";
  out.clapping = false;
  out.visible = true;
  if (cast.kind === "nobody") {
    out.visible = t >= at.land;
    // Everyone looks around: was that it?
    out.pose = Math.sin(t * 0.7 + actor.order * 1.9) > -0.2 ? "thinking" : "idle";
    return out;
  }
  if (actor.role === "third" || actor.role === "second") {
    const since = t - at[actor.role];
    out.visible = since >= 0;
    out.y = y * riseOf(actor.role, cast, script, t) - (1 - clamp01(since / 0.2)) * 0.4;
    out.pose = since > 0.35 && since < 1.5 ? "cheer" : "idle";
    out.clapping = since >= 1.5;
  } else if (actor.role === "first" && cast.kind === "solo") {
    const since = t - at.land - actor.order * 0.08;
    out.visible = since >= -DROP;
    if (since < 0) {
      out.y = y + 7.5 * (1 - (1 + since / DROP) ** 2);
      out.stretch = 1.28;
    } else {
      out.y = y - dentOf("first", cast, script, t);
      out.stretch = 1 - 0.45 * settle(since, 6.5, 15);
      out.pose = since > 0.4 ? "cheer" : "idle";
    }
  } else if (actor.role === "first") {
    const since = t - at.land;
    out.visible = since >= -0.1;
    out.y = y * riseOf("first", cast, script, t);
    out.pose = since > 0.45 ? "cheer" : "idle";
    if (actor.forward) {
      const u = smooth((t - at.mvp - 0.3) / 0.6);
      out.x = mix(x, actor.forward[0], u);
      out.y = mix(out.y, actor.forward[1], u) + Math.sin(u * Math.PI) * 0.9;
      out.z = mix(z, actor.forward[2], u);
      out.stretch = 1 - 0.3 * settle(t - at.mvp - 0.9, 7, 15);
    }
  } else if (cast.kind === "match") {
    // The other team is there from its own moment on, being good sports.
    out.visible = t >= at.losers;
    out.clapping = t >= at.losers + 0.5;
  } else {
    const u = clamp01((t - at.land - 0.55 - actor.order * 0.06) / RUN_IN);
    const side = x === 0 ? (actor.order % 2 === 0 ? -1 : 1) : Math.sign(x);
    out.visible = u > 0;
    out.x = mix(x + side * 7, x, 1 - (1 - u) ** 2);
    out.moving = u > 0 && u < 0.97;
    out.turn = (-side * Math.PI * (1 - smooth((u - 0.75) / 0.25))) / 2;
    out.clapping = u >= 1;
  }
  if (actor.last && soaked(actor, cast, script, t)) {
    out.pose = "slump";
    out.clapping = false;
  }
  if (out.clapping) out.y += Math.abs(Math.sin(t * 5 + actor.order * 1.3)) * 0.07;
  // Everyone stands a little turned toward the winner.
  if (!out.moving && actor.role === "floor") out.turn += -out.x * 0.05;
  return out;
}

/** The cloud rains, then makes up for it with a rainbow, then moves on to the next one. */
const CLOUD_TURN = 8;
const RAIN = 5;
const CLOUD_MOVE = 1.1;

export interface Cloud {
  visible: boolean;
  spot: Vec3;
  /** 0 to 1. */
  rain: number;
  rainbow: number;
  /** Grows as it arrives for the first time. */
  size: number;
}

const cloudStart = (script: Script): number => script.at.wide - 0.2;

function visiting(cast: Cast, turn: number): Actor {
  const wet = cast.actors.filter((a) => a.last);
  return wet[((turn % wet.length) + wet.length) % wet.length];
}

export function cloudOf(cast: Cast, script: Script, t: number, out: Cloud): Cloud {
  const since = t - cloudStart(script);
  out.visible = since > 0 && cast.actors.some((a) => a.last);
  if (!out.visible) return out;
  const turn = Math.floor(since / CLOUD_TURN);
  const into = since - turn * CLOUD_TURN;
  const now = visiting(cast, turn).spot;
  const before = turn > 0 ? visiting(cast, turn - 1).spot : now;
  const k = smooth(into / CLOUD_MOVE);
  out.spot[0] = mix(before[0], now[0], k);
  out.spot[1] = mix(before[1], now[1], k);
  out.spot[2] = mix(before[2], now[2], k);
  out.size = overshoot(since / 0.6);
  const arrived = turn > 0 ? CLOUD_MOVE : 0.4;
  out.rain = clamp01((into - arrived) * 4) * clamp01((RAIN - into) * 2);
  out.rainbow = smooth((into - RAIN) / 0.7) * clamp01((CLOUD_TURN - into) * 2.5);
  return out;
}

const probe: Cloud = { visible: false, spot: [0, 0, 0], rain: 0, rainbow: 0, size: 0 };

function soaked(actor: Actor, cast: Cast, script: Script, t: number): boolean {
  const cloud = cloudOf(cast, script, t, probe);
  return cloud.visible && cloud.rain > 0.2 && visiting(cast, Math.floor((t - cloudStart(script)) / CLOUD_TURN)) === actor;
}
