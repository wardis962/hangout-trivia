"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_EQUIPPED, findColor } from "@/shared/cosmetics";
import { TIERS, flightOf, landsAt, type RareTier } from "@/shared/throughTheRoof";
import { ANSWER_MAX_LENGTH, type PlayerPublic, type ThroughTheRoofView } from "@/shared/types";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { useCountdownTicks } from "@/lib/useCountdownTicks";
import { ItemIcon } from "@/components/lobby/WardrobeArt";
import NextButton, { onlineOf } from "../NextButton";
import TimerBar from "../TimerBar";
import LaunchScene, { type Jumper } from "./LaunchScene";

/** What is still in the field goes out just before the time is up. */
const SEND_EARLY_MS = 150;

const TIER_TEXT: Record<RareTier, string> = {
  common: "text-cream",
  good: "text-leaf",
  rare: "text-team-a",
  ultra: "text-lilac",
  golden: "text-ember",
};

/** Give it a key per round. */
function AnswerForm({ view, onSubmit }: { view: ThroughTheRoofView; onSubmit: (text: string) => void }) {
  const t = useT();
  const [text, setText] = useState("");
  const typed = useRef("");
  const field = useRef<HTMLInputElement>(null);
  const tried = view.myTry;

  useEffect(() => {
    const timer = setTimeout(() => typed.current.trim() && onSubmit(typed.current), view.msLeft - SEND_EARLY_MS);
    return () => clearTimeout(timer);
    // Set once per round: later views must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const count = tried?.count ?? 0;
  useEffect(() => {
    if (count === 0) return;
    play("reject");
    // Ready for the next try, without deleting the last one by hand.
    field.current?.select();
  }, [count]);

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit(text);
      }}
    >
      <div key={count} className={`flex gap-2 ${count > 0 ? "anim-shake" : ""}`}>
        <input
          ref={field}
          className="field min-w-0 flex-1 text-xl font-extrabold"
          value={text}
          maxLength={ANSWER_MAX_LENGTH}
          onChange={(e) => {
            setText(e.target.value);
            typed.current = e.target.value;
          }}
          placeholder={t("Something rare...")}
          aria-label={t("Your answer")}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          dir="auto"
          autoFocus
        />
        <button className="btn btn-leaf shrink-0" type="submit" disabled={!text.trim()} onMouseDown={(e) => e.preventDefault()}>
          {t("Lock in")}
        </button>
      </div>
      <div className="flex min-h-10 flex-wrap items-center justify-center gap-1.5 rounded-xl bg-night/75 px-2 py-1 text-center font-bold" aria-live="polite">
        {!tried ? (
          <span className="text-cream/90">{t("Rarer answers fly higher. Spelling doesn't have to be perfect.")}</span>
        ) : tried.options.length > 0 ? (
          <>
            <span className="text-ember">{t("Did you mean")}</span>
            {tried.options.map((option) => (
              <button key={option} type="button" className="btn !min-h-9 !px-3 !py-1 text-base" onMouseDown={(e) => e.preventDefault()} onClick={() => onSubmit(option)}>
                <bdi>{option}</bdi>
              </button>
            ))}
          </>
        ) : (
          <span className="text-rug wrap-anywhere">
            {t.rich("{answer} isn't on our list. Try another one!", { answer: <bdi>{tried.text}</bdi> })}
          </span>
        )}
      </div>
    </form>
  );
}

function Buddy({ player, className }: { player: PlayerPublic | undefined; className: string }) {
  const { character, color } = player?.equipped ?? DEFAULT_EQUIPPED;
  return <ItemIcon kind="character" id={character} color={findColor(color)?.hex ?? "#ff8a2b"} className={className} />;
}

interface ThroughTheRoofProps {
  view: ThroughTheRoofView;
  players: PlayerPublic[];
  playerId: string;
  onSubmit: (text: string) => void;
  onNext: () => void;
}

