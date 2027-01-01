"use client";

import { useEffect, useRef, useState } from "react";
import { teamOf, type TeamId, type Teams } from "@/shared/teamMatch";
import { ANSWER_MAX_LENGTH, type HotPotatoView, type PlayerPublic } from "@/shared/types";
import { useT } from "@/lib/i18n";
import { play, vibrate } from "@/lib/sound";
import Splash from "@/components/ui/Splash";
import { BurntPotato, Potato } from "./ModeArt";

const NO_TEAM = { text: "text-ember", ring: "border-ember", button: "" };
const TEAM_LOOK: Record<TeamId, typeof NO_TEAM> = {
  A: { text: "text-team-a", ring: "border-team-a", button: "btn-team-a" },
  B: { text: "text-team-b", ring: "border-team-b", button: "btn-team-b" },
};

/** How often the fuse spits. It follows the heat, so it does not tell the time either. */
const SIZZLE_MS = { 1: 1_300, 2: 650, 3: 300 };

// Only this game moves like this. The wilder shaking is for people who have not asked for less motion.
const MOTION = `
@keyframes hp-shake { 0%, 100% { transform: translate(0, 0) rotate(calc(var(--amp) * -1deg)); } 25% { transform: translate(calc(var(--amp) * 0.5px), calc(var(--amp) * -0.4px)); } 50% { transform: translate(0, 0) rotate(calc(var(--amp) * 1deg)); } 75% { transform: translate(calc(var(--amp) * -0.5px), calc(var(--amp) * 0.3px)); } }
@keyframes hp-catch { 0% { transform: translate(var(--from), -70px) rotate(var(--spin)) scale(0.6); } 70% { transform: translate(0, 6px) scale(1.12, 0.9); } 100% { transform: none; } }
@keyframes hp-spark { 0%, 100% { transform: scale(0.75) rotate(0); } 50% { transform: scale(1.25) rotate(40deg); } }
@keyframes hp-flames { 0%, 100% { transform: scaleY(0.92); } 50% { transform: scaleY(1.1) skewX(4deg); } }
@keyframes hp-danger { 50% { opacity: 0.45; } }
@keyframes hp-flash { from { opacity: 0.95; } to { opacity: 0; } }
.hp-flash { display: none; }
.hp-flames { transform-box: fill-box; transform-origin: 50% 100%; }
@media (prefers-reduced-motion: no-preference) {
  .hp-shake { animation: hp-shake var(--beat) linear infinite; }
  .hp-catch { animation: hp-catch 360ms ease-in both; }
  .hp-screen .hp-spark { animation: hp-spark 220ms ease-in-out infinite; }
  .hp-screen .hp-flames { animation: hp-flames 180ms ease-in-out infinite; }
  .hp-danger { animation: hp-danger 700ms ease-in-out infinite; }
  .hp-flash { display: block; animation: hp-flash 700ms ease-out both; }
}`;
const SHAKE = { 1: { "--amp": 2.5, "--beat": "1400ms" }, 2: { "--amp": 5, "--beat": "380ms" }, 3: { "--amp": 8, "--beat": "150ms" } };

/** Sounds for what just changed. Silent for the first view, so a rejoin never replays anything. */
function useGameSounds(view: HotPotatoView, playerId: string): void {
  const seen = useRef<HotPotatoView | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = view;
    if (!before) return;
    const mine = view.holderId === playerId;
    if (view.stage !== before.stage) {
      if (view.stage === "boom") {
        play(view.lostId ? "explode" : "win");
        if (view.lostId) vibrate(view.lostId === playerId ? [250, 60, 400] : 150);
        return;
      }
      if (view.stage === "ready") play("whoosh");
      if (view.stage === "hold") play(mine ? "turn" : "run");
      if (view.stage === "hold" && mine) vibrate(90);
      return;
    }
    if (view.stage !== "hold") return;
    if (view.turn !== before.turn) {
      if (mine) {
        play("turn");
        vibrate(90);
      } else play(view.last?.playerId === playerId ? "correct" : "whoosh");
    } else if (view.rejected && view.rejected.count !== before.rejected?.count) {
      play("reject");
      if (mine) vibrate(40);
    }
  }, [view, playerId]);

  useEffect(() => {
    if (view.stage !== "hold") return;
    const timer = setInterval(() => play("sizzle"), SIZZLE_MS[view.heat]);
    return () => clearInterval(timer);
  }, [view.stage, view.heat]);
}

