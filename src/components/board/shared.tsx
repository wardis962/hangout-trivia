"use client";

// What all screens of the team board share: team looks, mascots, the answer field and the verdict.
import { useEffect, useRef, useState } from "react";
import type { BoardAction, BoardGameId, BoardTeam, ByTeam, Helper, RoundView, TileResult } from "@/shared/board";
import { ANSWER_MAX_LENGTH } from "@/shared/types";
import { TEAM_IDS, type TeamId } from "@/shared/teamMatch";
import { msg, useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { ItemIcon } from "@/components/lobby/WardrobeArt";
import { TEAM_A, TEAM_B } from "@/components/modes/artKit";

/** Whole class names, so Tailwind can find them. */
export const LOOK: ByTeam<{ hex: string; text: string; bg: string; border: string; soft: string; button: string; tone: "teamA" | "teamB" }> = {
  A: { hex: TEAM_A, text: "text-team-a", bg: "bg-team-a", border: "border-team-a", soft: "bg-team-a/15", button: "btn-team-a", tone: "teamA" },
  B: { hex: TEAM_B, text: "text-team-b", bg: "bg-team-b", border: "border-team-b", soft: "bg-team-b/15", button: "btn-team-b", tone: "teamB" },
};

/** Column colors, the same ones the games have in the picker. */
export const GAME_LOOK: Record<BoardGameId, { border: string; how: string }> = {
  "run-for-it": { border: "border-leaf", how: msg("Pick the right floor. Wrong? It drops, and the others can steal.") },
  "where-in-jordan": { border: "border-rug", how: msg("Drop your pin where the photo was taken. Closest team wins.") },
  "how-much": { border: "border-ember", how: msg("One number per team. Closest team wins.") },
  "through-the-roof": { border: "border-lilac", how: msg("One answer per team. The rarer answer flies higher and wins.") },
  "hot-potato": { border: "border-team-a", how: msg("Take turns naming things. Don't be holding it when it goes boom!") },
};

export const HELPER_LOOK: Record<Helper, { name: string; short: string; how: string }> = {
  double: { name: msg("Double"), short: msg("x2"), how: msg("This tile counts twice for you") },
  pit: { name: msg("The Pit الحفرة"), short: msg("Pit"), how: msg("Win it and they lose the points") },
};

export type Act = (action: BoardAction) => void;

/** The letter on the key, also while the keyboard is set to Arabic. */
export const keyOf = (e: KeyboardEvent): string => (/[\u0621-\u064a]/.test(e.key) ? e.code.replace("Key", "") : e.key).toLowerCase();

export interface RoundProps<V extends RoundView = RoundView> {
  view: V;
  teams: ByTeam<BoardTeam>;
  act: Act;
}

export function Mascot({ team, teams, className = "" }: { team: TeamId; teams: ByTeam<BoardTeam>; className?: string }) {
  return <ItemIcon kind="character" id={teams[team].character} color={LOOK[team].hex} className={`shrink-0 drop-shadow-[0_0.3rem_0.2rem_rgb(0_0_0/0.4)] ${className}`} />;
}

export function TeamName({ team, teams }: { team: TeamId; teams: ByTeam<BoardTeam> }) {
  return <bdi className={LOOK[team].text}>{teams[team].name}</bdi>;
}

interface AnswerFieldProps {
  /** Something new to answer empties the field. */
  resetKey: string;
  team: TeamId;
  placeholder: string;
  /** Goes up with every answer that did not count. */
  rejected?: number;
  /** Dots instead of letters, for a guess the others should not read. */
  secret?: boolean;
  numbers?: boolean;
  /** Sends what is in the field just before the time is up. */
  msLeft?: number;
  button: string;
  /** `late`: the time was up, nobody pressed anything. */
  onSubmit: (text: string, late: boolean) => void;
  /** Shown under the field while typing. Not called while the field is secret. */
  preview?: (text: string) => React.ReactNode;
  valid?: (text: string) => boolean;
}

const SEND_EARLY_MS = 150;

export function AnswerField({ resetKey, team, placeholder, rejected = 0, secret = false, numbers = false, msLeft, button, onSubmit, preview, valid }: AnswerFieldProps) {
  const t = useT();
  const [text, setText] = useState("");
  const [peek, setPeek] = useState(false);
  const [seen, setSeen] = useState(resetKey);
  if (seen !== resetKey) {
    setSeen(resetKey);
    setText("");
    setPeek(false);
  }
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const submit = useRef(onSubmit);
  useEffect(() => {
    submit.current = onSubmit;
  });
  useEffect(() => {
    input.current?.focus();
  }, [resetKey]);
  useEffect(() => {
    if (msLeft === undefined) return;
    const timer = setTimeout(() => {
      const last = input.current?.value ?? "";
      if (last.trim()) submit.current(last, true);
    }, msLeft - SEND_EARLY_MS);
    return () => clearTimeout(timer);
    // Set once per turn: later views must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);
  useEffect(() => {
    if (rejected === 0) return;
    // The next letter replaces the wrong answer.
    input.current?.select();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    form.current?.animate([0, -10, 10, -7, 7, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320, easing: "ease-in-out" });
  }, [rejected]);

  const hidden = secret && !peek;
  const ok = text.trim() !== "" && (valid?.(text) ?? true);
  return (
    <form
      ref={form}
      className="mx-auto w-full max-w-3xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        play("tap");
        onSubmit(text, false);
      }}
    >
      <div className="flex gap-2">
        <input
          ref={input}
          className={`field !text-[max(1.6rem,16px)] flex-1 text-center ${LOOK[team].border}`}
          style={hidden ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties) : undefined}
          value={text}
          maxLength={ANSWER_MAX_LENGTH}
          inputMode={numbers ? "decimal" : "text"}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          aria-label={t("Your answer")}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
          dir="auto"
          autoFocus
        />
        {secret && (
          <button type="button" className="btn btn-ghost" aria-pressed={peek} onClick={() => { setPeek(!peek); input.current?.focus(); }}>
            {peek ? t("Hide") : t("Show")}
          </button>
        )}
        <button className={`btn btn-lg ${LOOK[team].button}`} disabled={!ok}>{button}</button>
      </div>
      {preview && <p className="mt-1.5 min-h-[1.5em] text-center text-lg font-bold text-muted" aria-live="polite">{hidden && text ? t("Hidden from the other team") : preview(text)}</p>}
    </form>
  );
}

