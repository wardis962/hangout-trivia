"use client";

import { useEffect, useRef, useState } from "react";
import {
  ANSWER_MAX_LENGTH,
  type AnswerOutcome,
  type JudgeAction,
  type NoDuplicatesView,
  type PlayerPublic,
} from "@/shared/types";
import { msg, useT } from "@/lib/i18n";
import { play, vibrate } from "@/lib/sound";
import { useCountdownTicks } from "@/lib/useCountdownTicks";
import Splash from "@/components/ui/Splash";
import TimerBar from "./TimerBar";

const VERDICT: Record<AnswerOutcome, { title: string; sub: string; tone: "good" | "bad" | "ember" }> = {
  unique: { title: msg("+100!"), sub: msg("Nobody else said it"), tone: "good" },
  duplicate: { title: msg("Twins!"), sub: msg("Someone said the same"), tone: "bad" },
  invalid: { title: msg("Rejected"), sub: msg("The leader said no"), tone: "bad" },
  blank: { title: msg("Too slow!"), sub: msg("No answer this time"), tone: "ember" },
};

/** Sounds for what just changed. Silent for the first view, so a rejoin never replays anything. */
function useGameSounds(view: NoDuplicatesView, playerId: string): void {
  const seen = useRef<NoDuplicatesView | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = view;
    if (!before) return;
    if (view.stage === before.stage && view.round === before.round) {
      if (view.submittedIds.length > before.submittedIds.length) play(view.myAnswer && !before.myAnswer ? "lock" : "tap");
      return;
    }
    if (view.stage === "answering") play("whoosh");
    if (view.stage === "judging") play("whoosh");
    if (view.stage === "reveal") {
      const mine = view.reveal.find((r) => r.playerId === playerId)?.outcome;
      if (mine === "unique") play("correct");
      else {
        play("strike");
        vibrate(120);
      }
    }
  }, [view, playerId]);
}

function AnswerForm({ locked, onSubmit }: { locked: string | null; onSubmit: (text: string) => void }) {
  const t = useT();
  const [text, setText] = useState("");
  if (locked !== null) {
    return (
      <p className="anim-pop rounded-2xl border-[3px] border-leaf/50 bg-leaf/15 px-3 py-3 text-center font-extrabold">
        🔒 {t.rich("Locked in: {answer}", { answer: <span dir="auto" className="text-leaf">{locked}</span> })}
      </p>
    );
  }
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit(text);
      }}
    >
      <input
        className="field flex-1"
        value={text}
        maxLength={ANSWER_MAX_LENGTH}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("Something nobody else will say")}
        aria-label={t("Your answer")}
        autoComplete="off"
        dir="auto"
        enterKeyHint="send"
        autoFocus
      />
      <button className="btn btn-leaf" type="submit" onMouseDown={(e) => e.preventDefault()}>
        {t("Lock in")}
      </button>
    </form>
  );
}

interface NoDuplicatesProps {
  view: NoDuplicatesView;
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  onSubmit: (text: string) => void;
  onJudge: (action: JudgeAction) => void;
}

