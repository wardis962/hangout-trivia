"use client";

import { useEffect, useRef, useState } from "react";
import { GAME_NAMES, HELPERS, TILE_VALUES, type BoardView, type Helper } from "@/shared/board";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { ModeIcon } from "@/components/modes/ModeArt";
import { GAME_LOOK, HELPER_LOOK, LOOK, Mascot, TeamName, keyOf, type Act } from "./shared";

const ROWS = TILE_VALUES.length;
const MOVES: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ArrowRight: ROWS, ArrowLeft: -ROWS };

/** The board itself. Give it a key per turn, so a helper nobody used is put back. */
export default function BoardGrid({ view, act }: { view: BoardView; act: Act }) {
  const t = useT();
  const [helper, setHelper] = useState<Helper | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const { turn, tiles, columns } = view;
  const look = LOOK[turn];
  const mine = view.helpers[turn];
  const toggle = (h: Helper): void => {
    play(helper === h ? "tap" : "lock");
    setHelper(helper === h ? null : h);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // In Arabic the first column is on the right.
      const step = MOVES[e.key] * (t.lang === "ar" && Math.abs(MOVES[e.key]) === ROWS ? -1 : 1);
      if (step) {
        e.preventDefault();
        const all = Array.from(grid.current?.querySelectorAll<HTMLButtonElement>("[data-tile]") ?? []);
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        // Over tiles that are gone, to the next one in that direction.
        let next = at < 0 ? all.findIndex((b) => !b.disabled) : at + step;
        while (at >= 0 && all[next]?.disabled) next += step;
        all[next]?.focus();
      }
      const wanted = HELPERS.find((h) => h[0] === keyOf(e));
      if (wanted && !e.repeat && mine.includes(wanted)) toggle(wanted);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section className="anim-rise mx-auto flex min-h-0 w-full max-w-[96rem] flex-1 flex-col gap-3 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" aria-label={t("The board")}>
      <h2 className="title-pop shrink-0 text-center text-3xl leading-tight rtl:leading-normal" aria-live="polite">
        {t.rich("{team}, pick a tile!", { team: <TeamName team={turn} teams={view.teams} /> })}
      </h2>

      <div ref={grid} className="grid min-h-0 flex-1 auto-cols-fr grid-flow-col gap-3" style={{ gridTemplateRows: `auto repeat(${ROWS}, minmax(0, 1fr))` }}>
        {columns.map((game, c) => [
          <div key={game} className={`flex min-w-0 items-center justify-center gap-2 rounded-2xl border-b-[5px] bg-plum px-2 py-1.5 ${GAME_LOOK[game].border}`}>
            <ModeIcon modeId={game} className="h-12 w-12 shrink-0 [@media(max-height:480px)]:h-7 [@media(max-height:480px)]:w-7" />
            <h3 className="text-xl leading-[1.05] font-extrabold text-balance rtl:leading-tight">{t(GAME_NAMES[game])}</h3>
          </div>,
          ...TILE_VALUES.map((value, r) => {
            const index = c * ROWS + r;
            const { result } = tiles[index];
            const fresh = view.canUndo && index === view.tile;
            const winner = result?.winner;
            return (
              <button
                key={`${game}-${value}`}
                type="button"
                data-tile={index}
                disabled={result !== null}
                aria-label={result ? t("{game} for {n}, played", { game: t(GAME_NAMES[game]), n: value }) : t("{game} for {n}", { game: t(GAME_NAMES[game]), n: value })}
                onClick={() => {
                  play("ready");
                  act({ kind: "pick", tile: index, helper });
                }}
                className={`bd-tile relative min-h-0 overflow-hidden rounded-2xl border-[3px] outline-none transition-transform ${
                  result
                    ? "border-cream/5 bg-black/25"
                    : `border-cream/15 bg-gradient-to-b from-[#5a3d49] to-plum shadow-[0_0.4rem_0_rgb(0_0_0/0.5)] hover:-translate-y-1 hover:border-cream focus-visible:-translate-y-1 focus-visible:border-cream focus-visible:ring-4 focus-visible:ring-cream/40 active:translate-y-1 active:shadow-none`
                }`}
              >
                {result ? (
                  <span className={`flex h-full items-center justify-center gap-2 ${fresh ? "anim-slam" : "opacity-60"}`}>
                    {winner === "A" || winner === "B" ? (
                      <>
                        <Mascot team={winner} teams={view.teams} className="h-[min(4rem,70%)] w-auto" />
                        <span className={`text-2xl font-extrabold ${LOOK[winner].text}`}>{t("+{n}", { n: result.points[winner] })}</span>
                      </>
                    ) : winner === "tie" ? (
                      <>
                        <Mascot team="A" teams={view.teams} className="h-[min(3rem,60%)] w-auto" />
                        <Mascot team="B" teams={view.teams} className="h-[min(3rem,60%)] w-auto" />
                      </>
                    ) : (
                      <span className="text-3xl font-extrabold text-muted" aria-hidden>–</span>
                    )}
                  </span>
                ) : (
                  <>
                    <span className="title-pop text-[clamp(1.8rem,5.5vh,4.2rem)] leading-none text-ember">{value}</span>
                    {/* Whoever picks looks over the edge of the tile. */}
                    <span className="bd-peek absolute end-2 bottom-0" aria-hidden>
                      <Mascot team={turn} teams={view.teams} className="h-14 w-14" />
                    </span>
                  </>
                )}
              </button>
            );
          }),
        ])}
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-center gap-3">
        {HELPERS.map((h) => {
          const on = helper === h;
          const { name, how } = HELPER_LOOK[h];
          return (
            <button
              key={h}
              type="button"
              aria-pressed={on}
              disabled={!mine.includes(h)}
              onClick={() => toggle(h)}
              className={`flex items-center gap-3 rounded-2xl border-[3px] px-4 py-1.5 text-start outline-none transition-transform focus-visible:ring-4 focus-visible:ring-cream/60 disabled:opacity-35 ${on ? `${look.border} ${look.soft} scale-105` : "border-cream/15 bg-night-2/90 enabled:hover:bg-plum"}`}
            >
              <kbd className="rounded-lg bg-black/40 px-2 text-lg font-extrabold uppercase">{h[0]}</kbd>
              <span>
                <strong className="block text-lg leading-tight font-extrabold rtl:leading-normal">{t(name)}</strong>
                <span className="text-sm font-bold text-muted">{!mine.includes(h) ? t("Already used") : on ? t("On! Now pick a tile") : t(how)}</span>
              </span>
            </button>
          );
        })}
        {view.canUndo && (
          <button type="button" className="btn btn-ghost text-sm" onClick={() => { play("whoosh"); act({ kind: "undo" }); }}>
            {t("Take back the last tile")}
          </button>
        )}
      </footer>
    </section>
  );
}
