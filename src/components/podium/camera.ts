// The camera work. A shot says what has to be in the picture; the distance follows from the screen,
// so the same show fits a phone held upright, a phone on its side and a desktop.
import { GAP, type Cast, type Role, type Vec3 } from "./cast";
import { clamp01, mix, smooth, type BeatName, type Script } from "./timeline";

export const FOV = 32;
/** On wide screens the card sits at the side, otherwise below. */
export const isWide = (width: number, height: number): boolean => width > height * 1.05;

export interface Pose {
  target: Vec3;
  distance: number;
  pitch: number;
  yaw: number;
  /** Moves the picture on the screen, in screen heights. */
  shiftX: number;
  shiftY: number;
}

interface Shot {
  at: number;
  /** Seconds to get here from the shot before. 0 is a cut. */
  glide: number;
  pose: Pose;
  /** Distance is multiplied by this, from the start to the end of the shot. */
  dolly: [number, number];
  lasts: number;
}

/** Part of the screen, from 0 to 1, y downward. */
interface Area {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const HALF_TAN = Math.tan((FOV / 2) * (Math.PI / 180));

/** The closest camera that keeps all points inside the area. */
export function fit(points: Vec3[], pitch: number, yaw: number, aspect: number, area: Area): Pose {
  const target: Vec3 = [0, 1, 2].map((i) => (Math.min(...points.map((p) => p[i])) + Math.max(...points.map((p) => p[i]))) / 2) as Vec3;
  const [sp, cp, sy, cy] = [Math.sin(pitch), Math.cos(pitch), Math.sin(yaw), Math.cos(yaw)];
  const local = points.map((p) => {
    const [x, y, z] = [p[0] - target[0], p[1] - target[1], p[2] - target[2]];
    const flat = -x * sy - z * cy;
    return { right: x * cy - z * sy, up: y * cp + flat * sp, away: flat * cp - y * sp };
  });
  const bounds = (distance: number): { x: [number, number]; y: [number, number] } => {
    // In screen heights, from the middle.
    const on = local.map((p) => {
      const s = 0.5 / (HALF_TAN * Math.max(0.1, distance + p.away));
      return [p.right * s, p.up * s];
    });
    const range = (i: number): [number, number] => [Math.min(...on.map((p) => p[i])), Math.max(...on.map((p) => p[i]))];
    return { x: range(0), y: range(1) };
  };
  const room = { x: (area.right - area.left) * aspect, y: area.bottom - area.top };
  let near = 3;
  let far = 90;
  for (let i = 0; i < 24; i++) {
    const middle = (near + far) / 2;
    const b = bounds(middle);
    if (b.x[1] - b.x[0] <= room.x && b.y[1] - b.y[0] <= room.y) far = middle;
    else near = middle;
  }
  const b = bounds(far);
  return {
    target,
    distance: far,
    pitch,
    yaw,
    shiftX: ((area.left + area.right) / 2 - 0.5) * aspect - (b.x[0] + b.x[1]) / 2,
    shiftY: 0.5 - (area.top + area.bottom) / 2 - (b.y[0] + b.y[1]) / 2,
  };
}

/** Everything a standing player needs: feet, sides and a tall hat. */
const around = ([x, y, z]: Vec3, side = 0.75, up = 2.1, down = 0.25): Vec3[] => [
  [x - side, y - down, z],
  [x + side, y - down, z],
  [x - side, y + up, z],
  [x + side, y + up, z],
];

/** Leaves room for the captions: below, or at the left on a wide screen. */
const SHOW: Area = { left: 0.05, right: 0.95, top: 0.12, bottom: 0.67 };
const SHOW_WIDE: Area = { left: 0.38, right: 0.97, top: 0.1, bottom: 0.92 };

export function shotsOf(cast: Cast, script: Script, width: number, height: number): Shot[] {
  const aspect = width / height;
  const frame = (points: Vec3[], pitch: number, yaw = 0, area = isWide(width, height) ? SHOW_WIDE : SHOW): Pose => fit(points, pitch, yaw, aspect, area);
  const spots = (role: Role): Vec3[] => cast.actors.filter((a) => a.role === role).map((a) => a.spot);
  const shots: Shot[] = [];
  const add = (name: BeatName, glide: number, pose: Pose, dolly: [number, number] = [1.05, 0.97]): void => {
    if (Number.isFinite(script.at[name])) shots.push({ at: script.at[name], glide, pose, dolly, lasts: 0 });
  };

  add("intro", 0, frame([[-3.4, 0, 0], [3.4, 0, 0], [0, 5.2, -2]], 0.1, 0, { ...SHOW, bottom: 0.85 }), [1.25, 1]);
  // On a wide screen there is room to see where the step is; on a phone, go close.
  for (const [role, yaw] of [["third", -0.22], ["second", 0.22]] as const) {
    const lean = cast.steps.filter((s) => s.role === role).length > 1 ? 0 : yaw;
    add(role, 0.55, frame(spots(role).flatMap((s) => around(s, 1, 2.6, 0.9)), 0.2, lean));
  }
  add("losers", 0.6, frame(spots("floor").flatMap((s) => around(s, 0.9, 2)), 0.24, 0.1));
  const top = spots("first");
  if (cast.kind === "nobody") {
    add("land", 0.4, frame(cast.actors.flatMap((a) => around(a.spot, 0.9, 2.2)), 0.26), [1.1, 1]);
  } else {
    const stage = top.flatMap((s) => around(s, 0.9, 2, 1.4));
    add("drums", 0.7, frame(stage, 0.12), [1.35, 0.92]);
    add("land", 0.12, frame(top.flatMap((s) => around(s, 0.95, 2.3, 0.9)), 0.14), [0.98, 1.08]);
  }
  const star = cast.actors.find((a) => a.forward);
  if (star?.forward) add("mvp", 0.7, frame(around(star.forward, 0.95, 2.6, 0.7), 0.2, -0.12), [1.08, 0.97]);

  const everyone = cast.actors.flatMap((a) => around(a.forward ?? a.spot, 0.7, 2.05, 0.5));
  // The names lie in front of the feet.
  for (const a of cast.actors) if (a.role === "floor") everyone.push([a.spot[0], -0.35, a.spot[2] + 0.6]);
  // One or two people look lost in a big frame, but going too close loses the podium.
  const floor: Vec3[] = [[-GAP * 1.6, 0, 1], [GAP * 1.6, 0, 1]];
  if (star?.forward) everyone.push([star.forward[0], star.forward[1] + 2.75, star.forward[2]]);
  const area: Area = isWide(width, height)
    ? { left: 0.03, right: 1 - cardShare(width) - 0.02, top: 0.07, bottom: 0.93 }
    : { left: 0.03, right: 0.97, top: 0.045, bottom: 1 - Math.min(CARD_HEIGHT, cardPixels(cast) / height) - 0.02 };
  add("wide", 1.45, frame([...everyone, ...floor], 0.42, 0, area), [1, 1]);
  shots.forEach((s, i) => (s.lasts = (shots[i + 1]?.at ?? script.end) - s.at));
  return shots;
}

/** Share of the screen height the card may take on a tall screen. */
export const CARD_HEIGHT = 0.5;
/** About how tall the card gets when its list is short. */
const cardPixels = (cast: Cast): number => 215 + cast.actors.length * 40 + (cast.kind === "match" || cast.kind === "draw" ? 50 : 0);
/** Share of the width it takes on a wide one. */
export const cardShare = (width: number): number => Math.min(420, width * 0.44) / width;

function poseIn(shot: Shot, t: number, out: Pose): Pose {
  const k = smooth((t - shot.at) / Math.max(0.1, shot.lasts));
  Object.assign(out, shot.pose);
  out.distance = shot.pose.distance * mix(shot.dolly[0], shot.dolly[1], k);
  return out;
}

const before: Pose = { target: [0, 0, 0], distance: 1, pitch: 0, yaw: 0, shiftX: 0, shiftY: 0 };

export function cameraAt(shots: Shot[], t: number, out: Pose): Pose {
  let i = shots.length - 1;
  while (i > 0 && shots[i].at > t) i--;
  const shot = shots[i];
  poseIn(shot, t, out);
  const k = shot.glide > 0 && i > 0 ? smooth(clamp01((t - shot.at) / shot.glide)) : 1;
  if (k < 1) {
    poseIn(shots[i - 1], t, before);
    out.target = [0, 1, 2].map((n) => mix(before.target[n], shot.pose.target[n], k)) as Vec3;
    out.distance = mix(before.distance, out.distance, k);
    out.pitch = mix(before.pitch, out.pitch, k);
    out.yaw = mix(before.yaw, out.yaw, k);
    out.shiftX = mix(before.shiftX, out.shiftX, k);
    out.shiftY = mix(before.shiftY, out.shiftY, k);
  }
  return out;
}
