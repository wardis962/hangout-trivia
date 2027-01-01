"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { MapRoundView } from "@/shared/board";
import { otherTeam, type TeamId } from "@/shared/teamMatch";
import type { Pin } from "@/shared/whereInJordan";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { howFar } from "@/components/modes/howFar";
import { Handover, LOOK, Mascot, Verdict, type RoundProps } from "./shared";

// The map needs the browser, and nobody else should have to download it.
const StreetMap = dynamic(() => import("@/components/modes/StreetMap"), { ssr: false });


/** Photo on one side, map on the other: on a big screen there is room for both. */
export default function MapRound({ view, teams, act }: RoundProps<MapRoundView>) {
  const t = useT();
  const { stage, team, answer } = view;
  // Shown at once, without waiting for the server. Never carries over to the other team.
  const [dropped, setDropped] = useState<{ team: TeamId; pin: Pin } | null>(null);
  const pin = dropped?.team === team ? dropped.pin : view.pin;
  const open = stage === "guess";

  const lock = (): void => {
    if (!open || !pin) return;
    play("ready");
    act({ kind: "pin", ...pin, lock: true });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Enter" && !e.repeat && !(e.target instanceof HTMLButtonElement)) lock();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const marker = (who: TeamId, km: number | null): React.ReactNode => (
    <div className="flex flex-col items-center drop-shadow-[0_3px_3px_rgb(0_0_0/0.4)]">
      {km !== null && (
        // The map around it always goes from left to right.
        <span dir={t.lang === "ar" ? "rtl" : "ltr"} className={`mb-0.5 max-w-60 truncate rounded-full px-3 text-base font-extrabold text-night ${LOOK[who].bg}`}>
          <bdi>{teams[who].name}</bdi> <bdi>{howFar(t, km)}</bdi>
        </span>
      )}
      <span className={`relative z-10 grid h-16 w-16 place-items-center rounded-full border-4 bg-night-2 ${LOOK[who].border}`}>
        <Mascot team={who} teams={teams} className="h-12 w-12" />
      </span>
      <span className="-mt-1 h-0 w-0 border-x-[0.6rem] border-t-[0.9rem] border-x-transparent" style={{ borderTopColor: LOOK[who].hex }} />
    </div>
  );
  const pins = answer
    ? view.guesses.map((g) => ({ id: g.team, pin: g.pin, mine: g.team === view.picker, look: marker(g.team, g.km) }))
    : open && pin
      ? [{ id: `${team}-now`, pin, mine: true, look: marker(team, null) }]
      : [];

  return (
    <>
      <div className="relative grid min-h-0 flex-1 gap-3 landscape:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] portrait:grid-rows-2">
        <figure className="relative min-h-0 overflow-hidden rounded-3xl border-[3px] border-cream/80 bg-night-2">
          {/* A plain img: the file is already sized for this, and a missing one must not break the round. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view.photo} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-xl" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view.photo} alt={t("Where is this?")} draggable={false} className="anim-pop relative h-full w-full object-contain" />
          {answer && (
            <figcaption className="anim-rise absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-4 pt-12">
              <strong className="title-pop block text-3xl leading-tight text-ember rtl:leading-normal">{answer.name}</strong>
              <span className="block text-lg leading-snug font-semibold">{answer.fact}</span>
              <a href={answer.source} target="_blank" rel="noreferrer" dir="ltr" className="text-xs text-muted underline">{answer.credit}</a>
            </figcaption>
          )}
        </figure>
        <div className={`relative min-h-0 overflow-hidden rounded-3xl border-[3px] ${open ? LOOK[team].border : "border-cream/80"}`}>
          <StreetMap
            mapId={view.map}
            // The second team starts from the whole map, not from where the first one was looking.
            round={view.done.length === 0 ? 1 : 2}
            pins={pins}
            onPick={open ? (spot) => {
              play("tap");
              setDropped({ team, pin: spot });
              act({ kind: "pin", ...spot, lock: false });
            } : undefined}
            answer={answer && {
              pin: answer,
              look: (
                <svg viewBox="0 0 24 30" className="anim-slam h-20 w-16 drop-shadow-[0_3px_3px_rgb(0_0_0/0.45)]" aria-hidden>
                  <path d="M12 29.500C5 20 1.5 16.5 1.5 11.500a10.5 10.5 0 0 1 21 0c0 5-3.5 8.5-10.5 18Z" fill="#1fa463" stroke="#fff" strokeWidth={1.8} />
                  <path d="m12 5.5 1.8 3.7 4.1.6-3 2.9.7 4-3.6-1.9-3.6 1.9.7-4-3-2.9 4.1-.6Z" fill="#fff" />
                </svg>
              ),
            }}
          />
          {stage === "handover" && <Handover team={team} teams={teams} act={act} hidden={t("{team} locked in. Their pin is hidden.", { team: teams[otherTeam(team)].name })} />}
        </div>
      </div>
      {open && (
        <button type="button" className={`btn btn-lg mx-auto w-full max-w-3xl shrink-0 ${LOOK[team].button}`} disabled={!pin} onClick={lock}>
          {pin ? t("Lock it in") : view.map === "jordan" ? t("Somewhere in Jordan. Click the map") : t("Somewhere in Amman. Click the map")}
        </button>
      )}
      {view.result && <Verdict result={view.result} teams={teams} act={act} delay={600} />}
    </>
  );
}
