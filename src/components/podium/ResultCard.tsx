"use client";

import { useEffect, useRef, useState } from "react";
import { play } from "@/lib/sound";
import { REWARDS, progressOf, type Feats } from "@/shared/cosmetics";
import type { PodiumPlayer, PodiumView, TeamId } from "@/shared/teamMatch";
import { CoinIcon, ItemIcon } from "../lobby/WardrobeArt";
import type { Cast } from "./cast";
import { Names, TEAM_BG, TEAM_TEXT, winnersOf } from "./words";

const LINE_MS = 520;

/** One number that runs from 0 to the total; every line takes its own part of it. */
function useTally(total: number, lines: number, calm: boolean): number {
  const [counted, setCounted] = useState(calm ? total : 0);
  useEffect(() => {
    if (calm || total === 0) return;
    const start = performance.now() + 450;
    let ticks = 0;
    // An interval and not a frame loop: ten steps a second are plenty, and it goes on in a sleeping tab.
    const timer = setInterval(() => {
      const k = Math.min(1, Math.max(0, (performance.now() - start) / (LINE_MS * lines)));
      setCounted(Math.round(total * k));
      if (k > 0 && ticks++ % 2 === 0) play("coin");
      if (k >= 1) clearInterval(timer);
    }, 45);
    return () => clearInterval(timer);
  }, [total, lines, calm]);
  return Math.min(counted, total);
}