export default function NoDuplicates({
  view,
  players,
  playerId,
  isLeader,
  onSubmit,
  onJudge,
}: NoDuplicatesProps) {
  const t = useT();
  const name = (id: string): string => players.find((p) => p.playerId === id)?.nickname ?? t("Left");
  const mine = view.reveal.find((r) => r.playerId === playerId);

  useGameSounds(view, playerId);
  const playing = view.scores.some((s) => s.playerId === playerId);
  useCountdownTicks(`${view.round}-${view.stage}`, view.msLeft, view.stage === "answering" && playing && view.myAnswer === null);

  const myScore = view.scores.find((s) => s.playerId === playerId)?.score ?? 0;

  return (
    <>
    {/* Outside the card: a card with a blur is the box that fixed children are placed in. */}
    {view.stage === "answering" && <Splash key={`round-${view.round}`} text={t("Round {n}", { n: view.round })} tone="ember" />}
    {view.stage === "reveal" && mine && (
      <Splash key={`reveal-${view.round}`} text={t(VERDICT[mine.outcome].title)} sub={t(VERDICT[mine.outcome].sub)} tone={VERDICT[mine.outcome].tone} />
    )}
    <section className="card z-20 mx-3 flex max-h-[62dvh] flex-col gap-2.5 overflow-y-auto p-3">
      <div className="flex items-center justify-between">
        <span className="chip text-xs">
          {t("Round {n}/{total}", { n: view.round, total: view.totalRounds })}
        </span>
        {playing && <span className="chip text-xs text-ember">⭐ {myScore}</span>}
      </div>
      <h2 key={view.round} className="anim-pop text-center text-2xl leading-tight font-extrabold rtl:leading-normal">
        {view.prompt}
      </h2>
      <TimerBar key={`${view.round}-${view.stage}`} msLeft={view.msLeft} warn={view.stage === "answering"} />
      {view.stage === "answering" ? (
        <>
          {playing ? (
            <AnswerForm key={view.round} locked={view.myAnswer} onSubmit={onSubmit} />
          ) : (
            <p className="text-center font-bold text-muted">{t("You can watch this game and play the next one.")}</p>
          )}
          <p className="text-center text-sm font-bold text-muted">
            {t("{n}/{total} locked in", { n: view.submittedIds.length, total: view.scores.length })}
          </p>
        </>
      ) : view.stage === "judging" ? (
        <div className="flex flex-col gap-2">
          <p className="text-center text-sm font-bold text-muted">
            {isLeader ? t("Tap an answer to reject it, or tap again to allow it.") : t("The leader is checking the answers...")}
          </p>
          <ul className="flex flex-col gap-1.5">
            {view.judge.map((entry, i) => {
              // My own answer too, unless the list turned it down: that is not mine to allow.
              const canJudge = isLeader && (entry.playerId !== playerId || !entry.unlisted);
              return (
                <li key={entry.playerId} className="anim-rise" style={{ animationDelay: `${i * 60}ms` }}>
                  <button
                    type="button"
                    disabled={!canJudge}
                    onClick={() => {
                      play("tap");
                      onJudge({ kind: "toggle", playerId: entry.playerId });
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-2xl border-[3px] px-3 py-2 text-start transition active:scale-[0.98] ${
                      entry.rejected ? "border-rug/60 bg-rug/15" : "border-cream/10 bg-black/25"
                    } ${canJudge ? "" : "cursor-default"}`}
                  >
                    <span className={entry.rejected ? "line-through opacity-60" : ""}>
                      <span className="text-xs font-bold text-muted"><bdi>{name(entry.playerId)}</bdi>: </span>
                      <strong dir="auto" className="text-lg">
                        {entry.answer}
                      </strong>
                    </span>
                    <span className="shrink-0 text-xs font-extrabold">
                      {entry.rejected ? (
                        <span className="text-rug">{entry.unlisted ? t("not on the list") : t("rejected")}</span>
                      ) : entry.unlisted ? (
                        <span className="text-leaf">{t("allowed")}</span>
                      ) : entry.sameCount > 0 ? (
                        <span className="text-ember">{t("twins x{n}", { n: entry.sameCount + 1 })}</span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {isLeader && (
            <button className="btn btn-leaf w-full" onClick={() => onJudge({ kind: "done" })}>
              {t("Done")}
            </button>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {view.reveal.map((r, i) => (
            <li
              key={r.playerId}
              className={`anim-pop flex items-center justify-between gap-2 rounded-2xl px-3 py-2 font-extrabold ${
                r.outcome === "unique" ? "bg-leaf/20 text-leaf" : "bg-black/25 text-muted"
              } ${r.playerId === playerId ? "ring-2 ring-ember" : ""}`}
              style={{ animationDelay: `${i * 120}ms` }}
            >
              <span className="truncate rtl:leading-normal">
                <span className="text-xs"><bdi>{name(r.playerId)}</bdi>: </span>
                <span dir="auto" className="text-cream">
                  {r.answer || "—"}
                </span>
              </span>
              <span className="shrink-0">{r.points > 0 ? t("+{n}", { n: r.points }) : r.outcome === "duplicate" ? t("twins") : "0"}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
    </>
  );
}