/**
 * Stays mounted and focusable for the whole game: phones only open the keyboard on a tap,
 * so a player who keeps it open can type the moment the potato arrives.
 */
function AnswerForm({ view, mine, look, onSubmit }: { view: HotPotatoView; mine: boolean; look: typeof NO_TEAM; onSubmit: (text: string) => void }) {
  const t = useT();
  const [text, setText] = useState("");
  const { turn, round } = view;
  const [seen, setSeen] = useState({ turn, round, mine });
  if (seen.turn !== turn || seen.mine !== mine) {
    setSeen({ turn, round, mine });
    // Gone once it was used, or once there is a new question. What you prepare while waiting stays.
    if ((seen.mine && seen.turn !== turn) || seen.round !== round) setText("");
  }

  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const tries = mine ? (view.rejected?.count ?? 0) : 0;
  const wrong = view.rejected?.text;
  useEffect(() => {
    if (tries === 0) return;
    // The next letter replaces the wrong answer, unless it is being fixed already.
    // The input itself is never remounted, so the keyboard stays open.
    if (document.activeElement === input.current && input.current?.value.trim() === wrong) input.current?.select();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    form.current?.animate(
      [0, -8, 8, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 320, easing: "ease-in-out" },
    );
  }, [tries, wrong]);

  return (
    <form
      ref={form}
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (mine && text.trim()) onSubmit(text);
      }}
    >
      <input
        ref={input}
        className={`field flex-1 ${mine ? `${look.ring} anim-glow` : ""}`}
        value={text}
        maxLength={ANSWER_MAX_LENGTH}
        onChange={(e) => setText(e.target.value)}
        placeholder={mine ? t("Type it, quick!") : t("Tap here to get ready")}
        aria-label={t("Your answer")}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="send"
        dir="auto"
        autoFocus
      />
      <button
        className={`btn ${look.button}`}
        type="submit"
        disabled={!mine}
        onMouseDown={(e) => e.preventDefault()} // keeps the keyboard open
      >
        {t("Send")}
      </button>
    </form>
  );
}

interface HotPotatoProps {
  view: HotPotatoView;
  players: PlayerPublic[];
  playerId: string;
  /** Null when everyone plays for themselves. */
  teams: Teams | null;
  onSubmit: (text: string) => void;
}