export default function ThroughTheRoof({ view, players, playerId, onSubmit, onNext }: ThroughTheRoofProps) {
  const t = useT();
  const { stage, jumps, myAnswer } = view;
  const launch = stage !== "answer";
  const playing = view.scores.some((s) => s.playerId === playerId);
  const byId = (id: string): PlayerPublic | undefined => players.find((p) => p.playerId === id);
  const name = (id: string): string => byId(id)?.nickname ?? t("Left");
  useCountdownTicks(`${view.round}-${stage}`, view.msLeft, stage === "answer" && playing && !myAnswer);

  useEffect(() => {
    if (stage === "answer") play("whoosh");
  }, [stage, view.round]);
  const locked = myAnswer?.name;
  useEffect(() => {
    if (locked && stage === "answer") play("ready");
    // Only when the answer goes in, not when the stage changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  // Everybody keeps their seat for the whole game, whoever is in the lead.
  const jumpers = useMemo(
    () =>
      view.scores
        .map(({ playerId: id }) => id)
        .sort((a, b) => players.findIndex((p) => p.playerId === a) - players.findIndex((p) => p.playerId === b) || (a < b ? -1 : 1))
        .map((id): Jumper => {
          const jump = jumps.find((j) => j.playerId === id);
          const player = players.find((p) => p.playerId === id);
          return { id, name: player?.nickname ?? t("Left"), equipped: player?.equipped ?? DEFAULT_EQUIPPED, answer: jump?.answer ?? "", tier: jump?.tier ?? null, points: jump?.points ?? 0 };
        }),
    [view.scores, jumps, players, t],
  );
  const flight = useMemo(() => flightOf(jumps.map((j) => j.tier)), [jumps]);
  const shown = (tier: RareTier | null): React.CSSProperties => ({ animationDelay: `${landsAt(flight, tier) * 1000 + 120}ms` });

  return (
    <section className={`relative z-20 flex min-h-0 w-full flex-1 flex-col overflow-hidden ${launch ? "sm:flex-row" : ""}`}>
      {/* The same scene for the whole game, so the next round never waits for it. */}
      <div className="relative min-h-0 flex-1">
        <LaunchScene jumpers={jumpers} launch={launch} doneIds={view.doneIds} />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-56 bg-gradient-to-b from-night/85 to-transparent" />
        <div className="absolute inset-x-0 top-0 z-20 mx-auto flex w-full max-w-2xl flex-col gap-2 px-3 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="chip bg-night/70 text-xs">{t("Question {n} of {total}", { n: view.round, total: view.totalRounds })}</span>
            {/* Not during the launch: it would tell how high you are about to fly. */}
            {playing && !launch && <span className="chip bg-night/70 text-xs text-ember">{t("{n} points", { n: view.scores.find((s) => s.playerId === playerId)?.score ?? 0 })}</span>}
          </div>
          {!launch && <TimerBar key={`time-${view.round}`} msLeft={view.msLeft} />}
          <h2 key={`prompt-${view.round}`} className={`anim-pop title-pop text-center leading-tight text-balance rtl:leading-normal ${launch ? "text-lg sm:text-2xl" : "text-[1.6rem] sm:text-4xl"}`}>
            {view.prompt}
          </h2>
          {!launch &&
            (myAnswer ? (
              <p className="anim-pop mx-auto rounded-2xl bg-night/85 px-5 py-2.5 text-center text-lg font-bold ring-2 ring-leaf ring-inset">
                {myAnswer.corrected
                  ? t.rich("We read that as {answer}", { answer: <strong className="text-2xl font-extrabold"><bdi>{myAnswer.name}</bdi></strong> })
                  : t.rich("You said {answer}", { answer: <strong className="text-2xl font-extrabold"><bdi>{myAnswer.name}</bdi></strong> })}
                <span className="block text-sm text-muted">{t("{n} of {total} are on the sofa", { n: view.doneIds.length, total: view.scores.length })}</span>
              </p>
            ) : playing ? (
              <AnswerForm key={`form-${view.round}`} view={view} onSubmit={onSubmit} />
            ) : (
              <p className="text-center font-bold text-cream">{t("You can watch this game and play the next one.")}</p>
            ))}
        </div>
      </div>

      {launch && (
        <div className="flex max-h-[46%] min-h-0 shrink-0 flex-col gap-2 bg-night px-3 pt-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:max-h-none sm:w-80 sm:justify-center lg:w-96" aria-live="polite">
          <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
            {jumps.map((j) => (
              <li
                key={j.playerId}
                className={`anim-rise flex shrink-0 items-center gap-2 rounded-2xl px-2.5 py-1 ${j.tier === "golden" ? "bg-ember/20 ring-2 ring-ember ring-inset" : "bg-cream/8"}`}
                style={shown(j.tier)}
              >
                <Buddy player={byId(j.playerId)} className="h-9 w-9 shrink-0" />
                <span className="min-w-0 flex-1 leading-tight rtl:leading-snug">
                  <span className="block truncate font-extrabold"><bdi>{j.answer || t("No answer")}</bdi></span>
                  <span className={`block truncate text-xs font-bold ${j.playerId === playerId ? "text-ember" : "text-muted"}`}><bdi>{name(j.playerId)}</bdi></span>
                </span>
                {j.tier && <span className={`shrink-0 text-sm font-extrabold ${TIER_TEXT[j.tier]}`}>{t(TIERS[j.tier].name)}</span>}
                <span className="w-9 shrink-0 text-end font-extrabold text-ember">{t("+{n}", { n: j.points })}</span>
              </li>
            ))}
          </ol>
          <div className="anim-rise shrink-0" style={{ animationDelay: `${flight.endAt * 1000}ms` }}>
            {view.goldenFact && <p className="mb-2 text-center text-sm leading-snug text-balance text-cream/90">{view.goldenFact}</p>}
            {stage === "launch" && playing && (
              <NextButton nextIds={view.nextIds} playerId={playerId} total={onlineOf(view.scores, players)} onNext={onNext} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
