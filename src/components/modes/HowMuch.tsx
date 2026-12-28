"use client";

import { useEffect, useRef, useState } from "react";
import { findColor } from "@/shared/cosmetics";
import { GUESS_MAX_LENGTH, distance, formatNumber, layoutLine, parseGuess, withUnit } from "@/shared/howMuch";
import type { HowMuchView, PlayerPublic } from "@/shared/types";
import { play } from "@/lib/sound";
import { useCountdownTicks } from "@/lib/useCountdownTicks";
import { ItemIcon } from "@/components/lobby/WardrobeArt";
import Confetti from "@/components/ui/Confetti";
import { CheckIcon } from "@/components/ui/icons";
import TimerBar from "./TimerBar";

/** Everyone looks at the guesses this long before the real number lands. Matches the drumroll. */
const SUSPENSE_MS = 1_300;
/** What is still in the field goes out just before the time is up. */
const SEND_EARLY_MS = 150;

const RULER_H = 36;
/** Room for the real number, under the ruler. */
const ANSWER_H = 58;
const later = (ms: number): React.CSSProperties => ({ animationDelay: `${ms}ms` });
/** Shortens numbers that do not fit in `space` pixels. The list has them in full. */
const short = (value: number, unit: string, space: number): string =>
  value < (space >= 64 ? 1e7 : space >= 54 ? 1e6 : 1e5) ? formatNumber(value, unit) : value.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 });

function Buddy({ player, className }: { player: PlayerPublic | undefined; className: string }) {
  return player ? (
    <ItemIcon kind="character" id={player.equipped.character} color={findColor(player.equipped.color)?.hex ?? "#ff8a2b"} className={`${className} drop-shadow-[0_3px_2px_rgb(0_0_0/0.4)]`} />
  ) : (
    // Left the room, but the guess still counts.
    <span className={`${className} grid place-items-center rounded-full border-2 border-dashed border-cream/50 font-extrabold text-cream/60`}>?</span>
  );
}

/** The wooden ruler everyone stands on. Without `ticks` it is still blank. */
function Ruler({ ticks = [], breaks = [], unit = "" }: { ticks?: { at: number; value: number }[]; breaks?: number[]; unit?: string }) {
  return (
    <div className="relative w-full overflow-hidden border-y-[3px] border-[#a8652a] bg-[#ffcf87]" style={{ height: RULER_H }}>
      <div className="absolute inset-x-0 top-0 h-1.5 bg-[repeating-linear-gradient(90deg,#7a4310_0_2px,transparent_2px_12px)] opacity-50" />
      {ticks.map((tick) => (
        <span key={tick.value} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: tick.at }}>
          <span className="h-2.5 w-[3px] rounded-b-full bg-[#7a4310]" />
          <span className="text-xs leading-4 font-extrabold text-[#5a2f0a]">{short(tick.value, unit, 64)}</span>
        </span>
      ))}
      {breaks.map((x) => (
        <svg key={x} viewBox="0 0 16 36" preserveAspectRatio="none" className="absolute inset-y-0 h-full w-4 -translate-x-1/2" style={{ left: x }} aria-hidden>
          <path d="M4 0h8l-4 9 6 9-6 9 4 9H4L0 27l6-9-6-9Z" fill="#33232b" />
        </svg>
      ))}
    </div>
  );
}

