"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { findColor } from "@/shared/cosmetics";
import type { PinAction, PlayerPublic, WhereInJordanView } from "@/shared/types";
import type { Pin } from "@/shared/whereInJordan";
import { play } from "@/lib/sound";
import { useCountdownTicks } from "@/lib/useCountdownTicks";
import { ItemIcon } from "@/components/lobby/WardrobeArt";
import Confetti from "@/components/ui/Confetti";
import TimerBar from "./TimerBar";

// The map needs the browser, and nobody else should have to download it.
const StreetMap = dynamic(() => import("./StreetMap"), { ssr: false });

/** How long the photo fills the screen before it makes room for the map. */
const LOOK_MS = 3_000;

const howFar = (km: number): string => (km < 1 ? `${Math.round(km * 1000)} m` : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`);
/** A player's buddy standing on the map. The tip of the tail is the exact spot. */
function BuddyPin({ player, isMe, label }: { player: PlayerPublic; isMe: boolean; label?: string }) {
  return (
    <div className="flex flex-col items-center drop-shadow-[0_3px_3px_rgb(0_0_0/0.4)]">
      {label && (
        <span dir="auto" className={`mb-0.5 max-w-32 truncate rounded-full px-2 text-xs leading-5 font-extrabold ${isMe ? "bg-ember text-night" : "bg-night text-cream"}`}>
          {label}
        </span>
      )}
      <span className={`relative z-10 grid h-11 w-11 place-items-center rounded-full border-[3px] bg-night-2 ${isMe ? "border-ember" : "border-white"}`}>
        <ItemIcon kind="character" id={player.equipped.character} color={findColor(player.equipped.color)?.hex ?? "#ff8a2b"} className="h-8 w-8" />
      </span>
      <span className={`-mt-1 h-0 w-0 border-x-[8px] border-t-[12px] border-x-transparent ${isMe ? "border-t-ember" : "border-t-white"}`} />
    </div>
  );
}

/** The photo: big at first, then a card in the corner. Tap to switch. Give it a key per round. */
function Photo({ src, small, children }: { src: string; small: boolean; children?: React.ReactNode }) {
  const [big, setBig] = useState(true);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => setBig(false), LOOK_MS);
    return () => clearTimeout(timer);
  }, [loaded]);
  const open = big && !small;
  return (
    <div
      className={`absolute top-2 left-2 z-10 overflow-hidden rounded-2xl border-[3px] border-white bg-night-2 shadow-[0_6px_18px_rgb(0_0_0/0.45)] transition-[width,height] duration-300 ${
        open ? "h-[calc(100%-1rem)] w-[calc(100%-1rem)]" : small ? "h-24 w-36 sm:h-[min(10rem,38%)] sm:w-60" : "h-32 w-48 sm:h-[min(14rem,55%)] sm:w-[min(21rem,34%)]"
      }`}
    >
      <button type="button" className="absolute inset-0 h-full w-full" aria-label={open ? "Show the map" : "Make the photo bigger"} onClick={() => setBig(!open)} disabled={small}>
        {!loaded && <span className="absolute inset-0 grid place-items-center font-bold text-muted">Loading the photo...</span>}
        {/* Fills the space around the photo with a blurred copy of itself. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {open && <img src={src} alt="" draggable={false} className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl" />}
        {/* A plain img: the file is already sized for this, and a missing one must not break the round. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Where is this?" draggable={false} onLoad={() => setLoaded(true)} className={`relative h-full w-full ${open ? "object-contain" : "object-cover"}`} />
        {open && <span className="btn btn-rug pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 !py-2 text-sm">Show the map</span>}
      </button>
      {children}
    </div>
  );
}

interface WhereInJordanProps {
  view: WhereInJordanView;
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  onPin: (action: PinAction) => void;
  onBackToLobby: () => void;
}

export default function WhereInJordan({ view, players, playerId, isLeader, onPin, onBackToLobby }: WhereInJordanProps) {
  const { stage, map, answer } = view;
  // Shown at once, without waiting for the server. Counts for its own round only.
  const [dropped, setDropped] = useState<{ round: number; pin: Pin } | null>(null);
  const pin = dropped?.round === view.round ? dropped.pin : view.myPin;
  const locked = view.lockedIds.includes(playerId);
  const canMove = stage === "guess" && !locked;
  const playing = view.scores.some((s) => s.playerId === playerId);
  const mine = view.guesses.find((g) => g.playerId === playerId);
  const name = (id: string): string => players.find((p) => p.playerId === id)?.nickname ?? "Left";
  useCountdownTicks(`${view.round}-${stage}`, view.msLeft, canMove);

  useEffect(() => {
    if (stage === "guess") play("whoosh");
    else if (stage === "reveal") play(mine && mine.points >= 50 ? "correct" : "reject");
    else play(view.scores[0]?.playerId === playerId ? "fanfare" : "win");
    // Once per stage: later views of the same stage must not replay anything.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, view.round]);

  function pick(spot: Pin): void {
    setDropped({ round: view.round, pin: spot });
    play("tap");
    onPin({ ...spot, lock: false });
  }

  if (stage === "results") {
    const best = view.scores[0]?.score ?? 0;
    const winners = view.scores.filter((s) => s.score === best && best > 0);
    return (
      <section className="card anim-rise z-20 mx-auto mt-2 flex max-h-[85%] w-[calc(100%-1.5rem)] max-w-xl flex-col gap-3 p-4">
        {winners.some((s) => s.playerId === playerId) && <Confetti />}
        <h2 className="title-pop text-center text-3xl text-ember">
          {winners.length === 1 ? <><bdi>{name(winners[0].playerId)}</bdi> knows Jordan best!</> : winners.length > 1 ? "It's a tie!" : "Everyone got lost!"}
        </h2>
        <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {view.scores.map((s) => {
            const p = players.find((x) => x.playerId === s.playerId);
            const place = view.scores.findIndex((o) => o.score === s.score) + 1;
            return (
              <li key={s.playerId} className={`flex shrink-0 items-center gap-3 rounded-2xl px-3 py-1.5 font-extrabold ${place === 1 ? "bg-ember/20 ring-2 ring-ember ring-inset" : "bg-black/25"}`}>
                <span className="w-5 text-center text-muted">{place}</span>
                {p && <ItemIcon kind="character" id={p.equipped.character} color={findColor(p.equipped.color)?.hex ?? "#ff8a2b"} className="h-9 w-9 shrink-0" />}
                <span dir="auto" className="min-w-0 flex-1 truncate">{name(s.playerId)}{s.playerId === playerId ? " (you)" : ""}</span>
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

  const me = players.find((p) => p.playerId === playerId);
  const pins = answer
    ? view.guesses.flatMap((g) => {
        const p = players.find((x) => x.playerId === g.playerId);
        const isMe = g.playerId === playerId;
        return p ? [{ id: g.playerId, pin: g.pin, mine: isMe, look: <BuddyPin player={p} isMe={isMe} label={`${p.nickname} ${howFar(g.km)}`} /> }] : [];
      })
    : pin && me
      ? [{ id: playerId, pin, mine: true, look: <BuddyPin player={me} isMe /> }]
      : [];

  return (
    <section className="z-20 mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-2 px-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border-[3px] border-cream/80">
        <StreetMap
          mapId={map}
          round={view.round}
          pins={pins}
          onPick={canMove && playing ? pick : undefined}
          answer={
            answer && {
              pin: answer,
              look: (
                <svg viewBox="0 0 24 30" className="anim-slam h-14 w-11 drop-shadow-[0_3px_3px_rgb(0_0_0/0.45)]" aria-hidden>
                  <path d="M12 29.500C5 20 1.5 16.5 1.5 11.500a10.5 10.5 0 0 1 21 0c0 5-3.5 8.5-10.5 18Z" fill="#1fa463" stroke="#fff" strokeWidth={1.8} />
                  <path d="m12 5.5 1.8 3.7 4.1.6-3 2.9.7 4-3.6-1.9-3.6 1.9.7-4-3-2.9 4.1-.6Z" fill="#fff" />
                </svg>
              ),
            }
          }
        />
        <Photo key={view.round} src={view.photo} small={answer !== null} />
        <div className="pointer-events-none absolute top-2 right-2 z-20 flex flex-col items-end gap-1.5">
          <span className="chip !bg-night/85 text-xs">Photo {view.round} of {view.totalRounds}</span>
          {playing && <span className="chip !bg-night/85 text-xs text-ember">{view.scores.find((s) => s.playerId === playerId)?.score} points</span>}
        </div>
      </div>

      {answer ? (
        <div className="anim-pop flex shrink-0 flex-col gap-0.5 px-2" aria-live="polite">
          <h2 className="text-xl leading-tight font-extrabold text-ember">{answer.name}</h2>
          <p className="text-sm leading-snug font-semibold text-cream/85">{answer.fact}</p>
          {playing && (
            <p className="font-extrabold">
              {mine ? `You were ${howFar(mine.km)} away: +${mine.points}${mine.closest ? ", closest of all!" : ""}` : "You didn't drop a pin this time."}
            </p>
          )}
          <a href={answer.source} target="_blank" rel="noreferrer" className="w-fit max-w-full truncate text-[0.7rem] text-muted underline">
            {answer.credit}
          </a>
        </div>
      ) : (
        <div className="flex shrink-0 flex-col gap-2 pb-1">
          <TimerBar key={view.round} msLeft={view.msLeft} />
          {playing && (
            <button className="btn btn-rug w-full" disabled={!pin || locked} onClick={() => { if (pin) { play("ready"); onPin({ ...pin, lock: true }); } }}>
              {locked ? `Locked in. ${view.lockedIds.length} of ${view.scores.length} ready` : pin ? "Lock it in" : `It's somewhere in ${map === "jordan" ? "Jordan" : "Amman"}. Tap the map`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
