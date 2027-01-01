"use client";

import { useEffect } from "react";
import { GAME_NAMES, type BoardTeam, type BoardView, type ByTeam, type RoundView } from "@/shared/board";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { useCountdownTicks } from "@/lib/useCountdownTicks";
import { ModeIcon, ModePoster } from "@/components/modes/ModeArt";
import TimerBar from "@/components/modes/TimerBar";
import MapRound from "./MapRound";
import NumberRound from "./NumberRound";
import PotatoRound from "./PotatoRound";
import RoofRound from "./RoofRound";
import RunRound from "./RunRound";
import { GAME_LOOK, HELPER_LOOK, LOOK, TeamName, type Act } from "./shared";

/** Somebody is answering against the clock. The potato is not here: nobody may know how long that takes. */
const isTimed = (round: RoundView): boolean => round.stage === "answer" || round.stage === "steal" || round.stage === "guess";

function useRoundSounds(round: RoundView, paused: boolean): void {
  const { stage, game, team } = round;
  const turn = round.game === "hot-potato" ? round.turn : 0;
  const tries = round.game === "hot-potato" || round.game === "through-the-roof" ? (round.rejected?.count ?? 0) : 0;
  const winner = round.result?.winner;
  useCountdownTicks(`${stage}-${team}-${paused}`, round.msLeft, isTimed(round) && !paused);
  useEffect(() => {
    if (stage === "ready") play("whoosh");
    else if (stage === "lock") play("drumroll");
    else if (stage === "drop") {
      play("crack");
      const timer = setTimeout(() => play("fall"), 450);
      return () => clearTimeout(timer);
    } else if (stage === "reveal") {
      if (game === "how-much") {
        play("drumroll");
        const timer = setTimeout(() => play(winner ? "win" : "lose"), 1_300);
        return () => clearTimeout(timer);
      }
      if (game === "hot-potato") play(winner === "tie" ? "win" : "explode");
      // The launch makes its own noise.
      else if (game !== "through-the-roof") play(winner ? "win" : "lose");
    } else play("turn");
  }, [stage, game, team, turn, winner]);
  useEffect(() => {
    if (tries > 0) play("reject");
  }, [tries]);
}

/** The title card: which game, for how much, and who starts. */
function Intro({ round, teams, act }: { round: RoundView; teams: ByTeam<BoardTeam>; act: Act }) {
  const t = useT();
  return (
    <button type="button" className={`card anim-pop m-auto flex w-full max-w-3xl flex-col overflow-hidden !border-4 text-center outline-none landscape:max-h-full ${GAME_LOOK[round.game].border}`} onClick={() => act({ kind: "next" })}>
      <ModePoster modeId={round.game} className="h-[min(20rem,36vh)] w-full" />
      <span className="flex flex-col items-center gap-1 p-5">
        <strong className="title-pop text-5xl leading-tight text-ember rtl:leading-normal">{t("{game} for {n}", { game: t(GAME_NAMES[round.game]), n: round.value })}</strong>
        <span className="text-xl font-bold text-cream/90">{t(GAME_LOOK[round.game].how)}</span>
        <span className="mt-2 text-3xl font-extrabold">{round.game === "hot-potato"
          ? t.rich("{team} holds it first", { team: <TeamName team={round.picker} teams={teams} /> })
          : t.rich("{team} goes first", { team: <TeamName team={round.picker} teams={teams} /> })}</span>
        {round.helper && <span className={`anim-slam mt-2 rounded-xl px-4 py-1 text-2xl font-extrabold text-night ${LOOK[round.picker].bg}`}>{t(HELPER_LOOK[round.helper].name)}!</span>}
      </span>
    </button>
  );
}

function Game({ round, teams, act }: { round: RoundView; teams: ByTeam<BoardTeam>; act: Act }) {
  switch (round.game) {
    case "run-for-it":
      return <RunRound view={round} teams={teams} act={act} />;
    case "where-in-jordan":
      return <MapRound view={round} teams={teams} act={act} />;
    case "how-much":
      return <NumberRound view={round} teams={teams} act={act} />;
    case "through-the-roof":
      return <RoofRound view={round} teams={teams} act={act} />;
    case "hot-potato":
      return <PotatoRound view={round} teams={teams} act={act} />;
  }
}

export default function RoundScreen({ view, round, act }: { view: BoardView; round: RoundView; act: Act }) {
  const t = useT();
  const { teams } = view;
  useRoundSounds(round, view.paused);
  if (round.stage === "ready") {
    return (
      <section className="flex min-h-0 flex-1 p-4">
        <Intro round={round} teams={teams} act={act} />
      </section>
    );
  }
  return (
    // A falling floor would make the page longer than the screen.
    <section className={`mx-auto flex min-h-0 w-full max-w-[100rem] flex-1 flex-col gap-3 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${round.game === "run-for-it" ? "overflow-clip" : ""}`} aria-label={t(GAME_NAMES[round.game])}>
      <div className="flex shrink-0 items-center gap-3">
        <span className="chip text-lg"><ModeIcon modeId={round.game} className="h-7 w-7" />{t(GAME_NAMES[round.game])}</span>
        <span className="chip text-lg text-ember">{round.value}</span>
        {round.helper && <span className={`chip border-transparent text-lg text-night ${LOOK[round.picker].bg}`}>{t(HELPER_LOOK[round.helper].name)}</span>}
        <div className="flex-1">{isTimed(round) && <TimerBar key={`${round.stage}-${round.team}`} msLeft={round.msLeft} />}</div>
        {round.stage !== "reveal" && (
          <button type="button" className="btn btn-ghost !py-2 text-sm" onClick={() => { play("whoosh"); act({ kind: "skip" }); }}>
            {t("Skip this tile")}
          </button>
        )}
      </div>
      <Game round={round} teams={teams} act={act} />
    </section>
  );
}
