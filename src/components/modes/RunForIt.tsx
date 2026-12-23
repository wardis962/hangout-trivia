"use client";

import { useEffect } from "react";
import type { PlayerPublic, RunForItView } from "@/shared/types";
import { play, playTension, vibrate } from "@/lib/sound";
import { useCountdownTicks } from "@/lib/useCountdownTicks";
import Confetti from "@/components/ui/Confetti";
import Splash from "@/components/ui/Splash";
import { DROP_BREAK_AT, FALL_HANG } from "@/components/lobby/stage";
import TimerBar from "./TimerBar";
import { ZONE_COLORS, ZONE_LETTERS } from "./zones";

const MEDALS = ["🥇", "🥈", "🥉"];

/** One soundtrack per stage, timed to the animation. */
function useStageSounds(view: RunForItView, playerId: string): void {
  const { stage, round } = view;
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (seconds: number, run: () => void): void => void timers.push(setTimeout(run, seconds * 1000));
    let stop: (() => void) | undefined;
    const iFell = view.fell.includes(playerId);
    if (stage === "ready") {
      play("rebuild");
      if (view.respawns.length > 0) later(1, () => play("boing"));
    } else if (stage === "run") {
      play("run");
      stop = playTension(view.msLeft);
    } else if (stage === "lock") {
      play("freeze");
      later(0.25, () => play("drumroll"));
    } else if (stage === "drop") {
      play("crack");
      later(DROP_BREAK_AT, () => play("crumble"));
      if (view.fell.length > 0) {
        later(DROP_BREAK_AT + FALL_HANG, () => play("fall"));
        later(DROP_BREAK_AT + FALL_HANG + 1.1, () => play("splat"));
      }
      if (iFell) later(DROP_BREAK_AT, () => vibrate([60, 40, 60, 40, 260]));
      else if ((view.lives[playerId] ?? 0) > 0) later(DROP_BREAK_AT + 0.15, () => play("correct"));
    } else if (stage === "results") {
      const mine = view.scores.find((s) => s.playerId === playerId);
      play(mine && mine.score === view.scores[0].score ? "fanfare" : "win");
    }
    return () => {
      timers.forEach(clearTimeout);
      stop?.();
    };
    // Once per stage: later views of the same stage must not replay anything.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, round]);
}

function Hearts({ left, max }: { left: number; max: number }) {
  return (
    <span className="chip text-sm" aria-label={`${left} of ${max} lives left`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={`${i}-${i < left}`} className={i < left ? "" : "anim-pop opacity-30 grayscale"}>
          ❤️
        </span>
      ))}
    </span>
  );
}

interface RunForItProps {
  view: RunForItView;
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  onBackToLobby: () => void;
}

