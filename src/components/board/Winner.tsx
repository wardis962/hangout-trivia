"use client";

import { useEffect } from "react";
import type { BoardView } from "@/shared/board";
import { TEAM_IDS, otherTeam, type TeamId } from "@/shared/teamMatch";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import Confetti from "@/components/ui/Confetti";
import { LOOK, Mascot, TeamName, type Act } from "./shared";

function Crown() {
  return (
    <svg viewBox="0 0 48 30" className="anim-slam absolute -top-[16%] left-1/2 z-10 w-[46%] -translate-x-1/2" style={{ animationDelay: "900ms" }} aria-hidden>
      <path d="M5 27 2 7l11 8L24 2l11 13 11-8-3 20Z" fill="#ffc62e" stroke="#1a1216" strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={24} cy={20} r={3} fill="#e2475a" />
    </svg>
  );
}

/** The end of the evening, or at least of this board. */
export default function Winner({ view, act, onNewTeams, onHome }: { view: BoardView; act: Act; onNewTeams: () => void; onHome: () => void }) {
  const t = useT();
  const { teams, scores, winner, tiles } = view;
  useEffect(() => {
    play("fanfare");
  }, []);
  const won = winner === "A" || winner === "B" ? winner : null;
  const tilesOf = (team: TeamId): number => tiles.filter((tile) => tile.result?.winner === team).length;
  // The winner stands in the middle, unless there are two.
  const order: readonly TeamId[] = won ? [won, otherTeam(won)] : TEAM_IDS;
  return (
    <section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-4 text-center" aria-live="polite">
      <Confetti pieces={120} />
      <h2 className="title-pop anim-slam text-[clamp(2.6rem,11vh,7rem)] leading-none text-ember rtl:leading-tight">
        {won ? t.rich("{team} wins!", { team: <TeamName team={won} teams={teams} /> }) : t("It's a tie!")}
      </h2>
      <div className="flex items-end justify-center gap-10">
        {order.map((team) => {
          const big = !won || team === won;
          return (
            <div key={team} className="anim-rise flex flex-col items-center" style={{ animationDelay: big ? "200ms" : "500ms" }}>
              <div className={`relative ${big ? "anim-bob" : "rotate-[-8deg] opacity-70 grayscale-[0.5]"}`}>
                {big && <Crown />}
                <Mascot team={team} teams={teams} className={big ? "h-[min(17rem,34vh)] w-auto" : "h-[min(9rem,18vh)] w-auto"} />
              </div>
              <div className={`mt-1 flex min-w-60 flex-col rounded-t-3xl px-6 pt-3 text-night ${LOOK[team].bg} ${big ? "pb-8" : "pb-3"}`}>
                <strong className="text-2xl leading-tight font-extrabold rtl:leading-normal"><bdi>{teams[team].name}</bdi></strong>
                <span className="text-5xl leading-none font-extrabold tabular-nums" dir="ltr">{scores[team]}</span>
                <span className="font-bold">{tilesOf(team) === 1 ? t("{n} tile won", { n: 1 }) : t("{n} tiles won", { n: tilesOf(team) })}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="z-50 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn btn-lg" autoFocus onClick={() => { play("ready"); act({ kind: "rematch" }); }}>{t("Rematch")}</button>
        <button type="button" className="btn btn-ghost" onClick={onNewTeams}>{t("New teams")}</button>
        <button type="button" className="btn btn-ghost" onClick={onHome}>{t("Home")}</button>
        {view.canUndo && <button type="button" className="btn btn-ghost" onClick={() => act({ kind: "undo" })}>{t("Take back the last tile")}</button>}
      </div>
    </section>
  );
}
