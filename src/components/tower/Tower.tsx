"use client";

import { useCallback, useEffect, useRef } from "react";
import { ItemIcon } from "@/components/lobby/WardrobeArt";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { DEFAULT_EQUIPPED, findColor } from "@/shared/cosmetics";
import { ENTER, FALL, TOWER_SEATS, TURN_LIMIT, streakOf, type TowerView } from "@/shared/tower";
import type { PlayerPublic } from "@/shared/types";
import TowerScene from "./TowerScene";

/** The last seconds of a turn are shown. */
const HURRY = 4;

interface TowerProps {
  view: TowerView;
  born: number;
  players: PlayerPublic[];
  playerId: string;
  /** Null for the leader, who starts the real game instead. */
  ready: boolean | null;
  onDrop: () => void;
  onStart: () => void;
  onLeave: () => void;
  onReady: () => void;
}

export default function Tower({ view, born, players, playerId, ready, onDrop, onStart, onLeave, onReady }: TowerProps) {
  const t = useT();
  const bornRef = useRef(born);
  useEffect(() => {
    bornRef.current = born;
  }, [born]);
  const clock = useCallback(() => Math.max(0, (performance.now() - bornRef.current) / 1000), []);

  const { stage, seats, riderId, blocks, record } = view;
  const mine = stage === "swing" && riderId === playerId;
  const me = seats.find((s) => s.playerId === playerId);
  const nameOf = (id: string | null): string => players.find((p) => p.playerId === id)?.nickname ?? t("Left");
  const waiting = stage === "open" || stage === "over";
  const streak = stage === "landed" ? streakOf(blocks) : 0;
  const alone = seats.filter((s) => s.state !== "next").length === 1;

  useEffect(() => {
    if (mine) play("turn");
  }, [mine, view.turn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.code !== "Space" && e.code !== "Enter") || e.repeat) return;
      // A button that was clicked before keeps the focus. On my turn the key still means: drop.
      if (!mine) return;
      e.preventDefault();
      (document.activeElement as HTMLElement | null)?.blur();
      onDrop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDrop, mine]);

  // The number only goes up once the floor is down.
  const late = { animationDelay: `${FALL * 1000}ms` };

  return (
    <section className="relative -mt-16 min-h-0 w-full flex-1 touch-none overflow-hidden select-none" aria-label={t("Tower")}>
      <div className={`absolute inset-0 ${mine ? "cursor-pointer" : ""}`} onPointerDown={(e) => e.button === 0 && onDrop()}>
        <TowerScene view={view} clock={clock} players={players} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-night/60 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-night/60 to-transparent" />

      {!waiting && (
        <div className="pointer-events-none absolute inset-x-0 top-16 flex flex-col items-center text-center landscape:start-8 landscape:end-auto landscape:items-start landscape:text-start">
          <p key={blocks.length} className="tower-count text-7xl leading-none font-extrabold text-cream" style={stage === "landed" ? late : undefined}>
            {stage === "fell" ? view.floors : blocks.length}
          </p>
          <p className="tower-text text-sm font-bold text-cream">{record > 0 ? t("Record: {n}", { n: record }) : t("Floors")}</p>
          <p key={`${view.turn}-${stage === "fell"}`} className={`anim-pop mt-2 rounded-full px-4 py-1 text-base font-extrabold ${mine ? "bg-ember text-night" : "bg-night/60 text-cream"}`}>
            {stage === "fell"
              ? riderId === playerId
                ? t("So close!")
                : t.rich("{name} missed!", { name: <bdi>{nameOf(riderId)}</bdi> })
              : riderId === playerId
                ? t("Tap to drop")
                : t.rich("{name} is up", { name: <bdi>{nameOf(riderId)}</bdi> })}
          </p>
          {stage === "swing" && (
            <span key={view.turn} className="mt-2 block h-1.5 w-28 overflow-hidden rounded-full bg-night/50 opacity-0" style={{ animation: `tower-show 200ms ${(ENTER + TURN_LIMIT - HURRY) * 1000}ms forwards` }}>
              <span className="tower-hurry block h-full rounded-full bg-rug" style={{ animationDuration: `${HURRY}s`, animationDelay: `${ENTER + TURN_LIMIT - HURRY}s` }} />
            </span>
          )}
        </div>
      )}
      {streak > 0 && (
        <p key={view.turn} className="tower-perfect pointer-events-none absolute inset-x-0 top-[29%] text-center text-4xl landscape:start-8 landscape:end-auto landscape:top-60 landscape:text-start font-extrabold text-ember" style={late}>
          {streak > 1 ? t("Perfect ×{n}", { n: streak }) : t("Perfect!")}
        </p>
      )}

      {waiting && (
        <div className="anim-rise absolute inset-x-0 bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+5rem))] mx-auto flex w-[min(22rem,calc(100%-2rem))] flex-col items-center gap-3 rounded-3xl bg-night/80 p-4 text-center landscape:max-lg:me-4 landscape:max-lg:w-80 landscape:max-lg:gap-2">
          {stage === "over" ? (
            <div className="tower-text">
              <p className="text-4xl leading-tight font-extrabold text-ember">
                {view.winnerId ? (view.winnerId === playerId ? t("You win!") : t.rich("{name} wins!", { name: <bdi>{nameOf(view.winnerId)}</bdi> })) : view.isRecord ? t("New record!") : t("Floor {n}", { n: view.floors })}
              </p>
              <p className="font-bold text-cream">
                {!view.winnerId && view.isRecord ? t("You reached floor {n}", { n: view.floors }) : t("The record here is {n}", { n: record })}
              </p>
            </div>
          ) : (
            <div className="tower-text">
              <p className="text-5xl leading-tight font-extrabold text-ember">{t("Tower")}</p>
              <p className="text-base leading-snug font-bold text-cream">{t("Ride your floor and tap to drop it. Miss the tower and you're out.")}</p>
            </div>
          )}
          <button type="button" className="btn btn-lg w-full" onClick={onStart}>
            {stage === "over" ? t("Play again") : seats.length > 1 ? t("Start with {n}", { n: seats.length }) : t("Play alone")}
          </button>
          {seats.length === 1 && <p className="tower-text text-sm font-bold text-cream/90 landscape:max-lg:hidden">{t("Friends can sit down with you any time.")}</p>}
        </div>
      )}
      {!waiting && me?.state === "next" && (
        <p className="tower-text pointer-events-none absolute inset-x-0 bottom-28 text-center font-bold text-cream">{t("You're in from the next tower.")}</p>
      )}

      <div className="pointer-events-none absolute inset-x-3 bottom-[max(0.9rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-2">
        <button type="button" className="btn btn-ghost pointer-events-auto h-12 !px-3 text-sm" onClick={onLeave}>
          {t("Leave the table")}
        </button>
        <div className="flex min-w-0 items-center gap-1.5">
          {!alone && seats.length > 1 && (
            <ul className="hidden gap-1 min-[420px]:flex" aria-label={t("{n} of {total} seats", { n: seats.length, total: TOWER_SEATS })}>
              {seats.map((seat) => {
                const { character, color } = players.find((p) => p.playerId === seat.playerId)?.equipped ?? DEFAULT_EQUIPPED;
                return (
                  <li key={seat.playerId} className={`grid h-9 w-9 place-items-center rounded-full border-2 ${seat.playerId === riderId ? "border-ember bg-ember/25" : "border-cream/20 bg-night/50"} ${seat.state === "out" && !waiting ? "opacity-35 grayscale" : ""}`}>
                    <ItemIcon kind="character" id={character} color={findColor(color)?.hex ?? "#ff8a2b"} className="h-7 w-7" />
                  </li>
                );
              })}
            </ul>
          )}
          {ready !== null && (
            <button type="button" className={`btn pointer-events-auto h-12 !px-3 text-sm ${ready ? "btn-leaf" : ""}`} onClick={onReady} aria-pressed={ready}>
              {ready ? t("✓ Ready for the game") : t("I'm ready for the game")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
