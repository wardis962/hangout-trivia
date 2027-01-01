"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { BoardTeam, ByTeam } from "@/shared/board";
import { getProfileSnapshot, getServerProfileSnapshot, subscribeProfile } from "@/lib/profile";
import { msg, useT } from "@/lib/i18n";
import { armSound, play } from "@/lib/sound";
import SoundToggle from "@/components/ui/SoundToggle";
import { LeaveIcon } from "@/components/ui/icons";
import BoardGrid from "@/components/board/BoardGrid";
import RoundScreen from "@/components/board/RoundScreen";
import ScoreBar from "@/components/board/ScoreBar";
import Setup from "@/components/board/Setup";
import Winner from "@/components/board/Winner";
import { BOARD_CSS } from "@/components/board/motion";
import { useBoard } from "@/components/board/useBoard";

/** Team Match: everybody around one screen. */
export default function TeamsPage() {
  const t = useT();
  const router = useRouter();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const { view, loading, offline, start, act, leave } = useBoard();
  const [error, setError] = useState<string | null>(null);
  const [before, setBefore] = useState<ByTeam<BoardTeam> | null>(null);
  useEffect(armSound, []);

  const round = view?.round ?? null;
  const paused = view?.paused ?? false;
  useEffect(() => {
    if (!round) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat) return;
      if (e.key === "Escape") return act({ kind: "pause", on: !paused });
      if (e.key !== "Enter" && e.key !== " ") return;
      // Buttons and fields do their own thing with these keys.
      if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement || e.target instanceof HTMLAnchorElement) return;
      if (paused) act({ kind: "pause", on: false });
      else if (round.stage === "ready" || round.stage === "handover" || round.stage === "reveal") act({ kind: "next" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [round, paused, act]);

  function quit(to: "setup" | "home"): void {
    if (view && view.stage !== "over" && !window.confirm(t("End this game? The points are gone."))) return;
    if (view) {
      setBefore(view.teams);
      leave();
    }
    if (to === "home") router.push("/");
  }

  return (
    <main className="relative flex h-dvh w-full flex-col overflow-x-hidden overflow-y-auto">
      <style>{BOARD_CSS}</style>
      {offline && <p className="anim-pop absolute inset-x-0 top-24 z-50 mx-auto w-fit rounded-full bg-night-2 px-5 py-2 text-lg font-bold text-ember shadow-lg" role="status">{view ? t("Reconnecting...") : t("Can't reach the game server...")}</p>}
      <p className="hidden bg-ember py-1 text-center font-extrabold text-night portrait:block">{t("Turn your screen sideways for more room")}</p>

      {!profile || loading ? (
        <p className="title-pop m-auto text-3xl text-ember">{t("Setting up the board...")}</p>
      ) : !view ? (
        <Setup
          playerId={profile.playerId}
          owned={profile.unlockedCosmetics}
          before={before}
          error={error && t(error)}
          onHome={() => router.push("/")}
          onStart={(setup) => {
            setError(null);
            start(setup, () => {
              play("reject");
              setError(msg("That didn't work. Try again in a moment."));
            });
          }}
        />
      ) : (
        <>
          <ScoreBar view={view}>
            <SoundToggle />
            {round && (
              <button type="button" className="btn btn-ghost h-11 w-11 !p-0" aria-label={t("Pause")} title={t("Pause (Esc)")} onClick={() => act({ kind: "pause", on: true })}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden><rect x={5} y={4} width={5} height={16} rx={1.5} /><rect x={14} y={4} width={5} height={16} rx={1.5} /></svg>
              </button>
            )}
            <button type="button" className="btn btn-ghost h-11 w-11 !p-0" aria-label={t("End the game")} onClick={() => quit("setup")}>
              <LeaveIcon />
            </button>
          </ScoreBar>
          {view.stage === "over" ? (
            <Winner view={view} act={act} onNewTeams={() => quit("setup")} onHome={() => quit("home")} />
          ) : paused ? (
            // The question is not shown: a break is no extra time to think.
            <section className="m-auto flex flex-col items-center gap-4 text-center">
              <h2 className="title-pop text-6xl text-ember rtl:leading-normal">{t("Paused")}</h2>
              <p className="text-xl font-bold text-cream/85">{t("The clock waits for you.")}</p>
              <button type="button" className="btn btn-lg" autoFocus onClick={() => act({ kind: "pause", on: false })}>{t("Keep playing")}</button>
              <button type="button" className="btn btn-ghost text-sm" onClick={() => act({ kind: "skip" })}>{t("Skip this tile")}</button>
            </section>
          ) : round ? (
            <RoundScreen key={view.tile} view={view} round={round} act={act} />
          ) : (
            <BoardGrid key={view.tiles.filter((tile) => tile.result).length} view={view} act={act} />
          )}
        </>
      )}
    </main>
  );
}