/** The guesses on a number line, then the real number. */
function NumberLine({ view, answer, players, playerId }: { view: HowMuchView; answer: NonNullable<HowMuchView["answer"]>; players: PlayerPublic[]; playerId: string }) {
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!box.current) return;
    const watcher = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const { unit, guesses } = view;
  const line = width > 0 ? layoutLine(guesses, answer.value, answer.fade, unit, width) : null;
  const buddy = !line || line.slot >= 64 ? 48 : 36;
  const rowHeight = buddy + 36;
  const crowded = guesses.length > 6;
  const headroom = (line?.rows ?? 1) * rowHeight + 18;
  // Half of the widest the number can be, to keep it on screen.
  const half = withUnit(answer.value, unit).length * 7 + 20;

  return (
    <div ref={box} className="relative w-full shrink-0 overflow-hidden" style={{ height: headroom + RULER_H + ANSWER_H }}>
      {line && (
        <>
          <svg className="absolute inset-0 h-full w-full" aria-hidden>
            <line x1={line.answer} x2={line.answer} y1={0} y2={headroom} stroke="#4cc38a" strokeWidth={4} strokeDasharray="1 9" strokeLinecap="round" className="anim-pop" style={later(SUSPENSE_MS)} />
            {line.spots.map((spot) => (
              <line key={spot.playerId} x1={spot.seat} y1={headroom - 20 - spot.row * rowHeight} x2={spot.dot} y2={headroom} stroke={spot.playerId === playerId ? "#ffb347" : "#fff1dc"} strokeWidth={crowded ? 2 : 3} strokeLinecap="round" opacity={crowded && spot.playerId !== playerId ? 0.5 : 0.85} />
            ))}
          </svg>
          {/* Back rows first, so the front one stands before them. */}
          {[...line.spots].sort((a, b) => b.row - a.row).map((spot) => {
            const guess = guesses.find((g) => g.playerId === spot.playerId);
            const player = players.find((p) => p.playerId === spot.playerId);
            const isMe = spot.playerId === playerId;
            return (
              <div key={spot.playerId} className="absolute -translate-x-1/2" style={{ left: spot.seat, bottom: ANSWER_H + RULER_H + 16 + spot.row * rowHeight, width: line.slot }}>
                <div className="anim-pop flex flex-col items-center" style={later((guesses.length - guesses.findIndex((g) => g.playerId === spot.playerId)) * 70)}>
                  <span className={`flex max-w-[calc(100%-2px)] flex-col items-center rounded-lg px-1.5 ${isMe ? "bg-ember text-night" : "bg-night/85 text-cream"}`}>
                    <span dir="auto" className="max-w-full truncate text-[0.7rem] leading-[0.95rem] font-bold">{player?.nickname ?? "Left"}</span>
                    <span className="text-sm leading-4 font-extrabold">{short(guess?.value ?? 0, unit, line.slot)}</span>
                  </span>
                  <Buddy player={player} className={buddy === 48 ? "h-12 w-12" : "h-9 w-9"} />
                </div>
              </div>
            );
          })}
          <div className="absolute inset-x-0" style={{ top: headroom }}>
            <Ruler ticks={line.ticks} breaks={line.breaks} unit={unit} />
          </div>
          {line.spots.map((spot) => (
            <span key={spot.playerId} className={`absolute h-2.5 w-2.5 -translate-1/2 rounded-full border-2 border-night ${spot.playerId === playerId ? "bg-ember" : "bg-cream"}`} style={{ left: spot.dot, top: headroom + 1 }} />
          ))}
          <div className="absolute -translate-x-1/2" style={{ left: line.answer, top: headroom + RULER_H - 7 }}>
            <span className="anim-pop block h-0 w-0 border-x-[13px] border-b-[18px] border-x-transparent border-b-leaf" style={later(SUSPENSE_MS)} />
          </div>
          <div className="absolute -translate-x-1/2" style={{ left: Math.max(half, Math.min(width - half, line.answer)), top: headroom + RULER_H + 10 }}>
            <strong className="anim-slam block rounded-2xl bg-leaf px-4 py-1.5 text-2xl leading-8 font-extrabold whitespace-nowrap text-night shadow-[0_5px_0_var(--color-leaf-deep)]" style={later(SUSPENSE_MS)}>
              {withUnit(answer.value, unit)}
            </strong>
          </div>
        </>
      )}
    </div>
  );
}

/** Give it a key per round. */
function GuessForm({ unit, msLeft, onSubmit }: { unit: string; msLeft: number; onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  const typed = useRef("");
  const value = parseGuess(text);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (parseGuess(typed.current) !== null) onSubmit(typed.current);
    }, msLeft - SEND_EARLY_MS);
    return () => clearTimeout(timer);
    // Set once per round: later views must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (value === null) return;
        play("ready");
        onSubmit(text);
      }}
    >
      <div className="flex gap-2">
        <label className="field flex min-w-0 flex-1 items-baseline gap-2 !py-2.5 focus-within:border-ember focus-within:shadow-[0_0_0_4px_rgb(255_179_71/0.2)]">
          <input
            className="w-full min-w-0 bg-transparent text-2xl font-extrabold outline-none placeholder:text-cream/30"
            type="text"
            inputMode={unit ? "decimal" : "numeric"}
            dir="ltr"
            value={text}
            maxLength={GUESS_MAX_LENGTH}
            onChange={(e) => {
              setText(e.target.value);
              typed.current = e.target.value;
            }}
            placeholder="?"
            aria-label="Your guess"
            autoComplete="off"
            enterKeyHint="send"
            autoFocus
          />
          <span className="shrink-0 text-base font-bold text-muted">{unit || "year"}</span>
        </label>
        <button className="btn btn-leaf shrink-0" type="submit" disabled={value === null} onMouseDown={(e) => e.preventDefault()}>
          Lock in
        </button>
      </div>
      <p className="px-1 text-center font-bold text-muted" aria-live="polite">
        {value !== null ? <>Your guess: <strong className="text-cream">{withUnit(value, unit)}</strong></> : text.trim() ? "Type one number, zero or more" : "One try. The closest number wins."}
      </p>
    </form>
  );
}

