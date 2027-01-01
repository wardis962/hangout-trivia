"use client";

import { useEffect, useRef, useState } from "react";
import { FOOL_POINTS, OPEN_EVERY_MS, TRUTH_POINTS } from "@/shared/bluff";
import { ANSWER_MAX_LENGTH, type BluffView, type PlayerPublic } from "@/shared/types";
import { useT } from "@/lib/i18n";
import { play, vibrate } from "@/lib/sound";
import { useCountdownTicks } from "@/lib/useCountdownTicks";
import Splash from "@/components/ui/Splash";
import NextButton, { onlineOf } from "./NextButton";
import TimerBar from "./TimerBar";

/** Sounds for what just changed. Silent for the first view, so a rejoin never replays anything. */
function useGameSounds(view: BluffView): void {
  const seen = useRef<BluffView | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = view;
    if (!before) return;
    if (view.truth !== null && before.truth === null) {
      const right = view.myVote === view.truth;
      play(right ? "correct" : "strike");
      if (!right) vibrate(120);
      return;
    }
    if (view.stage === before.stage && view.round === before.round) {
      if (view.tooTrue && !before.tooTrue) play("boing");
      else if (view.doneIds.length > before.doneIds.length) {
        const mineNow = (view.myLie && !before.myLie) || (view.myVote !== null && before.myVote === null);
        play(mineNow ? "lock" : "tap");
      }
      return;
    }
    if (view.stage === "write" || view.stage === "vote") play("whoosh");
    if (view.stage === "reveal") play("drumroll");
  }, [view]);
}

/** The strange fact, with a hole in it. The truth drops in at the reveal. */
function Prompt({ view }: { view: BluffView }) {
  const t = useT();
  const [before, after = ""] = view.prompt.split("____");
  const truth = view.truth !== null ? view.options[view.truth].text : null;
  return (
    <h2 key={view.round} className="anim-pop text-center text-xl leading-snug font-extrabold text-balance sm:text-2xl rtl:leading-relaxed">
      {before}
      {truth ? (
        <span dir="auto" className="anim-slam inline-block rounded-lg bg-leaf px-2 text-night">{truth}</span>
      ) : (
        <span className="inline-block w-20 border-b-4 border-dashed border-lilac align-baseline" role="img" aria-label={t("blank")} />
      )}
      {after}
    </h2>
  );
}

function LieForm({ tooTrue, onSubmit }: { tooTrue: boolean; onSubmit: (text: string) => void }) {
  const t = useT();
  const [text, setText] = useState("");
  // The text that was sent last, so the warning goes away once it is changed.
  const [sent, setSent] = useState("");
  const warn = tooTrue && text.trim() === sent;
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setSent(text.trim());
        onSubmit(text);
      }}
    >
      <div className={`flex gap-2 ${warn ? "anim-shake" : ""}`}>
        <input
          className="field min-w-0 flex-1"
          value={text}
          maxLength={ANSWER_MAX_LENGTH}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("Your best lie")}
          aria-label={t("Your lie")}
          autoComplete="off"
          dir="auto"
          enterKeyHint="send"
          autoFocus
        />
        <button className="btn btn-lilac" type="submit" onMouseDown={(e) => e.preventDefault()}>
          {t("Send")}
        </button>
      </div>
      <p className={`text-center text-sm font-bold ${warn ? "text-ember" : "text-muted"}`} role="status">
        {warn ? t("Shhh, that's the real answer! Now write a lie.") : t("Make it sound real, so your friends pick it.")}
      </p>
    </form>
  );
}