const said = (n: number): string => (n > 0 ? `+${n}` : `${n}`);

/** Who got the tile and what it did, with the way back to the board. `delay` waits for the big moment above it. */
export function Verdict({ result, teams, act, delay = 0, children }: { result: TileResult; teams: ByTeam<BoardTeam>; act: Act; delay?: number; children?: React.ReactNode }) {
  const t = useT();
  const { winner, points } = result;
  const wait = { animationDelay: `${delay}ms` };
  return (
    <div className="mx-auto flex w-full max-w-5xl shrink-0 items-center gap-4 px-2">
      <div className="anim-pop flex min-w-0 flex-1 items-center gap-3" style={wait} role="status">
        {(winner === "A" || winner === "B") && <Mascot team={winner} teams={teams} className="bd-cheer h-16 w-16" />}
        <div className="min-w-0">
          <p className="title-pop text-3xl leading-tight rtl:leading-normal">
            {winner === "tie" ? t("A tie! Half each") : winner ? t.rich("{team} wins it!", { team: <TeamName team={winner} teams={teams} /> }) : t("Nobody gets this one")}
          </p>
          <p className="flex flex-wrap gap-x-4 text-xl font-extrabold">
            {TEAM_IDS.filter((id) => points[id] !== 0).map((id) => (
              <span key={id} className={LOOK[id].text}><bdi>{teams[id].name}</bdi> <span dir="ltr">{said(points[id])}</span></span>
            ))}
          </p>
          {children}
        </div>
      </div>
      <button type="button" className="btn btn-lg" onClick={() => { play("tap"); act({ kind: "next" }); }}>
        {t("Back to the board")} <kbd className="rounded-md bg-night/20 px-1.5 text-sm">Enter</kbd>
      </button>
    </div>
  );
}

/** The first team is done and its guess is hidden: time to change seats. */
export function Handover({ team, teams, act, hidden }: { team: TeamId; teams: ByTeam<BoardTeam>; act: Act; hidden: string }) {
  const t = useT();
  return (
    <div className="absolute inset-0 z-30 grid place-items-center rounded-3xl bg-night/90 p-4">
      <div className="anim-pop flex flex-col items-center gap-3 text-center">
        <Mascot team={team} teams={teams} className="anim-bob h-28 w-28" />
        <p className="title-pop text-5xl rtl:leading-normal">{t.rich("{team}, your turn!", { team: <TeamName team={team} teams={teams} /> })}</p>
        <p className="text-xl font-bold text-cream/85">{hidden}</p>
        <button type="button" className={`btn btn-lg ${LOOK[team].button}`} onClick={() => { play("tap"); act({ kind: "next" }); }}>
          {t("We're ready")}
        </button>
      </div>
    </div>
  );
}
