"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { RoofRoundView } from "@/shared/board";
import { DEFAULT_EQUIPPED } from "@/shared/cosmetics";
import { TEAM_IDS, otherTeam } from "@/shared/teamMatch";
import { TIERS, flightOf } from "@/shared/throughTheRoof";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import type { Jumper } from "@/components/modes/roof/LaunchScene";
import { AnswerField, LOOK, TeamName, Verdict, type RoundProps } from "./shared";

// Only runs in a browser.
const LaunchScene = dynamic(() => import("@/components/modes/roof/LaunchScene"), { ssr: false });

/** The closest colors in the wardrobe to the ones of the teams. */
const PAINT = { A: "blue", B: "pink" } as const;

export default function RoofRound({ view, teams, act }: RoundProps<RoofRoundView>) {
  const { stage, team, said, maybe, rejected, tiers } = view;
  const t = useT();
  const [sent, setSent] = useState("");
  const jumpers: Jumper[] = TEAM_IDS.map((id) => {
    const tier = tiers?.[id] ?? null;
    return {
      id,
      name: teams[id].name,
      equipped: { ...DEFAULT_EQUIPPED, character: teams[id].character, color: PAINT[id] },
      answer: said[id] ?? "",
      tier,
      points: tier ? TIERS[tier].points : 0,
    };
  });
  const other = said[otherTeam(team)];
  return (
    <>
      <h2 className="anim-pop shrink-0 px-2 text-center text-[clamp(1.5rem,5.4vh,3.6rem)] leading-tight font-extrabold text-balance rtl:leading-snug">{view.prompt}</h2>
      <div className="relative mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-hidden rounded-3xl border-[3px] border-cream/30">
        <LaunchScene jumpers={jumpers} launch={stage === "reveal"} doneIds={TEAM_IDS.filter((id) => said[id] !== null)} />
      </div>
      {stage === "answer" && (
        <div className="shrink-0">
          <p className="mb-1.5 text-center text-xl font-extrabold" aria-live="polite">
            {maybe.length > 0 ? (
              <span className="flex flex-wrap items-center justify-center gap-2">
                {t.rich("Did you mean {options}?", {
                  options: maybe.map((name, i) => (
                    <button key={name} type="button" className={`btn !py-2 ${i === 0 ? LOOK[team].button : "btn-ghost"}`} onClick={() => { play("tap"); act({ kind: "mean", option: i }); }}>
                      <bdi>{name}</bdi>
                    </button>
                  )),
                })}
              </span>
            ) : rejected ? (
              <span key={rejected.count} className="text-rug">
                {rejected.reason === "taken"
                  ? t.rich("{answer} is taken. Say something else!", { answer: <bdi>{rejected.text}</bdi> })
                  : t.rich("{answer} is not on our list. Try another one!", { answer: <bdi>{rejected.text}</bdi> })}
              </span>
            ) : (
              <>
                {t.rich("{team}, the rarer the better.", { team: <TeamName team={team} teams={teams} /> })}
                {other && <span className="text-muted"> {t.rich("They said {answer}.", { answer: <bdi className="text-cream">{other}</bdi> })}</span>}
              </>
            )}
          </p>
          <AnswerField
            key={team}
            resetKey={team}
            team={team}
            placeholder={t("One answer")}
            rejected={rejected?.count ?? 0}
            msLeft={view.msLeft}
            button={t("Say it")}
            onSubmit={(text, late) => {
              // Enter again means yes to the first name. When the time runs out, the server decides.
              if (!late && maybe.length > 0 && text === sent) return act({ kind: "mean", option: 0 });
              setSent(text);
              act({ kind: "say", text });
            }}
          />
        </div>
      )}
      {view.result && (
        <Verdict result={view.result} teams={teams} act={act} delay={flightOf(jumpers.map((j) => j.tier)).endAt * 1000}>
          {view.goldenFact && <p className="text-lg font-bold text-muted">{view.goldenFact}</p>}
        </Verdict>
      )}
    </>
  );
}
