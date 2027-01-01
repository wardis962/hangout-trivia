"use client";

import { useEffect, useRef, useState } from "react";
import type { RunRoundView } from "@/shared/board";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { ZONE_COLORS, ZONE_LETTERS } from "@/components/modes/zones";
import Splash from "@/components/ui/Splash";
import { LOOK, Mascot, Verdict, keyOf, type RoundProps } from "./shared";

/** What is picked but not confirmed yet goes out just before the time is up. */
const SEND_EARLY_MS = 150;

/** Four floors over the fire. Pick one, then once more to jump on it. */
export default function RunRound({ view, teams, act }: RoundProps<RunRoundView>) {
  const t = useT();
  const { stage, team, choices, fallen, chosen, correct } = view;
  const open = stage === "answer" || stage === "steal";
  const [pick, setPick] = useState<{ stage: string; choice: number } | null>(null);
  const picked = open && pick?.stage === stage ? pick.choice : null;
  const latest = useRef<number | null>(null);
  useEffect(() => {
    latest.current = picked;
  });

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      if (latest.current !== null) act({ kind: "choose", choice: latest.current });
    }, view.msLeft - SEND_EARLY_MS);
    return () => clearTimeout(timer);
    // Set once per turn: later views must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, open, act]);

  const choose = (choice: number): void => {
    if (!open || fallen.some((f) => f.choice === choice)) return;
    if (picked === choice) {
      act({ kind: "choose", choice });
      return;
    }
    play("boing");
    setPick({ stage, choice });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const at = Math.max("abcd".indexOf(keyOf(e)), "1234".indexOf(e.key));
      if (at >= 0) choose(at);
      else if (e.key === "Enter" && picked !== null && !(e.target instanceof HTMLButtonElement)) choose(picked);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <h2 className="anim-pop shrink-0 px-2 text-center text-[clamp(1.5rem,5.4vh,3.6rem)] leading-tight font-extrabold text-balance rtl:leading-snug">{view.prompt}</h2>
      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-cols-2 grid-rows-2 gap-3 rounded-3xl bg-[radial-gradient(closest-side,rgb(255_90_31/0.45),rgb(26_10_8/0.85))] p-3">
        {choices.map((text, i) => {
          const fell = fallen.find((f) => f.choice === i);
          const right = correct === i;
          const here = stage === "lock" ? chosen === i : picked === i;
          // At the reveal the winner stands on the right floor.
          const rider = fell ? fell.team : here ? team : right && (view.result?.winner === "A" || view.result?.winner === "B") ? view.result.winner : null;
          const { base, deep, pale } = ZONE_COLORS[i];
          return (
            <div key={i} className="min-h-0">
              <button
                type="button"
                disabled={!open || fell !== undefined}
                aria-pressed={picked === i}
                onClick={() => choose(i)}
                className={`relative flex h-full w-full items-center gap-4 rounded-2xl border-4 px-4 text-start text-white outline-none transition-[transform,opacity,border-color] focus-visible:ring-4 focus-visible:ring-cream ${
                  fell ? "bd-gone" : stage === "lock" ? (here ? "bd-judge" : "opacity-45") : ""
                } ${here || right ? "border-cream" : "border-white/30"} ${here && open ? "-translate-y-1.5" : ""} ${stage === "reveal" && !right && !fell ? "opacity-35" : ""}`}
                style={{ background: `linear-gradient(180deg, ${right ? pale : base}, ${base})`, boxShadow: `0 0.7rem 0 ${deep}` }}
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-3xl font-extrabold [@media(max-height:480px)]:h-9 [@media(max-height:480px)]:w-9 [@media(max-height:480px)]:text-xl" style={{ color: deep }}>
                  {ZONE_LETTERS[i]}
                </span>
                <span className="title-pop min-w-0 flex-1 text-[clamp(1.2rem,4.4vh,3rem)] leading-tight text-balance">{text}</span>
                {rider && (
                  <span key={rider} className="anim-pop">
                    <Mascot team={rider} teams={teams} className={`h-24 w-24 [@media(max-height:480px)]:h-12 [@media(max-height:480px)]:w-12 ${right ? "bd-cheer" : ""}`} />
                  </span>
                )}
                {here && open && (
                  <span className={`absolute -top-3 end-4 rounded-full px-3 text-base font-extrabold text-night ${LOOK[team].bg}`}>{t("Again to jump!")}</span>
                )}
              </button>
            </div>
          );
        })}
      </div>
      {stage === "drop" && <Splash key="steal" text={t("Steal it!")} sub={t("{team}, your chance", { team: teams[team].name })} tone={LOOK[team].tone} delay={1} />}
      {view.result && <Verdict result={view.result} teams={teams} act={act} />}
    </>
  );
}