interface HowMuchProps {
  view: HowMuchView;
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  /** Sends what was typed. The server turns it into a number. */
  onSubmit: (text: string) => void;
  onBackToLobby: () => void;
}

export default function HowMuch({ view, players, playerId, isLeader, onSubmit, onBackToLobby }: HowMuchProps) {
  const { stage, unit, answer } = view;
  const playing = view.scores.some((s) => s.playerId === playerId);
  const mine = view.guesses.find((g) => g.playerId === playerId);
  const byId = (id: string): PlayerPublic | undefined => players.find((p) => p.playerId === id);
  const name = (id: string): string => byId(id)?.nickname ?? "Left";
  useCountdownTicks(`${view.round}-${stage}`, view.msLeft, stage === "guess" && playing && view.myGuess === null);

  useEffect(() => {
    if (stage === "guess") play("whoosh");
    else if (stage === "results") play(view.scores[0]?.playerId === playerId ? "fanfare" : "win");
    else {
      play("drumroll");
      const verdict = mine && (mine.closest || mine.points >= 50) ? "correct" : "reject";
      const timer = setTimeout(() => play(verdict), SUSPENSE_MS);
      return () => clearTimeout(timer);
    }
    // Once per stage: later views of the same stage must not replay anything.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, view.round]);

  if (stage === "results") {
    const best = view.scores[0]?.score ?? 0;
    const winners = view.scores.filter((s) => s.score === best && best > 0);
    return (
      <section className="card anim-rise z-20 mx-auto mt-2 flex max-h-[85%] w-[calc(100%-1.5rem)] max-w-xl flex-col gap-3 p-4">
        {winners.some((s) => s.playerId === playerId) && <Confetti />}
        <h2 className="title-pop text-center text-3xl text-ember">
          {winners.length === 1 ? <><bdi>{name(winners[0].playerId)}</bdi> guesses best!</> : winners.length > 1 ? "It's a tie!" : "Nobody was even close!"}
        </h2>
        <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {view.scores.map((s) => {
            const place = view.scores.findIndex((o) => o.score === s.score) + 1;
            return (
              <li key={s.playerId} className={`flex shrink-0 items-center gap-3 rounded-2xl px-3 py-1.5 font-extrabold ${place === 1 ? "bg-ember/20 ring-2 ring-ember ring-inset" : "bg-black/25"}`}>
                <span className="w-5 text-center text-muted">{place}</span>
                <Buddy player={byId(s.playerId)} className="h-9 w-9 shrink-0" />
                <span dir="auto" className="min-w-0 flex-1 truncate text-left">{name(s.playerId)}{s.playerId === playerId ? " (you)" : ""}</span>
                <span className="text-ember">{s.score}</span>
              </li>
            );
          })}
        </ol>
        {isLeader ? (
          <button className="btn btn-lg w-full shrink-0" onClick={onBackToLobby}>Back to the lounge</button>
        ) : (
          <p className="text-center text-sm font-bold text-muted">Waiting for the leader...</p>
        )}
      </section>
    );
  }

  const top = (
    <div className="flex shrink-0 items-center justify-between gap-2 sm:col-start-2">
      <span className="chip text-xs">Question {view.round} of {view.totalRounds}</span>
      {playing && <span className="chip text-xs text-ember">{view.scores.find((s) => s.playerId === playerId)?.score} points</span>}
    </div>
  );

  if (!answer) {
    return (
      <section className="z-20 mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col gap-2.5 px-3 sm:justify-center sm:pb-6">
        {top}
        <TimerBar key={view.round} msLeft={view.msLeft} />
        <h2 key={`prompt-${view.round}`} className="anim-pop shrink-0 py-1 text-center text-[1.6rem] leading-tight font-extrabold text-balance sm:text-3xl">
          {view.prompt}
        </h2>
        <div className="shrink-0">
          {view.myGuess !== null ? (
            <p className="anim-pop rounded-2xl bg-leaf/20 px-4 py-3 text-center text-lg font-bold ring-2 ring-leaf ring-inset">
              You said <strong className="text-2xl font-extrabold whitespace-nowrap">{withUnit(view.myGuess, unit)}</strong>
            </p>
          ) : playing ? (
            <GuessForm key={view.round} unit={unit} msLeft={view.msLeft} onSubmit={onSubmit} />
          ) : (
            <p className="text-center font-bold text-muted">You can watch this game and play the next one.</p>
          )}
        </div>
        {/* Below the form on purpose: this is what the phone keyboard covers. */}
        <div className="mt-auto min-h-0 shrink overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))] sm:mt-4">
          <p className="mb-2 text-center text-sm font-bold text-muted">{view.doneIds.length} of {view.scores.length} ready</p>
          <ul className="flex flex-wrap items-end justify-center gap-x-1 gap-y-2 sm:flex-nowrap">
            {view.scores.map(({ playerId: id }, i) => {
              const done = view.doneIds.includes(id);
              return (
                <li key={id} className="flex w-[4.2rem] min-w-0 flex-col items-center">
                  <span className={`relative ${done ? "" : "anim-bob"}`} style={later(i * -350)}>
                    <Buddy player={byId(id)} className={`h-12 w-12 ${done ? "" : "opacity-60"}`} />
                    {done && <span className="anim-pop absolute -top-1 -right-2 grid h-6 w-6 place-items-center rounded-full border-2 border-night bg-leaf text-sm text-night"><CheckIcon /></span>}
                  </span>
                  <span dir="auto" className={`max-w-full truncate text-xs font-bold ${id === playerId ? "text-ember" : "text-cream/80"}`}>{name(id)}</span>
                </li>
              );
            })}
          </ul>
          <Ruler />
        </div>
      </section>
    );
  }

  return (
    <section className="z-20 mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-2 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:grid sm:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] sm:grid-rows-[auto_minmax(0,1fr)] sm:gap-x-4 lg:max-h-[34rem] lg:my-auto">
      {top}
      <div className="flex min-h-0 shrink-0 flex-col gap-2 sm:col-start-1 sm:row-span-2 sm:row-start-1">
        <h2 className="text-center text-lg leading-tight font-extrabold text-balance sm:text-xl">{view.prompt}</h2>
        <NumberLine key={view.round} view={view} answer={answer} players={players} playerId={playerId} />
        <p className="anim-rise text-center leading-snug font-bold text-balance text-cream/90" style={later(SUSPENSE_MS + 200)}>
          {answer.fact}{" "}
          <a href={answer.source} target="_blank" rel="noreferrer" className="text-[0.7rem] font-normal whitespace-nowrap text-muted underline">
            {new URL(answer.source).hostname.replace(/^(www|en)\./, "")}
          </a>
        </p>
      </div>
      <div className="anim-rise flex min-h-0 flex-1 flex-col gap-1.5 sm:max-h-full" style={later(SUSPENSE_MS + 400)} aria-live="polite">
        {playing && (
          <p className="shrink-0 text-center font-extrabold">
            {!mine ? "You didn't guess this time." : mine.exact ? `Exactly right! +${mine.points}` : `You were ${withUnit(distance(mine.value, answer.value), unit || "years")} off: +${mine.points}`}
          </p>
        )}
        <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {view.guesses.map((g) => (
            <li key={g.playerId} className={`flex shrink-0 items-center gap-2 rounded-2xl px-2.5 py-0.5 ${g.closest ? "bg-leaf/20 ring-2 ring-leaf ring-inset" : "bg-black/25"}`}>
              <Buddy player={byId(g.playerId)} className="h-8 w-8 shrink-0" />
              <span className="min-w-0 flex-1 leading-tight">
                <span dir="auto" className={`block truncate text-left font-extrabold ${g.playerId === playerId ? "text-ember" : ""}`}>{name(g.playerId)}</span>
                <span className="block truncate text-xs font-bold text-muted">
                  {formatNumber(g.value, unit)}{!g.exact && ` (${formatNumber(distance(g.value, answer.value), "off")} off)`}
                </span>
              </span>
              {g.closest && <span className="rounded-lg bg-leaf px-1.5 text-xs leading-5 font-extrabold text-night">{g.exact ? "Exact" : "Closest"}</span>}
              <span className="shrink-0 font-extrabold text-ember">+{g.points}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