function VoteList({ view, playing, onVote }: { view: BluffView; playing: boolean; onVote: (option: number) => void }) {
  const t = useT();
  const voted = view.myVote !== null;
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">
      {view.options.map((option, i) => {
        const chosen = view.myVote === i;
        return (
          <li key={i} className="anim-rise" style={{ animationDelay: `${i * 60}ms` }}>
            <button
              type="button"
              disabled={!playing || voted || option.mine}
              onClick={() => onVote(i)}
              className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border-[3px] px-3 py-2 text-start font-extrabold transition active:scale-[0.98] ${
                chosen ? "border-lilac bg-lilac/25" : "border-cream/10 bg-black/25"
              } ${(voted && !chosen) || option.mine ? "opacity-50" : ""}`}
            >
              <span dir="auto" className="min-w-0 break-words">
                {option.text}
              </span>
              {(option.mine || chosen) && (
                <span className="shrink-0 text-xs text-lilac">{option.mine ? t("your lie") : t("your pick")}</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Who wrote each line and who fell for it, one by one. Lines nobody claims stay a mystery until the truth is out. */
function Reveal({ view, name }: { view: BluffView; name: (id: string) => string }) {
  const t = useT();
  const out = view.truth !== null;
  return (
    <>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {view.options.map((option, i) => {
          const truth = view.truth === i;
          const ours = option.authorIds.length === 0;
          const by = option.authorIds.map(name).join(" + ");
          const later = { animationDelay: `${300 + i * OPEN_EVERY_MS}ms` };
          const voters = <bdi className="text-cream">{option.voterIds.map(name).join(t(", "))}</bdi>;
          return (
            <li key={i} className={`rounded-2xl px-3 py-2 ${truth ? "anim-pop bg-leaf/25 ring-[3px] ring-leaf ring-inset" : "bg-black/25"}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span dir="auto" className="min-w-0 font-extrabold break-words">
                  {option.text}
                </span>
                {truth ? (
                  <span className="shrink-0 text-xs font-extrabold text-leaf">{t("THE TRUTH")}</span>
                ) : ours ? (
                  <span className={`shrink-0 text-xs font-extrabold text-muted ${out ? "anim-pop" : "invisible"}`}>{t("by the game")}</span>
                ) : (
                  <span className="anim-pop shrink-0 text-xs font-extrabold text-lilac" style={later}>
                    {t.rich("by {names}", { names: <bdi>{by}</bdi> })}
                  </span>
                )}
              </div>
              {option.voterIds.length > 0 && (
                <p className="anim-pop text-sm font-bold text-muted" style={later}>
                  {truth
                    ? t.rich("Found by {names} +{n}", { names: voters, n: TRUTH_POINTS })
                    : !ours
                      ? t.rich("Fooled {names}, +{n} for {by}", { names: voters, n: FOOL_POINTS * option.voterIds.length, by: <bdi>{by}</bdi> })
                      : out
                        ? t.rich("Fooled {names}", { names: voters })
                        : t.rich("Picked by {names}", { names: voters })}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {/* Takes its space from the start, so nothing jumps. */}
      <p className={`min-h-10 text-center text-sm font-bold text-balance ${out ? "anim-rise" : ""}`}>{view.fact}</p>
    </>
  );
}

interface BluffProps {
  view: BluffView;
  players: PlayerPublic[];
  playerId: string;
  onSubmit: (text: string) => void;
  onVote: (option: number) => void;
  onNext: () => void;
}

export default function Bluff({ view, players, playerId, onSubmit, onVote, onNext }: BluffProps) {
  const t = useT();
  const name = (id: string): string => (id === playerId ? t("you") : (players.find((p) => p.playerId === id)?.nickname ?? t("someone who left")));
  const playing = view.scores.some((s) => s.playerId === playerId);
  const waiting = !playing ? false : view.stage === "write" ? view.myLie === null : view.stage === "vote" && view.myVote === null;

  useGameSounds(view);
  useCountdownTicks(`${view.round}-${view.stage}`, view.msLeft, waiting);

  const myScore = view.scores.find((s) => s.playerId === playerId)?.score ?? 0;
  const gained = view.gained.find((g) => g.playerId === playerId)?.points ?? 0;
  const found = view.myVote !== null && view.myVote === view.truth;

  return (
    <>
      {/* Outside the card: a card with a blur is the box that fixed children are placed in. */}
      {view.stage === "write" && <Splash key={`round-${view.round}`} text={t("Round {n}", { n: view.round })} sub={t("Write a lie")} tone="ember" />}
      {view.stage === "vote" && <Splash key={`vote-${view.round}`} text={t("Which is true?")} tone="ember" />}
      {view.stage === "reveal" && view.truth !== null && playing && (
        <Splash
          key={`reveal-${view.round}`}
          text={gained > 0 ? t("+{n}", { n: gained }) : t("Fooled!")}
          sub={found ? (gained > TRUTH_POINTS ? t("Truth found, friends fooled") : t("You found the truth")) : gained > 0 ? t("Your lie worked") : view.myVote === null ? t("You didn't pick one") : t("That was a lie")}
          tone={gained > 0 ? "good" : "bad"}
          delay={0.7}
        />
      )}
      <section className="card z-20 mx-3 flex max-h-[75dvh] flex-col gap-2.5 [@media(max-height:700px)]:gap-1.5 [@media(max-height:500px)]:max-h-none overflow-y-auto p-3 sm:mx-auto sm:w-full sm:max-w-3xl">
        <div className="flex items-center justify-between">
          <span className="chip text-xs">
            {t("Round {n}/{total}", { n: view.round, total: view.totalRounds })}
          </span>
          {playing && <span className="chip text-xs text-ember">⭐ {myScore}</span>}
        </div>
        <Prompt view={view} />
        <div className={view.stage === "reveal" && view.truth === null ? "invisible" : ""}>
          <TimerBar key={`${view.round}-${view.stage}-${view.truth}`} msLeft={view.msLeft} warn={view.stage !== "reveal"} />
        </div>
        {!playing && <p className="text-center font-bold text-muted">{t("You can watch this game and play the next one.")}</p>}
        {view.stage === "write" && playing &&
          (view.myLie === null ? (
            <LieForm key={view.round} tooTrue={view.tooTrue} onSubmit={onSubmit} />
          ) : (
            <p className="anim-pop rounded-2xl border-[3px] border-lilac/50 bg-lilac/15 px-3 py-3 text-center font-extrabold">
              {t.rich("Your lie: {lie}", { lie: <span dir="auto" className="text-lilac">{view.myLie}</span> })}
            </p>
          ))}
        {view.stage === "vote" && <VoteList view={view} playing={playing} onVote={onVote} />}
        {view.stage === "reveal" && <Reveal view={view} name={name} />}
        {view.stage === "reveal" && playing && (
          <NextButton
            nextIds={view.nextIds}
            playerId={playerId}
            total={onlineOf(view.scores, players)}
            onNext={onNext}
            className={view.truth === null ? "invisible" : ""}
          />
        )}
        {view.stage !== "reveal" && (
          <p className="text-center text-sm font-bold text-muted">
            {view.stage === "write"
              ? t("{n}/{total} lies ready", { n: view.doneIds.length, total: view.scores.length })
              : t("{n}/{total} picked", { n: view.doneIds.length, total: view.scores.length })}
          </p>
        )}
      </section>
    </>
  );
}