export default function HotPotato({ view, players, playerId, teams, onSubmit }: HotPotatoProps) {
  const t = useT();
  useGameSounds(view, playerId);

  const name = (id: string | null): string => players.find((p) => p.playerId === id)?.nickname ?? t("Someone who left");
  const who = (id: string | null): string => (id === playerId ? t("You") : name(id));
  const lookOf = (id: string | null): typeof NO_TEAM => {
    const team = teams && id ? teamOf(teams, id) : null;
    return team ? TEAM_LOOK[team] : NO_TEAM;
  };
  const { stage, holderId, nextId, heat, last, rejected, lostId } = view;
  const over = stage === "boom" || stage === "results";
  const mine = holderId === playerId;
  const holding = stage === "hold" && mine;
  const me = view.scores.find((s) => s.playerId === playerId);

  const card = useRef<HTMLElement>(null);
  const exploded = stage === "boom" && lostId !== null;
  useEffect(() => {
    if (!exploded || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    card.current?.animate(
      [0, -14, 12, -9, 7, -4, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? 6 : -4}px)` })),
      { duration: 520, easing: "ease-out" },
    );
  }, [exploded]);

  const splash = exploded
    ? { key: `boom-${view.round}`, text: t("BOOM!"), sub: lostId === playerId ? t("You got burnt") : undefined, tone: "bad" as const }
    : stage === "boom"
      ? { key: `boom-${view.round}`, text: t("Phew!"), sub: t("Every answer is used"), tone: "good" as const }
      : stage === "ready"
        ? { key: `round-${view.round}`, text: t("Round {n}", { n: view.round }), sub: undefined, tone: "ember" as const }
        : null;
  // Potatoes fly in from outside the screen to me, and from the names to somebody else.
  const thrown = (mine ? -1 : 1) * (t.lang === "ar" ? -1 : 1);

  return (
    <div className="hp-screen contents">
      <style>{MOTION}</style>
      {/* Outside the card: a card with a blur is the box that fixed children are placed in. */}
      {splash && <Splash key={splash.key} text={splash.text} sub={splash.sub} tone={splash.tone} />}
      {exploded && <div key={view.round} className="hp-flash pointer-events-none fixed inset-0 z-40 bg-[radial-gradient(circle_at_50%_30%,#fff1dc,#ffb347_45%,#e2475a)]" aria-hidden />}
      {stage === "hold" && heat > 1 && (
        <div className={`pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(closest-side,transparent_55%,rgb(226_71_90/0.55))] ${heat === 3 ? "hp-danger" : "opacity-50"}`} aria-hidden />
      )}

      <section
        ref={card}
        className={`card z-20 mx-3 flex flex-col gap-2 p-3 sm:mx-auto sm:w-[calc(100%-1.5rem)] sm:max-w-3xl [@media(max-height:500px)_and_(min-width:600px)]:grid [@media(max-height:500px)_and_(min-width:600px)]:max-w-none [@media(max-height:500px)_and_(min-width:600px)]:grid-cols-2 [@media(max-height:500px)_and_(min-width:600px)]:gap-x-4 ${
          holding ? `!border-[3px] ${lookOf(playerId).ring}` : ""
        }`}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="chip text-xs">
              {t("Round {n}/{total}", { n: view.round, total: view.totalRounds })}
            </span>
            {me && <span className="chip text-xs text-ember">⭐ {me.score}</span>}
          </div>
          <h2 key={view.round} className="anim-pop text-center text-2xl leading-tight font-extrabold text-balance rtl:leading-normal">
            {view.prompt}
          </h2>

          <div className="flex min-h-26 items-center justify-center gap-3">
            <div
              key={over ? `over-${view.round}` : view.turn}
              className={`shrink-0 ${over ? "anim-slam" : "hp-catch"}`}
              style={{ "--from": `${thrown * (mine ? 90 : 130)}px`, "--spin": `${thrown * 200}deg` } as React.CSSProperties}
            >
              <svg
                viewBox={over && lostId ? "-66 -66 132 132" : "-54 -62 108 104"}
                className={`h-28 w-28 overflow-visible [@media(max-height:700px)]:h-24 [@media(max-height:700px)]:w-24 [@media(max-height:500px)]:h-20 [@media(max-height:500px)]:w-20 ${stage === "hold" ? "hp-shake" : ""}`}
                style={SHAKE[heat] as React.CSSProperties}
                role="img"
                aria-label={over && lostId ? t("The potato exploded") : heat === 3 ? t("The potato is burning") : heat === 2 ? t("The potato is getting hot") : t("The potato")}
              >
                {over && lostId ? <BurntPotato /> : <Potato heat={over ? 1 : heat} />}
              </svg>
            </div>

            <div className="flex min-w-0 flex-col items-start gap-1" aria-live="polite">
              {over ? (
                lostId ? (
                  <>
                    <p className={`title-pop max-w-full truncate text-3xl leading-tight rtl:leading-normal ${lookOf(lostId).text}`} dir="auto">
                      {who(lostId)}
                    </p>
                    <p className="font-extrabold">{t("got burnt!")}</p>
                  </>
                ) : (
                  <p className="title-pop text-2xl text-leaf">{t("Nobody got burnt!")}</p>
                )
              ) : mine ? (
                <p key={view.turn} className={`title-pop anim-pop text-3xl leading-none rtl:leading-normal ${lookOf(playerId).text}`}>
                  {stage === "ready" ? t("You start!") : t("YOU HAVE IT!")}
                </p>
              ) : (
                <>
                  <p key={view.turn} className={`title-pop anim-pop max-w-full truncate text-3xl leading-tight rtl:leading-normal ${lookOf(holderId).text}`} dir="auto">
                    {name(holderId)}
                  </p>
                  <p className="leading-tight font-extrabold">{stage === "ready" ? t("starts") : t("has the potato")}</p>
                </>
              )}
              {!over && nextId && nextId !== holderId && (
                <p className={`chip mt-1 max-w-full text-sm ${nextId === playerId ? `${lookOf(playerId).ring} ${lookOf(playerId).text}` : ""}`}>
                  <span className="shrink-0">{nextId === playerId ? t("You're next!") : t("Next:")}</span>
                  {nextId !== playerId && (
                    <bdi className={`min-w-0 truncate ${lookOf(nextId).text}`}>{name(nextId)}</bdi>
                  )}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          {me ? (
            <AnswerForm view={view} mine={holding} look={lookOf(playerId)} onSubmit={onSubmit} />
          ) : (
            <p className="text-center font-bold text-muted">{t("You can watch this game and play the next one.")}</p>
          )}
          {over ? (
            <ul className="flex max-h-28 min-h-22 flex-wrap content-start justify-center gap-1.5 overflow-y-auto">
              {[...view.gained]
                .sort((a, b) => b.points - a.points)
                .map((g, i) => (
                  <li key={g.playerId} className="anim-pop chip max-w-full text-sm" style={{ animationDelay: `${500 + i * 90}ms` }}>
                    <bdi className={`min-w-0 truncate ${teams ? lookOf(g.playerId).text : ""}`}>{who(g.playerId)}</bdi>
                    <span className={`shrink-0 ${g.points > 0 ? "text-leaf" : "text-rug"}`}>{g.points > 0 ? t("+{n}", { n: g.points }) : "0"}</span>
                  </li>
                ))}
            </ul>
          ) : (
            <>
              <p className="min-h-6 text-center text-sm font-extrabold" aria-live="polite">
                {rejected ? (
                  <span key={`r${rejected.count}`} className="anim-pop inline-block max-w-full truncate text-ember">
                    {rejected.reason === "used"
                      ? t.rich("{answer} was already said!", { answer: <bdi>{rejected.text}</bdi> })
                      : t.rich("{answer} isn't on the list!", { answer: <bdi>{rejected.text}</bdi> })}
                  </span>
                ) : last?.kind === "skipped" ? (
                  <span key={view.turn} className="anim-pop inline-block max-w-full truncate text-muted">
                    {last.playerId === playerId ? t("You went offline") : t.rich("{name} went offline", { name: <bdi>{name(last.playerId)}</bdi> })}
                  </span>
                ) : last ? (
                  <span key={view.turn} className="anim-pop inline-block max-w-full truncate text-leaf">
                    {last.playerId === playerId
                      ? t.rich("You said {answer}", { answer: <bdi>{last.answer}</bdi> })
                      : t.rich("{name} said {answer}", { name: <bdi>{name(last.playerId)}</bdi>, answer: <bdi>{last.answer}</bdi> })}
                  </span>
                ) : (
                  <span className="text-muted">{stage === "ready" ? t("Get ready...") : t("Name one and pass it on")}</span>
                )}
              </p>
              {/* Newest first, so those are never scrolled away. Always the same height, or the room behind would jump. */}
              <ul className="flex h-11 flex-wrap content-start justify-center gap-1 overflow-y-auto" aria-label={t("Already said")}>
                {[...view.used].reverse().map((answer) => (
                  <li key={answer} className="anim-pop rounded-lg bg-black/30 px-2 py-0.5 text-xs font-bold text-muted">
                    <bdi>{answer}</bdi>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
