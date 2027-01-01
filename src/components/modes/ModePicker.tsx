"use client";

import { RUN_FOR_IT } from "@/shared/arena";
import { THROUGH_THE_ROOF } from "@/shared/throughTheRoof";
import type { GameModeInfo } from "@/shared/types";
import { WHERE_IN_JORDAN } from "@/shared/whereInJordan";
import { msg, useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { TeamMatchArt } from "@/components/match/matchArt";
import { ModeIcon, ModePoster } from "./ModeArt";

/** What people ask before they say yes to a game, and the color it goes by. */
const DETAILS: Record<string, { facts: string[]; button: string; ring: string }> = {
  "no-duplicates": { facts: [msg("Free for all"), msg("8 rounds"), msg("Typing")], button: "btn-team-b", ring: "border-team-b" },
  "hot-potato": { facts: [msg("Free for all"), msg("6 rounds"), msg("Typing fast")], button: "btn-team-a", ring: "border-team-a" },
  [RUN_FOR_IT]: { facts: [msg("Free for all"), msg("3 lives"), msg("Running")], button: "btn-leaf", ring: "border-leaf" },
  [WHERE_IN_JORDAN]: { facts: [msg("Free for all"), msg("8 photos"), msg("Map")], button: "btn-rug", ring: "border-rug" },
  bluff: { facts: [msg("Free for all"), msg("6 rounds"), msg("Lying")], button: "btn-lilac", ring: "border-lilac" },
  "how-much": { facts: [msg("Free for all"), msg("8 rounds"), msg("Numbers")], button: "", ring: "border-ember" },
  [THROUGH_THE_ROOF]: { facts: [msg("Free for all"), msg("7 rounds"), msg("Rare answers")], button: "btn-lilac", ring: "border-lilac" },
};

export default function ModePicker({
  modes,
  selectedId,
  leaderName,
  isLeader,
  onSelect,
  onStart,
  onTeamMatch,
}: {
  modes: GameModeInfo[];
  selectedId: string | null;
  leaderName: string;
  isLeader: boolean;
  /** Shows a game to everyone in the room. */
  onSelect: (modeId: string) => void;
  onStart: (modeId: string) => void;
  /** Two teams around one screen. It has its own page. */
  onTeamMatch: () => void;
}) {
  const t = useT();
  const mode = modes.find((m) => m.id === selectedId) ?? modes[0];
  if (!mode) return null;
  const look = DETAILS[mode.id] ?? { facts: [], button: "", ring: "border-ember" };

  return (
    <section className="anim-rise z-20 mx-auto grid min-h-0 w-full max-w-xl grid-cols-1 grid-rows-[auto_auto_minmax(0,auto)_auto_auto] gap-3 px-3 pb-2 sm:max-w-3xl [@media(max-height:700px)]:grid-rows-[auto_minmax(0,auto)_auto_auto] [@media(max-height:700px)]:gap-2 [@media(max-height:480px)]:grid-cols-2 [@media(max-height:480px)]:grid-rows-[minmax(0,auto)_auto_auto]" aria-label={t("Pick a game")}>
      <h2 className="title-pop text-center text-3xl wrap-anywhere text-ember [@media(max-height:700px)]:sr-only">{isLeader ? t("Pick a game") : t.rich("{name} is picking", { name: <bdi>{leaderName}</bdi> })}</h2>

      {/* On a phone held sideways it sits next to Play, where it takes no height. */}
      <button
        type="button"
        disabled={!isLeader}
        onClick={() => {
          play("ready");
          onTeamMatch();
        }}
        className={`group relative h-20 overflow-hidden rounded-2xl border-[3px] border-cream bg-team-a text-start text-night outline-none focus-visible:ring-4 focus-visible:ring-cream/60 [@media(max-height:700px)]:h-14 [@media(max-height:480px)]:order-1 [@media(max-height:480px)]:mb-1.5 [@media(max-height:480px)]:h-auto ${
          isLeader ? "shadow-[0_5px_0_rgb(0_0_0/0.55)] transition-transform active:translate-y-1 active:shadow-none" : ""
        }`}
      >
        {/* The drawing leaves room for the words on the side where they start. */}
        <span className="absolute inset-0 rtl:-scale-x-100">
          <TeamMatchArt className="absolute inset-0 h-full w-full transition-transform duration-200 group-enabled:group-hover:scale-105" />
        </span>
        <span className="relative flex h-full w-[60%] flex-col justify-center ps-3">
          <strong className="text-2xl leading-none font-extrabold [@media(max-height:700px)]:text-xl [@media(max-height:700px)]:leading-none">{t("Team Match")}</strong>
          <span className="mt-1 text-xs leading-tight font-bold sm:text-sm [@media(max-height:700px)]:mt-0.5 [@media(max-height:700px)]:text-[0.7rem] [@media(max-height:700px)]:leading-tight">{t("One screen, two teams, pick a tile")}</span>
        </span>
      </button>

      <div className="min-h-0 overflow-y-auto [@media(max-height:480px)]:col-span-2">
        {/* Keyed, so a newly picked game pops in for everyone. */}
        <article key={mode.id} className={`card anim-swap overflow-hidden sm:flex !border-[3px] ${look.ring}`} aria-live="polite">
          <div className="relative h-[clamp(5rem,calc(40dvh-10.5rem),12rem)] shrink-0 [@media(max-height:700px)_and_(max-width:639px)]:h-20 sm:h-auto sm:w-1/2">
            <ModePoster modeId={mode.id} className="absolute inset-0 h-full w-full" />
          </div>
          <div className="flex flex-col gap-1.5 px-4 pt-3 pb-4 sm:min-h-44 sm:justify-center [@media(max-height:480px)]:min-h-32 [@media(max-height:480px)]:py-2">
            <h3 className="text-2xl leading-tight font-extrabold rtl:leading-normal">{t(mode.name)}</h3>
            <p className="min-h-[2.75em] leading-snug font-semibold text-cream/85">{t(mode.description)}</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {look.facts.map((fact) => (
                <li key={fact} className="rounded-lg bg-black/30 px-2.5 py-1 text-sm font-bold text-cream">
                  {t(fact)}
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>

      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7 sm:gap-2 [@media(max-height:480px)]:col-span-2">
        {modes.map((m) => {
          const on = m.id === mode.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={!isLeader}
              aria-pressed={on}
              onClick={() => {
                if (on) return;
                play("tap");
                onSelect(m.id);
              }}
              className={`flex flex-col items-center justify-start gap-1 rounded-2xl border-[3px] px-1 pt-2 pb-1.5 text-center text-xs leading-tight font-extrabold sm:text-sm transition-[opacity,background-color] outline-none focus-visible:ring-4 focus-visible:ring-cream/60 ${
                on ? `${DETAILS[m.id]?.ring ?? "border-ember"} bg-plum` : "border-transparent bg-night-2/90 text-muted enabled:hover:bg-plum"
              }`}
            >
              <ModeIcon modeId={m.id} className={`h-11 w-11 [@media(max-height:700px)]:h-8 [@media(max-height:700px)]:w-8 ${on ? "" : "opacity-75"}`} />
              {t(m.name)}
            </button>
          );
        })}
      </div>

      {isLeader ? (
        <button type="button" className={`btn btn-lg mb-1.5 w-full !whitespace-normal [@media(max-height:480px)]:order-2 ${look.button}`} onClick={() => onStart(mode.id)}>
          {t("Play {game}", { game: t(mode.name) })}
        </button>
      ) : (
        <p className="text-center text-sm font-bold text-muted [@media(max-height:480px)]:order-2 [@media(max-height:480px)]:self-center">{t.rich("The game starts when {name} presses Play.", { name: <bdi>{leaderName}</bdi> })}</p>
      )}
    </section>
  );
}
