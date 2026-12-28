"use client";

import { RUN_FOR_IT } from "@/shared/arena";
import type { GameModeInfo } from "@/shared/types";
import { WHERE_IN_JORDAN } from "@/shared/whereInJordan";
import { play } from "@/lib/sound";
import { ModeIcon, ModePoster } from "./ModeArt";

/** What people ask before they say yes to a game, and the color it goes by. */
const DETAILS: Record<string, { facts: string[]; button: string; ring: string }> = {
  "no-duplicates": { facts: ["Free for all", "8 rounds", "Typing"], button: "btn-team-b", ring: "border-team-b" },
  "thirty-seconds": { facts: ["2 teams", "First to win 3 rounds", "Typing"], button: "btn-team-a", ring: "border-team-a" },
  [RUN_FOR_IT]: { facts: ["Free for all", "3 lives", "Running"], button: "btn-leaf", ring: "border-leaf" },
  [WHERE_IN_JORDAN]: { facts: ["Free for all", "8 photos", "Map"], button: "btn-rug", ring: "border-rug" },
  bluff: { facts: ["Free for all", "6 rounds", "Lying"], button: "btn-lilac", ring: "border-lilac" },
  "how-much": { facts: ["Free for all", "8 rounds", "Numbers"], button: "", ring: "border-ember" },
};

export default function ModePicker({
  modes,
  selectedId,
  leaderName,
  isLeader,
  onSelect,
  onStart,
}: {
  modes: GameModeInfo[];
  selectedId: string | null;
  leaderName: string;
  isLeader: boolean;
  /** Shows a game to everyone in the room. */
  onSelect: (modeId: string) => void;
  onStart: (modeId: string) => void;
}) {
  const mode = modes.find((m) => m.id === selectedId) ?? modes[0];
  if (!mode) return null;
  const look = DETAILS[mode.id] ?? { facts: [], button: "", ring: "border-ember" };

  return (
    <section className="anim-rise z-20 mx-auto flex min-h-0 w-full max-w-xl flex-col gap-3 px-3 pb-2 sm:max-w-3xl" aria-label="Pick a game">
      <h2 className="title-pop shrink-0 text-center text-3xl text-ember [@media(max-height:480px)]:sr-only">{isLeader ? "Pick a game" : <><bdi>{leaderName}</bdi> is picking</>}</h2>

      <div className="min-h-0 overflow-y-auto">
        {/* Keyed, so a newly picked game pops in for everyone. */}
        <article key={mode.id} className={`card anim-swap overflow-hidden sm:flex !border-[3px] ${look.ring}`} aria-live="polite">
          <div className="relative h-[clamp(5rem,calc(40dvh-10.5rem),12rem)] shrink-0 sm:h-auto sm:w-1/2">
            <ModePoster modeId={mode.id} className="absolute inset-0 h-full w-full" />
          </div>
          <div className="flex flex-col gap-1.5 px-4 pt-3 pb-4 sm:min-h-44 sm:justify-center [@media(max-height:480px)]:min-h-32 [@media(max-height:480px)]:py-2">
            <h3 className="text-2xl leading-tight font-extrabold">{mode.name}</h3>
            <p className="min-h-[2.75em] leading-snug font-semibold text-cream/85">{mode.description}</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {look.facts.map((fact) => (
                <li key={fact} className="rounded-lg bg-black/30 px-2.5 py-1 text-sm font-bold text-cream">
                  {fact}
                </li>
              ))}
            </ul>
          </div>
        </article>
      </div>

      <div className="grid shrink-0 grid-cols-3 gap-2 sm:grid-cols-6">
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
              className={`flex flex-col items-center justify-start gap-1 rounded-2xl border-[3px] px-1 pt-2 pb-1.5 text-center text-sm leading-tight font-extrabold transition-[opacity,background-color] outline-none focus-visible:ring-4 focus-visible:ring-cream/60 ${
                on ? `${DETAILS[m.id]?.ring ?? "border-ember"} bg-plum` : "border-transparent bg-night-2/90 text-muted enabled:hover:bg-plum"
              }`}
            >
              <ModeIcon modeId={m.id} className={`h-11 w-11 [@media(max-height:700px)]:h-8 [@media(max-height:700px)]:w-8 ${on ? "" : "opacity-75"}`} />
              {m.name}
            </button>
          );
        })}
      </div>

      {isLeader ? (
        <button type="button" className={`btn btn-lg mb-1.5 w-full shrink-0 !whitespace-normal ${look.button}`} onClick={() => onStart(mode.id)}>
          Play {mode.name}
        </button>
      ) : (
        <p className="shrink-0 text-center text-sm font-bold text-muted">The game starts when <bdi>{leaderName}</bdi> presses Play.</p>
      )}
    </section>
  );
}
