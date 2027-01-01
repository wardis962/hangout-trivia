"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Preload } from "@react-three/drei";
import type { PerspectiveCamera } from "three";
import { useT } from "@/lib/i18n";
import { play, playApplause, vibrate } from "@/lib/sound";
import type { PodiumView } from "@/shared/teamMatch";
import type { GameModeInfo } from "@/shared/types";
import Label, { LabelLayer } from "../lobby/Label";
import Actors from "./Actors";
import type { Feats } from "@/shared/cosmetics";
import Captions from "./Captions";
import { FOV, cameraAt, shotsOf, type Pose } from "./camera";
import { STEP_FRONT, castOf, type Actor } from "./cast";
import ResultCard from "./ResultCard";
import Stage, { type SceneProps } from "./Stage";
import { scriptOf, type BeatName } from "./timeline";

interface PodiumShowProps {
  podium: PodiumView;
  modes: GameModeInfo[];
  playerId: string;
  isLeader: boolean;
  /** What I own now, with the coins of this game already in it. */
  coins: number;
  feats: Feats;
  onBackToLobby: () => void;
}

/** Follows the camera plan, with a jolt when the winner lands. */
function CameraRig({ cast, script, clock, calm, pitchRef }: SceneProps & { calm: boolean; pitchRef: RefObject<number> }) {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const shots = useMemo(() => shotsOf(cast, script, width, height), [cast, script, width, height]);
  const pose = useRef<Pose>({ target: [0, 0, 0], distance: 10, pitch: 0, yaw: 0, shiftX: 0, shiftY: 0 });
  useFrame(({ camera }) => {
    const t = clock();
    const p = cameraAt(shots, t, pose.current);
    pitchRef.current = p.pitch;
    const since = t - script.at.land;
    const jolt = calm || cast.kind === "nobody" || since < 0 ? 0 : Math.exp(-since * 5) * 0.22;
    // Never quite still, like a camera on a shoulder.
    const yaw = p.yaw + (calm ? 0 : Math.sin(t * 0.45) * 0.025);
    const [x, y, z] = [p.target[0] + Math.sin(t * 71) * jolt, p.target[1] + Math.cos(t * 83) * jolt, p.target[2]];
    camera.position.set(
      x + Math.sin(yaw) * Math.cos(p.pitch) * p.distance,
      y + Math.sin(p.pitch) * p.distance,
      z + Math.cos(yaw) * Math.cos(p.pitch) * p.distance,
    );
    camera.lookAt(x, y, z);
    (camera as PerspectiveCamera).setViewOffset(width, height, -p.shiftX * height, p.shiftY * height, width, height);
  });
  return null;
}

/** Tells the show to begin once the first picture is really on the screen. */
function Curtain({ onOpen }: { onOpen: () => void }) {
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(onOpen);
    });
    return () => cancelAnimationFrame(frame);
  }, [onOpen]);
  return null;
}

/** The name at someone's feet: on the front of the step, or on the floor. */
function NameTag({ actor, isMe }: { actor: Actor; isMe: boolean }) {
  const [x, y, z] = actor.forward ?? actor.spot;
  // Further back on a big step the name goes over the feet, or it would cover the faces of the row in front.
  const back = actor.role !== "floor" && z < -0.5;
  return (
    <Label position={back ? [x, y + 0.15, z + 0.4] : [x, y - 0.14, z + (actor.role === "floor" ? 0.6 : STEP_FRONT)]}>
      <span
        className={`anim-pop flex max-w-[4.6rem] items-center gap-1 rounded-full px-1.5 text-[0.7rem] leading-[1.15rem] font-extrabold whitespace-nowrap shadow-[0_2px_5px_rgb(0_0_0/0.5)] ${
          isMe ? "bg-ember text-night" : "bg-night/80 text-cream"
        }`}
      >
        <span dir="auto" className="truncate">{actor.player.nickname}</span>
      </span>
    </Label>
  );
}

