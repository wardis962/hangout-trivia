"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CircleGeometry, Euler, IcosahedronGeometry, Quaternion, Vector3, type Group } from "three";
import { BALL_RADIUS, BALL_START, KICK_COOLDOWN_MS, KICK_REACH, isRolling, kicked, roll, type Ball, type Kick } from "@/shared/ball";
import { getSocket } from "@/lib/socket";
import { play } from "@/lib/sound";
import { Kit } from "./room/kit";
import type { LobbyController } from "./useLobbyController";

/** White with twelve dark patches, one on each corner of an icosahedron. */
const BALL = (() => {
  const k = new Kit();
  k.ball(BALL_RADIUS, { color: "#f7f1e6", top: "#ffffff" }, 22);
  const corners = new IcosahedronGeometry(1).attributes.position;
  const seen: Vector3[] = [];
  const out = new Vector3(0, 0, 1);
  const patch = new CircleGeometry(BALL_RADIUS * 0.36, 5);
  // Bent to lie on the ball.
  const at = patch.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, Math.sqrt(BALL_RADIUS ** 2 - at.getX(i) ** 2 - at.getY(i) ** 2) + 0.004);
  for (let i = 0; i < corners.count; i++) {
    const v = new Vector3().fromBufferAttribute(corners, i).normalize();
    if (seen.some((s) => s.distanceTo(v) < 0.1)) continue;
    seen.push(v);
    const e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(out, v));
    k.add(patch.clone(), { turn: [e.x, e.y, e.z], color: "#25252d" });
  }
  return k.build();
})();
const SHADOW = new CircleGeometry(BALL_RADIUS * 1.05, 20).rotateX(-Math.PI / 2);

const axis = new Vector3();
const spin = new Quaternion();

interface FootballProps {
  controller: LobbyController;
  playerId: string;
  /** Out of the way while a game is on. */
  playing: boolean;
}

/** Run into it to kick it. My own kicks show at once, and the server's word replaces them. Mutates refs only. */
export default function Football({ controller, playerId, playing }: FootballProps) {
  const group = useRef<Group>(null);
  const skin = useRef<Group>(null);
  const shadow = useRef<Group>(null);
  const ball = useRef<Ball>(BALL_START);
  const rest = useRef(0);
  /** How far what you see is from where it is. Fades out, so a correction never jumps. */
  const off = useRef({ x: 0, y: 0 });
  const hop = useRef({ age: 9, height: 0 });
  const me = useRef({ x: NaN, y: NaN, nextKick: 0 });

  useEffect(() => {
    const socket = getSocket();
    const put = (next: Ball): void => {
      off.current.x += ball.current.x - next.x;
      off.current.y += ball.current.y - next.y;
      ball.current = { x: next.x, y: next.y, vx: next.vx, vy: next.vy };
      rest.current = 0;
    };
    const onKick = (kick: Kick): void => {
      put(kick);
      if (kick.playerId === playerId) return;
      const hard = Math.hypot(kick.vx, kick.vy) > 4;
      hop.current = { age: 0, height: hard ? 0.5 : 0.1 };
      if (hard) play("kick");
    };
    const ask = (): void => {
      socket.emit("ball:where", put);
    };
    socket.on("lobby:ball", onKick);
    ask();
    return () => {
      socket.off("lobby:ball", onKick);
    };
  }, [playerId]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const g = group.current;
    if (!g || !skin.current || !shadow.current) return;

    const { x, y } = controller.myPosRef.current;
    const step = { x: x - me.current.x, y: y - me.current.y };
    me.current.x = x;
    me.current.y = y;
    const now = performance.now();
    const away = { x: ball.current.x - x, y: ball.current.y - y };
    const far = Math.hypot(away.x, away.y);
    if (!playing && far < KICK_REACH && now > me.current.nextKick) {
      const speed = Math.hypot(step.x, step.y) / dt;
      // Not on the first frame, and not when the game has just put me somewhere else.
      const running = speed > 0.8 && speed < 20 && step.x * away.x + step.y * away.y > 0;
      const rollingIn = isRolling(ball.current) && ball.current.vx * away.x + ball.current.vy * away.y < 0;
      if (running || rollingIn) {
        const unit = far > 0.01 ? { x: away.x / far, y: away.y / far } : { x: 0, y: 1 };
        // Mostly where I run, a little where I hit it.
        const run = running ? { x: step.x / dt / speed, y: step.y / dt / speed } : { x: 0, y: 0 };
        const angle = Math.atan2(unit.x + run.x, unit.y + run.y);
        me.current.nextKick = now + KICK_COOLDOWN_MS + 40;
        ball.current = kicked(ball.current, angle, !running);
        rest.current = 0;
        hop.current = { age: 0, height: running ? 0.5 : 0.1 };
        if (running) play("kick");
        getSocket().emit("player:kick", { angle, soft: !running });
      }
    }

    const next = roll(ball.current, rest.current + dt);
    ball.current = next.ball;
    rest.current = next.rest;
    const fade = Math.exp(-9 * dt);
    off.current.x *= fade;
    off.current.y *= fade;
    const px = ball.current.x + off.current.x;
    const pz = ball.current.y + off.current.y;
    const dx = px - g.position.x;
    const dz = pz - g.position.z;
    const moved = Math.hypot(dx, dz);
    if (moved > 0.0005) {
      axis.set(dz / moved, 0, -dx / moved);
      skin.current.quaternion.premultiply(spin.setFromAxisAngle(axis, moved / BALL_RADIUS));
    }
    hop.current.age += dt;
    const { age, height } = hop.current;
    const up = age < 1.6 ? Math.abs(Math.sin(age * 7)) * height * Math.exp(-age * 2.6) : 0;
    g.visible = !playing;
    g.position.set(px, 0, pz);
    skin.current.position.y = BALL_RADIUS + 0.02 + up;
    shadow.current.scale.setScalar(1 - up * 0.6);
  });

  return (
    <group ref={group} position={[BALL_START.x, 0, BALL_START.y]}>
      <group ref={skin} position={[0, BALL_RADIUS + 0.02, 0]}>
        <mesh geometry={BALL}>
          <meshStandardMaterial vertexColors roughness={0.55} />
        </mesh>
      </group>
      <group ref={shadow} position={[0.05, 0.035, 0.04]}>
        <mesh geometry={SHADOW} renderOrder={1}>
          <meshBasicMaterial color="#000000" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