export default function RunForIt({ view, players, playerId, isLeader, onBackToLobby }: RunForItProps) {
  useStageSounds(view, playerId);
  useCountdownTicks(`${view.round}-${view.stage}`, view.msLeft, view.stage === "run");
  const name = (id: string): string => players.find((p) => p.playerId === id)?.nickname ?? "Left";
  const myLives = view.lives[playerId] ?? 0;
  const standing = Object.values(view.lives).filter((n) => n > 0).length;
  const iFell = view.fell.includes(playerId);

  if (view.stage === "results") {
    const best = view.scores[0]?.score;
    // More than one when the questions ran out before the players did.
    const winners = view.scores.filter((s) => s.score === best && (view.lives[s.playerId] ?? 0) > 0);
    const iWon = winners.some((s) => s.playerId === playerId);
    return (
      <>
        {iWon && <Confetti />}
        <section className="card anim-rise z-20 mx-3 flex max-h-[50dvh] flex-col gap-2.5 p-3">
          <h2 className="title-pop text-center text-3xl text-ember">
            {winners.length === 1 ? `${name(winners[0].playerId)} ${winners[0].playerId === playerId ? "(you) " : ""}survived!` : winners.length > 1 ? "It's a tie!" : "Game over"}
          </h2>
          <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
            {view.scores.map((s) => {
              const place = view.scores.findIndex((other) => other.score === s.score);
              return (
                <li
                  key={s.playerId}
                  className={`flex shrink-0 items-center gap-2 rounded-2xl px-3 py-1.5 font-extrabold ${
                    place === 0 ? "bg-ember/20 ring-2 ring-ember ring-inset" : "bg-black/25"
                  }`}
                >
                  <span className="w-7 text-center">{MEDALS[place] ?? place + 1}</span>
                  <span dir="auto" className="flex-1 truncate">
                    {name(s.playerId)}
                    {s.playerId === playerId ? " (you)" : ""}
                  </span>
                  <span className="text-sm text-muted">{Math.floor(s.score / 100)} right</span>
                </li>
              );
            })}
          </ol>
          {isLeader ? (
            <button className="btn btn-lg w-full shrink-0" onClick={onBackToLobby}>
              Back to the lounge
            </button>
          ) : (
            <p className="text-center text-sm font-bold text-muted">Waiting for the leader...</p>
          )}
        </section>
      </>
    );
  }

  return (
    <>
      {view.stage === "ready" && <Splash key={`round-${view.round}`} text={`Round ${view.round}`} tone="ember" />}
      {view.stage === "run" && <Splash key={`run-${view.round}`} text="RUN!" tone="good" clear />}
      {view.stage === "lock" && <Splash key={`lock-${view.round}`} text="FREEZE!" tone="ember" clear />}
      {view.stage === "drop" && (myLives > 0 || iFell) && (
        <Splash
          key={`drop-${view.round}`}
          text={view.spared ? "PHEW!" : iFell ? (myLives > 0 ? "OOPS!" : "YOU'RE OUT!") : "SAFE!"}
          sub={
            view.spared
              ? "Everyone was wrong. Nobody loses a life"
              : iFell
                ? myLives > 0
                  ? `${myLives} ${myLives === 1 ? "life" : "lives"} left`
                  : "Haunt them as a ghost"
                : undefined
          }
          tone={iFell && !view.spared ? "bad" : "good"}
          delay={iFell ? DROP_BREAK_AT + FALL_HANG + 0.5 : DROP_BREAK_AT}
          clear
        />
      )}
      <section className="card z-20 mx-3 flex flex-col gap-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="chip text-xs">Round {view.round}</span>
          {myLives > 0 || iFell ? <Hearts left={myLives} max={view.maxLives} /> : <span className="chip text-xs">👻 Ghost</span>}
          <span className="chip text-xs text-leaf">🏃 {standing} left</span>
        </div>
        <h2 key={view.round} className="anim-pop text-center text-xl leading-tight font-extrabold">
          {view.prompt}
        </h2>
        <TimerBar key={`${view.round}-${view.stage}`} msLeft={view.msLeft} warn={view.stage === "run"} />
        {/* Same corners as the floor. */}
        <ul className="grid grid-cols-2 gap-1.5">
          {ZONE_LETTERS.map((letter, zone) => {
            const lost = view.correct !== null && view.correct !== zone;
            return (
              <li
                key={letter}
                className={`flex h-11 items-center gap-2 rounded-xl px-2 text-white transition-all duration-500 ${
                  lost ? "scale-95 opacity-25 grayscale" : view.correct === zone ? "ring-[3px] ring-cream" : ""
                }`}
                style={{ background: ZONE_COLORS[zone].base, boxShadow: `0 3px 0 ${ZONE_COLORS[zone].deep}` }}
              >
                <span
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-base font-extrabold"
                  style={{ color: ZONE_COLORS[zone].deep }}
                >
                  {view.correct === zone ? "✓" : letter}
                </span>
                <span
                  dir="auto"
                  className="min-w-0 text-[0.95rem] leading-tight font-extrabold [text-shadow:0_1px_3px_rgb(0_0_0/0.65)]"
                >
                  {view.answers[zone] ?? "..."}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