export default function PodiumShow({ podium: latest, modes, playerId, isLeader, coins, feats, onBackToLobby }: PodiumShowProps) {
  // The room is sent again whenever anybody comes or goes. The same show must not start over because of that.
  const [podium] = useState(latest);
  const cast = useMemo(() => castOf(podium), [podium]);
  const script = useMemo(() => scriptOf(cast), [cast]);
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const t = useT();
  const labels = useRef<HTMLDivElement>(null);
  const pitchRef = useRef(0);

  // One clock for everything. Skipping only moves its start into the past.
  const start = useRef<number | null>(null);
  const clock = useCallback(() => (start.current === null ? 0 : (performance.now() - start.current) / 1000), []);
  /** Goes up when the clock is moved. 0: not started yet. */
  const [run, setRun] = useState(0);
  const [beat, setBeat] = useState<BeatName>("intro");

  const jumpTo = useCallback((seconds: number) => {
    start.current = performance.now() - seconds * 1000;
    setRun((n) => n + 1);
  }, []);
  const open = useCallback(() => {
    if (start.current === null) jumpTo(calm ? script.end : 0);
  }, [jumpTo, calm, script]);
  useEffect(() => {
    // A hidden tab draws nothing, but the show must not wait for it.
    const timer = setTimeout(open, 2500);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (run === 0) return;
    const now = clock();
    const timers = script.beats.map((b) => setTimeout(() => setBeat(b.name), Math.max(0, (b.at - now) * 1000)));
    let hush = (): void => undefined;
    const at = (seconds: number, action: () => void): void => {
      if (seconds < now) return;
      // A sleeping tab runs its timers late, all at once: then the moment has passed.
      timers.push(setTimeout(() => clock() - seconds < 0.4 && action(), (seconds - now) * 1000));
    };
    for (const cue of script.cues) at(cue.at, () => play(cue.sound));
    if (cast.kind !== "nobody") {
      at(script.at.land + 0.35, () => (hush = playApplause(4.5)));
      at(script.at.land, () => vibrate([60, 40, 120]));
    }
    return () => {
      timers.forEach(clearTimeout);
      hush();
    };
  }, [run, script, cast, clock]);

  const finished = beat === "card";
  const wide = beat === "wide" || finished;
  const mode = modes.find((m) => m.id === podium.modeId);
  const game = podium.modeId === null ? t("Team Match") : mode ? t(mode.name) : t("The Game");
  const skip = (): void => jumpTo(script.end);
  const scene = { cast, script, clock, calm };

  return (
    // The camera leaves room for the card on the right, so the picture is the same in every language.
    <section ref={labels} dir="ltr" className="podium relative min-h-0 flex-1 overflow-hidden bg-night">
      <Canvas dpr={[1, 2]} camera={{ fov: FOV, near: 0.5, far: 80 }}>
        <LabelLayer value={labels}>
          <CameraRig {...scene} pitchRef={pitchRef} />
          <Stage {...scene} />
          <Actors cast={cast} script={script} clock={clock} pitchRef={pitchRef} />
          {wide && cast.actors.map((a) => <NameTag key={a.player.playerId} actor={a} isMe={a.player.playerId === playerId} />)}
          <Preload all />
          <Curtain onOpen={open} />
        </LabelLayer>
      </Canvas>
      {/* A short fade hides the jump of the camera. */}
      <div key={run} className="podium-fade pointer-events-none absolute inset-0 z-20 bg-night" />
      <div className={`podium-bars pointer-events-none absolute inset-0 z-10 ${wide ? "podium-bars-off" : ""}`} aria-hidden />

      {run > 0 && (
        <div
          className={`pointer-events-none absolute inset-0 z-10 ${wide || beat === "intro" ? "" : "podium-shade"}`}
          aria-live="polite"
        >
          <Captions key={beat} beat={beat} cast={cast} view={podium} game={game} />
        </div>
      )}

      {!finished && !isLeader && (
        <button className="absolute inset-0 z-20 flex items-end justify-center pb-[max(0.6rem,env(safe-area-inset-bottom))] text-xs font-bold text-cream/60" onClick={skip}>
          {t("Tap to skip")}
        </button>
      )}
      {!finished && isLeader && (
        // In a corner far from the card, so a second tap can never send everybody home.
        <button className="btn btn-ghost absolute top-2 right-3 z-20 !px-3 !py-2 text-sm" onClick={skip}>
          {t("Skip")}
        </button>
      )}
      {finished && (
        <ResultCard
          view={podium}
          cast={cast}
          playerId={playerId}
          isLeader={isLeader}
          coins={coins}
          feats={feats}
          calm={calm}
          className="podium-card z-20"
          onBackToLobby={onBackToLobby}
        />
      )}
    </section>
  );
}
