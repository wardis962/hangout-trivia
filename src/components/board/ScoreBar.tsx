"use client";

import { useEffect, useRef, useState } from "react";
import { HELPERS, type BoardView } from "@/shared/board";
import type { TeamId } from "@/shared/teamMatch";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { HELPER_LOOK, LOOK, Mascot } from "./shared";

const COUNT_MS = 1_100;

/** Runs up (or down) to a new score, with a coin for every step you hear. */
function useCounter(value: number): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    from.current = value;
    let frame = 0;
    let coins = 0;
    const began = performance.now();
    const step = (now: number): void => {
      const k = Math.min(1, (now - began) / COUNT_MS);
      setShown(Math.round((start + (value - start) * (1 - (1 - k) ** 3)) / 10) * 10);
      if (value > start && k * 9 > coins) {
        coins++;
        play("coin");
      }
      if (k < 1) frame = requestAnimationFrame(step);
      else setShown(value);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

function Panel({ team, view }: { team: TeamId; view: BoardView }) {
  const t = useT();
  const look = LOOK[team];
  const shown = useCounter(view.scores[team]);
  const active = view.stage !== "over" && (view.round ? view.round.team : view.turn) === team && view.round?.stage !== "reveal";
  // Not after a tile was taken back: then there is nothing new.
  const last = view.canUndo && view.tile !== null ? view.tiles[view.tile].result?.points[team] : 0;
  return (
    <div
      className={`relative flex min-w-0 items-center gap-3 rounded-3xl border-[3px] px-3 py-1.5 transition-colors ${team === "B" ? "flex-row-reverse text-end" : ""} ${active ? `bd-turn ${look.border} ${look.soft}` : "border-cream/10 bg-night-2/80"}`}
      style={{ "--team": look.hex } as React.CSSProperties}
    >
      <Mascot team={team} teams={view.teams} className={`h-16 w-16 [@media(max-height:480px)]:h-11 [@media(max-height:480px)]:w-11 ${active ? "anim-bob" : ""}`} />
      <div className="min-w-0 flex-1">
        <p className={`truncate text-xl leading-tight font-extrabold rtl:leading-normal ${look.text}`}><bdi>{view.teams[team].name}</bdi></p>
        <div className={`flex items-center gap-2 ${team === "B" ? "flex-row-reverse" : ""}`}>
          <span className="title-pop text-4xl leading-none tabular-nums" dir="ltr">{shown}</span>
          {HELPERS.map((h) => (
            <span key={h} title={t(HELPER_LOOK[h].how)} className={`rounded-lg px-1.5 text-sm font-extrabold ${view.helpers[team].includes(h) ? "bg-ember text-night" : "bg-black/30 text-muted line-through opacity-50"}`}>
              {t(HELPER_LOOK[h].short)}
            </span>
          ))}
        </div>
      </div>
      {!!last && (
        // A new tile is a new change of score, even if it is the same number.
        <span key={view.tile} dir="ltr" className={`bd-gain title-pop pointer-events-none absolute top-2 z-30 text-5xl leading-none [@media(max-height:480px)]:text-3xl ${(team === "B") === (t.lang === "en") ? "left-8" : "right-8"} ${last > 0 ? look.text : "text-rug"}`} aria-hidden>
          {last > 0 ? `+${last}` : last}
        </span>
      )}
    </div>
  );
}

export default function ScoreBar({ view, children }: { view: BoardView; children: React.ReactNode }) {
  return (
    <header className="z-20 grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-3 pt-[max(0.6rem,env(safe-area-inset-top))]">
      <Panel team="A" view={view} />
      <div className="flex items-center gap-2">{children}</div>
      <Panel team="B" view={view} />
    </header>
  );
}
