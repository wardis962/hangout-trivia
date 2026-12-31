"use client";

import { useEffect } from "react";
import type { PotatoRoundView } from "@/shared/board";
import { TEAM_IDS } from "@/shared/teamMatch";
import { play } from "@/lib/sound";
import { BurntPotato, Potato } from "@/components/modes/ModeArt";
import Splash from "@/components/ui/Splash";
import { AnswerField, LOOK, Mascot, TeamName, Verdict, type RoundProps } from "./shared";

/** How often the fuse spits. It follows the heat, so it does not tell the time either. */
const SIZZLE_MS = { 1: 1_300, 2: 650, 3: 300 };
const SHAKE = { 1: { "--amp": 2.5, "--beat": "1400ms" }, 2: { "--amp": 5, "--beat": "380ms" }, 3: { "--amp": 9, "--beat": "150ms" } };

export default function PotatoRound({ view, teams, act }: RoundProps<PotatoRoundView>) {
  const { stage, team, heat, turn, used, rejected, lost } = view;
  const hold = stage === "hold";
  useEffect(() => {
    if (!hold) return;
    const timer = setInterval(() => play("sizzle"), SIZZLE_MS[heat]);
    return () => clearInterval(timer);
  }, [hold, heat]);

  const side = (lost ?? team) === "A" ? -1 : 1;
  return (
    <>
      <h2 className="anim-pop shrink-0 px-2 text-center text-[clamp(1.6rem,6vh,4rem)] leading-tight font-extrabold text-balance">{view.prompt}</h2>
      <div className="relative mx-auto min-h-0 w-full max-w-5xl flex-1">
        {TEAM_IDS.map((id) => {
          const has = id === (lost ?? team);
          return (
            <div key={id} className={`absolute top-1/2 flex w-[30%] -translate-y-1/2 flex-col items-center transition-opacity ${id === "A" ? "left-0" : "right-0"} ${hold && !has ? "opacity-60" : ""}`}>
              <Mascot team={id} teams={teams} className={`h-[min(11rem,26vh)] w-auto ${hold && has ? "anim-bob" : view.result?.winner === id ? "bd-cheer" : ""}`} />
              <span className="mt-1 max-w-full truncate text-2xl font-extrabold"><TeamName team={id} teams={teams} /></span>
            </div>
          );
        })}
        {/* It lies on the side of whoever has it. The throw starts from the other one. */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div style={{ transform: `translateX(${side * 7}rem)` }}>
            <div key={turn} className={turn > 1 && hold ? "bd-throw" : ""} style={{ "--from": `${-side * 14}rem` } as React.CSSProperties}>
              <div className={hold ? "bd-shake" : ""} style={SHAKE[heat] as React.CSSProperties}>
                <svg viewBox="-60 -66 120 112" className={`bd-potato h-[min(12rem,28vh)] w-auto ${stage === "reveal" && lost ? "anim-slam" : ""}`} aria-hidden>
                  {lost ? <BurntPotato /> : <Potato heat={heat} />}
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="shrink-0 truncate text-center text-xl font-bold text-muted">
        {used.length > 0 ? <>Said: <bdi className="text-cream">{used.slice(-6).reverse().join(", ")}</bdi></> : "Nothing said yet"}
      </p>
      {hold && (
        <div className="shrink-0">
          <AnswerField
            resetKey={`${turn}`}
            team={team}
            placeholder={`${teams[team].name}, quick!`}
            rejected={rejected?.count ?? 0}
            button="Pass it"
            onSubmit={(text) => act({ kind: "say", text })}
          />
          <p className="mt-1.5 min-h-[1.5em] text-center text-lg font-extrabold text-rug" role="status">
            {rejected && <><bdi>{rejected.text}</bdi> {rejected.reason === "used" ? "was already said!" : "is not on our list!"}</>}
          </p>
        </div>
      )}
      {stage === "reveal" && lost && <Splash key="boom" text="BOOM!" sub={`${teams[lost].name} was holding it`} tone={LOOK[lost].tone} clear />}
      {view.result && <Verdict result={view.result} teams={teams} act={act} delay={500} />}
    </>
  );
}