function MyCoins({ mine, coins, calm }: { mine: PodiumPlayer; coins: number; calm: boolean }) {
  const { finished, performance: played, wins, bonus } = mine.coins;
  const lines = [
    { label: "Finished", amount: finished },
    { label: "Performance", amount: played },
    { label: "Wins", amount: wins },
    { label: "Bonus", amount: bonus },
  ].filter((l) => l.amount > 0);
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  const counted = useTally(total, lines.length, calm);
  if (total === 0) return null;
  return (
    <div className="shrink-0 rounded-2xl bg-night/55 px-3 py-2" aria-label={`You earned ${total} coins. You have ${coins}.`}>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-0.5 text-sm font-bold text-muted" aria-hidden>
        {lines.map((l, i) => {
          const before = lines.slice(0, i).reduce((sum, x) => sum + x.amount, 0);
          const shown = Math.min(l.amount, Math.max(0, counted - before));
          return (
            <li key={l.label} className={`whitespace-nowrap transition-opacity duration-200 ${shown > 0 ? "" : "opacity-25"}`}>
              {l.label} <span className="font-extrabold text-cream tabular-nums">+{shown}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1 flex items-center justify-between gap-2 border-t-2 border-cream/10 pt-1 font-extrabold" aria-hidden>
        <span className="flex items-center gap-1.5 text-xl text-ember tabular-nums">
          <CoinIcon />+{counted}
        </span>
        <span className="text-sm text-muted">
          You have <span className="text-base text-cream tabular-nums">{(coins - total + counted).toLocaleString("en-US")}</span>
        </span>
      </p>
    </div>
  );
}

/** How far the rewards are, for those this game counted toward. */
function MyRewards({ mine, single, feats }: { mine: PodiumPlayer; single: boolean; feats: Feats }) {
  const counted = { wins: (single ? mine.coins.wins : mine.coins.bonus) > 0, mvps: mine.mvp && mine.coins.bonus > 0 };
  // Only the next one of each kind, so the card stays short.
  const lines = (["wins", "mvps"] as const).flatMap((feat) => {
    const item = counted[feat] ? REWARDS.find((r) => r.goal.feat === feat && feats[feat] <= r.goal.count) : undefined;
    return item ? [{ item, goal: item.goal }] : [];
  });
  if (lines.length === 0) return null;
  return (
    <ul className="flex shrink-0 flex-col gap-1">
      {lines.map(({ item, goal }) => {
        const done = feats[goal.feat] >= goal.count;
        return (
          <li key={item.id} className={`flex items-center gap-2 rounded-2xl px-3 py-1 text-sm font-extrabold ${done ? "anim-pop bg-ember text-night" : "bg-night/55"}`}>
            <ItemIcon kind={item.kind} id={item.id} color="#ffb347" className="h-8 w-8 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{done ? `You earned ${item.name}!` : item.name}</span>
            <span className="shrink-0 tabular-nums">{done ? "New!" : progressOf(goal, feats)}</span>
          </li>
        );
      })}
    </ul>
  );
}

const MEDALS: Record<number, string> = { 1: "bg-ember text-night", 2: "bg-[#cfd8ee] text-night", 3: "bg-[#d98a5c] text-night" };

function Row({ player, me, score, mark }: { player: PodiumPlayer; me: boolean; score: string; mark: React.ReactNode }) {
  return (
    <li data-me={me || undefined} className={`flex items-center gap-2 rounded-xl px-2 py-1 ${me ? "bg-ember/20" : ""}`}>
      {mark}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span dir="auto" className="max-w-full truncate font-extrabold">{player.nickname}</span>
        {player.mvp && <span className="rounded-full bg-ember px-2 text-xs leading-5 font-extrabold text-night">★ MVP</span>}
        {[...new Set(player.titles)].map((title) => (
          <span key={title} className="rounded-full bg-lilac/25 px-2 text-xs leading-5 font-extrabold whitespace-nowrap text-lilac">{title}</span>
        ))}
      </span>
      <span className="shrink-0 font-extrabold tabular-nums">{score}</span>
    </li>
  );
}

function TeamList({ team, view, playerId }: { team: TeamId; view: PodiumView; playerId: string }) {
  return (
    <section className="min-w-0">
      <h3 className={`flex items-center justify-between px-2 pt-1 font-extrabold ${TEAM_TEXT[team]}`}>
        <span>Team {team}</span>
        {view.wins && <span className="text-sm">{view.wins[team]} {view.wins[team] === 1 ? "win" : "wins"}</span>}
      </h3>
      <ul>
        {view.players.filter((p) => p.team === team).map((p) => (
          <Row
            key={p.playerId}
            player={p}
            me={p.playerId === playerId}
            score={`${p.score}%`}
            mark={<span className={`h-3 w-3 shrink-0 rounded-full ${TEAM_BG[team]}`} />}
          />
        ))}
      </ul>
    </section>
  );
}

function Headline({ cast, view }: { cast: Cast; view: PodiumView }) {
  if (cast.kind === "nobody") return <>Nobody scored</>;
  if (cast.kind === "draw") return <>It&apos;s a draw!</>;
  if (cast.kind === "match") return <>Team {view.winner} wins!</>;
  const winners = winnersOf(cast);
  if (cast.actors.length === 1) return <>Nice one, <Names players={winners} />!</>;
  return winners.length === 1 ? <><Names players={winners} /> wins!</> : <>A tie at the top!</>;
}

interface ResultCardProps {
  view: PodiumView;
  cast: Cast;
  playerId: string;
  isLeader: boolean;
  coins: number;
  feats: Feats;
  calm: boolean;
  className: string;
  onBackToLobby: () => void;
}

export default function ResultCard({ view, cast, playerId, isLeader, coins, feats, calm, className, onBackToLobby }: ResultCardProps) {
  const mine = view.players.find((p) => p.playerId === playerId);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // A long list opens at my own line. Not scrollIntoView: that would also move the scene behind the card.
    const row = list.current?.querySelector<HTMLElement>("[data-me]");
    if (list.current && row) list.current.scrollTop = row.offsetTop - list.current.offsetTop - (list.current.clientHeight - row.clientHeight) / 2;
  }, []);
  // Best team first. In a draw the order says nothing.
  const teams: TeamId[] = view.winner === "B" ? ["B", "A"] : ["A", "B"];
  return (
    <section className={`card flex flex-col gap-2 p-3 ${className}`} aria-label="Results">
      <h2 className="shrink-0 truncate text-center text-xl leading-tight font-extrabold text-ember">
        <Headline cast={cast} view={view} />
      </h2>
      {cast.kind === "nobody" && <p className="shrink-0 text-center text-sm font-bold text-muted">It happens to the best of us. Rematch?</p>}
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {view.modeId === null ? (
          <div className="flex flex-col gap-1">
            {teams.map((team) => <TeamList key={team} team={team} view={view} playerId={playerId} />)}
          </div>
        ) : (
          <ol>
            {view.players.map((p) => (
              <Row
                key={p.playerId}
                player={p}
                me={p.playerId === playerId}
                score={p.score.toLocaleString("en-US")}
                mark={
                  <span className={`grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1 text-sm font-extrabold ${(cast.kind !== "nobody" && MEDALS[p.place]) || "bg-night/50 text-muted"}`}>
                    {cast.kind === "nobody" ? "0" : p.place}
                  </span>
                }
              />
            ))}
          </ol>
        )}
      </div>
      {mine && <MyCoins mine={mine} coins={coins} calm={calm} />}
      {mine && <MyRewards mine={mine} single={view.modeId !== null} feats={feats} />}
      {isLeader ? (
        <button className="btn btn-leaf mb-1 shrink-0" onClick={onBackToLobby}>Back to the lounge</button>
      ) : (
        <p className="shrink-0 text-center text-sm font-bold text-muted">Waiting for the leader...</p>
      )}
    </section>
  );
}
