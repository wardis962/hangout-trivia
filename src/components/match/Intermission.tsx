"use client";

import { useEffect, useRef, useState } from "react";
import type { GameModeInfo, PlayerPublic } from "@/shared/types";
import { teamOf, type MatchGame, type MatchView, type TeamId } from "@/shared/teamMatch";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { ModePoster } from "@/components/modes/ModeArt";
import TimerBar from "@/components/modes/TimerBar";
import { Buddy, MysteryPoster, Stars, TEAM_LOOK } from "./matchArt";

// When things happen, in time left before the game starts. Somebody who comes in late then sees what the others see.
const VERDICT = 7_400;
const BEST = 6_700;
const STARS = 6_000;
const SPIN = 5_200;
const LAND = 3_300;
const MOMENTS = [VERDICT, BEST, STARS, SPIN, LAND];

const SPIN_MS = 1_750;
const SPIN_POSTERS = 13;

interface IntermissionProps {
  match: MatchView;
  modes: GameModeInfo[];
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  /** Starts the next game now. */
  onSkip: () => void;
}

/** Counts from 0 to `to`. With ms = 0 it is just the number. */
function CountUp({ to, ms }: { to: number; ms: number }) {
  const [shown, setShown] = useState(ms > 0 ? 0 : to);
  useEffect(() => {
    if (ms <= 0) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      setShown(Math.round(to * (1 - (1 - t) ** 2)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, ms]);
  return shown;
}

/** Posters flick past and slow down on the last one. Only a show: the server has picked already. */
function Reel({ posters }: { posters: string[] }) {
  const strip = useRef<HTMLDivElement>(null);
  const last = posters.length - 1;
  useEffect(() => {
    const start = performance.now();
    let seen = 0;
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / SPIN_MS));
      const at = last * (1 - (1 - t) ** 2);
      if (strip.current) strip.current.style.transform = `translateY(${at * 100}%)`;
      if (Math.round(at) !== seen) {
        seen = Math.round(at);
        play("tick");
      }
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [last]);
  return (
    <div ref={strip} className="absolute inset-0 will-change-transform">
      {posters.map((id, i) => (
        <div key={i} className="absolute inset-x-0 h-full border-y-2 border-night" style={{ top: `${-i * 100}%` }}>
          {i === 0 ? <MysteryPoster className="h-full w-full" /> : <ModePoster modeId={id} className="h-full w-full" />}
        </div>
      ))}
    </div>
  );
}

/** The games still in the draw, round and round, ending on the right one. */
function reelFor(modeId: string, modes: readonly GameModeInfo[], games: readonly MatchGame[]): string[] {
  const all = modes.map((m) => m.id);
  const fresh = all.filter((id) => !games.some((g) => g.modeId === id));
  const wheel = fresh.length > 1 && fresh.includes(modeId) ? fresh : all;
  const end = wheel.indexOf(modeId);
  // Number 0 is the mystery poster.
  return Array.from({ length: SPIN_POSTERS }, (_, i) => wheel[(end + SPIN_POSTERS * wheel.length - (SPIN_POSTERS - 1 - i)) % wheel.length] ?? modeId);
}

/** Someone who sees it from the start sees the show. Anyone else, or who wants less motion, sees how it ends. */
function useTimeLeft(msLeft: number, onMoment: (moment: number) => void): number {
  // Read once: the state is sent again whenever somebody comes or goes, and nothing may start over.
  const [arrivedAt] = useState(() => (msLeft <= SPIN || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : msLeft));
  const [left, setLeft] = useState(arrivedAt);
  const tell = useRef(onMoment);
  useEffect(() => {
    const timers = MOMENTS.filter((moment) => moment < arrivedAt).map((moment) =>
      setTimeout(() => {
        setLeft(moment);
        tell.current(moment);
      }, arrivedAt - moment),
    );
    return () => timers.forEach(clearTimeout);
  }, [arrivedAt]);
  return left;
}

export default function Intermission({ match, modes, players, playerId, isLeader, onSkip }: IntermissionProps) {
  const t = useT();
  const last = match.games.at(-1) ?? null;
  const mine = teamOf(match.teams, playerId);
  const [skipped, setSkipped] = useState(false);
  const left = useTimeLeft(match.msLeft, (moment) => {
    if (moment === LAND) play("ready");
    if (!last) return;
    if (moment === VERDICT) play(last.winner && last.winner === mine ? "win" : "turn");
    if (moment === STARS && last.winner) play("lock");
  });
  const [countMs] = useState(() => (left > VERDICT + 400 ? Math.min(1_300, left - VERDICT - 100) : 0));

  useEffect(() => {
    play("whoosh");
  }, []);

  const lastMode = modes.find((m) => m.id === last?.modeId);
  const game = lastMode ? t(lastMode.name) : t("the game");
  // Most games end with their own mark.
  const marked = /[?!]$/.test(game);
  const next = modes.find((m) => m.id === match.modeId);
  const landed = left <= LAND;
  const decided = left <= VERDICT;
  const best = last?.best ?? null;
  const bestPlayer = players.find((p) => p.playerId === best?.playerId);

  const headline = !last
    ? t("First to 2 wins")
    : !decided
      ? marked ? t("Who got {game}", { game }) : t("Who got {game}?", { game })
      : last.winner
        ? marked ? t("{team} wins {game}", { team: t(TEAM_LOOK[last.winner].name), game }) : t("{team} wins {game}!", { team: t(TEAM_LOOK[last.winner].name), game })
        : t("It's level, nobody gets it");

  const panel = (team: TeamId): React.ReactNode => {
    const look = TEAM_LOOK[team];
    const won = !!last && decided && last.winner === team;
    const lost = !!last && decided && last.winner !== null && last.winner !== team;
    const starsIn = left <= STARS;
    const wins = match.wins[team] - (last?.winner === team && !starsIn ? 1 : 0);
    const members = match.teams[team].flatMap((id) => players.find((p) => p.playerId === id) ?? []);
    const size = members.length <= 2 ? "h-16 w-16" : members.length <= 4 ? "h-12 w-12" : members.length <= 6 ? "h-9 w-9 sm:h-11 sm:w-11" : "h-7 w-7 sm:h-9 sm:w-9 [@media(max-height:480px)]:h-8 [@media(max-height:480px)]:w-8";
    return (
      <div
        className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-2 py-2 ring-2 ring-inset transition-[background-color,opacity] duration-300 ${won ? look.solid : look.soft} ${lost ? "opacity-65" : ""}`}
      >
        <p className={`flex items-center gap-1.5 text-lg leading-tight font-extrabold ${won ? "" : look.text}`}>
          {t(look.name)}
          {mine === team && <span className="rounded-md bg-night/80 px-1.5 text-xs leading-5 text-cream">{t("You")}</span>}
        </p>
        {last ? (
          <p className="text-6xl leading-[1.05] font-extrabold tabular-nums [@media(max-height:480px)]:text-5xl"><CountUp to={last.average[team]} ms={countMs} /></p>
        ) : (
          <ul className="flex min-h-24 flex-1 flex-wrap content-center items-center justify-center gap-1">
            {members.map((p, i) => (
              <li key={p.playerId} className="anim-pop" style={{ animationDelay: `${200 + i * 90}ms` }}><Buddy player={p} className={size} /></li>
            ))}
          </ul>
        )}
        <Stars wins={wins} fresh={starsIn && last?.winner === team} className="h-7 w-7" />
      </div>
    );
  };

  return (
    <section className="z-20 mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-3 px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] sm:max-w-4xl lg:my-auto lg:max-h-[34rem] [@media(max-height:700px)]:gap-2" aria-label={t("Between games")}>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-4 overflow-y-auto sm:grid sm:grid-cols-2 sm:items-center [@media(max-height:700px)]:gap-2">
        <div className="flex shrink-0 flex-col gap-2">
          <h2 className={`title-pop grid min-h-[2.2em] place-items-center text-center text-[1.75rem] leading-[1.1] text-balance rtl:leading-[1.3] rtl:[@media(min-height:481px)]:min-h-[2.6em] [@media(max-height:700px)]:text-2xl [@media(max-height:480px)]:min-h-[1.2em] ${last && decided && last.winner ? TEAM_LOOK[last.winner].text : "text-ember"}`} aria-live="polite">
            <span key={headline} className="anim-pop">{headline}</span>
          </h2>
          <div className="flex items-stretch gap-1.5">
            {panel("A")}
            <span className="self-center text-lg font-extrabold text-muted">{last ? t("to") : t("vs")}</span>
            {panel("B")}
          </div>
          {last && <p className="text-center text-xs leading-none font-bold text-muted">{t("Average points per player")}</p>}
          {best && bestPlayer && (
            <p className={`flex h-12 items-center gap-2 rounded-2xl bg-black/30 px-3 ${left <= BEST ? "anim-pop" : "invisible"}`}>
              <Buddy player={bestPlayer} className="h-9 w-9" />
              <span className="min-w-0 flex-1 leading-tight">
                <span dir="auto" className={`block truncate ${t.lang === "ar" ? "text-right" : "text-left"} font-extrabold ${best.playerId === playerId ? "text-ember" : ""}`}>{bestPlayer.nickname}</span>
                <span className="block text-xs font-bold text-muted">{t("Best player")}</span>
              </span>
              <strong className="shrink-0 rounded-lg bg-ember px-2 py-0.5 text-sm font-extrabold text-night">{t(best.title)}</strong>
            </p>
          )}
        </div>

        <article className={`card relative shrink-0 overflow-hidden !border-[3px] transition-colors ${landed ? "!border-ember" : ""}`}>
          <div className="relative h-[clamp(5.5rem,calc(60dvh-18.5rem),13rem)] overflow-hidden sm:h-[clamp(7rem,28dvh,14rem)]">
            {landed || !match.modeId ? (
              <ModePoster modeId={match.modeId ?? ""} className="absolute inset-0 h-full w-full" />
            ) : left <= SPIN ? (
              <Reel posters={reelFor(match.modeId, modes, match.games)} />
            ) : (
              <MysteryPoster className="absolute inset-0 h-full w-full" />
            )}
            <span className="chip absolute top-2 start-2 !bg-night/85 text-xs">{t("Game {n}", { n: match.games.length + 1 })}</span>
          </div>
          <div className="px-3.5 pt-2 pb-2.5" aria-live="polite">
            <h3 key={`${landed}`} className={`text-2xl leading-tight font-extrabold ${landed ? "anim-pop text-ember" : ""}`}>
              {landed ? next && t(next.name) : t("What comes next?")}
            </h3>
            <p className="min-h-[2.75em] leading-snug font-semibold text-pretty text-cream/85 [@media(max-width:380px)]:text-sm">{landed ? next && t(next.description) : t("Any game you have not played yet.")}</p>
          </div>
        </article>
      </div>

      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="sm:flex-1"><TimerBar msLeft={match.msLeft} warn={false} /></div>
        {isLeader ? (
          <button type="button" className="btn btn-leaf mb-1 sm:min-w-44" disabled={skipped} onClick={() => { play("tap"); setSkipped(true); onSkip(); }}>
            {t("Play now")}
          </button>
        ) : (
          <p className="text-center text-sm font-bold text-muted">{t("The game starts by itself.")}</p>
        )}
      </div>
    </section>
  );
}
