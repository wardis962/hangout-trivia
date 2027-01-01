"use client";

import { useState } from "react";
import { CHARACTERS } from "@/shared/cosmetics";
import { BOARD_GAMES, GAME_NAMES, SHORT_COLUMNS, TILE_VALUES, type BoardSetup, type BoardTeam, type ByTeam } from "@/shared/board";
import { TEAM_IDS, type TeamId } from "@/shared/teamMatch";
import type { Lang } from "@/shared/lang";
import { NICKNAME_MAX_LENGTH } from "@/shared/types";
import { getLang, msg, setDeviceLang, translate, useT, type Translate } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { ItemIcon } from "@/components/lobby/WardrobeArt";
import { ModeIcon } from "@/components/modes/ModeArt";
import LangToggle from "@/components/ui/LangToggle";
import { LOOK, Mascot } from "./shared";

const DEFAULTS: ByTeam<BoardTeam> = { A: { name: msg("Nashama"), character: "mugsy" }, B: { name: msg("Mansaf Squad"), character: "ember" } };
const inWords = (t: Translate, team: TeamId): BoardTeam => ({ ...DEFAULTS[team], name: t(DEFAULTS[team].name) });
const LENGTHS = [
  { id: "short", name: msg("Short"), detail: msg("{n} surprise games, {tiles} tiles"), games: SHORT_COLUMNS },
  { id: "full", name: msg("Full"), detail: msg("All {n} games, {tiles} tiles"), games: BOARD_GAMES.length },
] as const;

function TeamCard({ team, teams, owned, onChange }: { team: TeamId; teams: ByTeam<BoardTeam>; owned: readonly string[]; onChange: (next: BoardTeam) => void }) {
  const t = useT();
  const look = LOOK[team];
  const mine = teams[team];
  return (
    <section className={`card flex flex-col items-center gap-3 !border-[3px] p-4 ${look.border}`} aria-label={t("Team {team}", { team })}>
      <div key={mine.character} className="anim-pop">
        <Mascot team={team} teams={teams} className="h-32 w-32 [@media(max-height:480px)]:h-16 [@media(max-height:480px)]:w-16" />
      </div>
      <input
        className={`field !text-[max(1.5rem,16px)] text-center ${look.text}`}
        value={mine.name}
        maxLength={NICKNAME_MAX_LENGTH}
        onChange={(e) => onChange({ ...mine, name: e.target.value })}
        onFocus={(e) => e.target.select()}
        aria-label={t("Name of team {team}", { team })}
        placeholder={t("Team name")}
        autoComplete="off"
        spellCheck={false}
        dir="auto"
      />
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t("Mascot")}>
        {CHARACTERS.filter((c) => owned.includes(c.id)).map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={mine.character === c.id}
            aria-label={t(c.name)}
            title={t(c.name)}
            className={`rounded-2xl border-[3px] p-1.5 outline-none focus-visible:ring-4 focus-visible:ring-cream/60 ${mine.character === c.id ? `${look.border} ${look.soft}` : "border-transparent bg-black/25 opacity-70 hover:opacity-100"}`}
            onClick={() => { play("boing"); onChange({ ...mine, character: c.id }); }}
          >
            <ItemIcon kind="character" id={c.id} color={look.hex} className="h-12 w-12 [@media(max-height:480px)]:h-9 [@media(max-height:480px)]:w-9" />
          </button>
        ))}
      </div>
    </section>
  );
}

/** Names, mascots and how long: everything there is to decide before the first tile. */
export default function Setup({ playerId, owned, before, onStart, onHome, error }: {
  playerId: string;
  /** Characters this device has. */
  owned: readonly string[];
  /** Teams of the game that was just left. */
  before: ByTeam<BoardTeam> | null;
  onStart: (setup: BoardSetup) => void;
  onHome: () => void;
  error: string | null;
}) {
  const t = useT();
  const [teams, setTeams] = useState<ByTeam<BoardTeam>>(before ?? { A: inWords(t, "A"), B: inWords(t, "B") });
  const [length, setLength] = useState<BoardSetup["length"]>("full");
  const ready = TEAM_IDS.every((id) => teams[id].name.trim() !== "");
  const set = (team: TeamId) => (next: BoardTeam) => setTeams((now) => ({ ...now, [team]: next }));

  function pickLang(lang: Lang): void {
    setDeviceLang(lang);
    // Names that nobody changed go along.
    const next = translate();
    const renamed = (team: TeamId, now: BoardTeam): BoardTeam => (now.name === inWords(t, team).name ? { ...now, name: inWords(next, team).name } : now);
    setTeams((now) => ({ A: renamed("A", now.A), B: renamed("B", now.B) }));
  }

  return (
    <form
      className="mx-auto my-auto flex w-full max-w-5xl flex-col gap-4 p-4 [@media(max-height:480px)]:gap-2 [@media(max-height:480px)]:p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        play("fanfare");
        onStart({ playerId, teams, length, lang: getLang() });
      }}
    >
      <header className="relative text-center">
        <div className="absolute end-0 top-0 portrait:static portrait:mb-2">
          <LangToggle onPick={pickLang} />
        </div>
        <h1 className="title-pop text-5xl leading-none text-ember rtl:leading-tight">{t("Team Match")}</h1>
        <p className="mt-1 text-lg font-bold text-cream/85">{t("One screen, two teams. Pick a tile, win the points, talk a lot of trash.")}</p>
      </header>
      <div className="grid items-stretch gap-4 landscape:grid-cols-[1fr_auto_1fr]">
        <TeamCard team="A" teams={teams} owned={owned} onChange={set("A")} />
        <p className="title-pop self-center text-center text-5xl text-cream" aria-hidden>{t("VS")}</p>
        <TeamCard team="B" teams={teams} owned={owned} onChange={set("B")} />
      </div>
      <div className="flex flex-wrap items-stretch justify-center gap-3">
        {LENGTHS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={length === l.id}
            className={`rounded-2xl border-[3px] px-5 py-2 text-start outline-none focus-visible:ring-4 focus-visible:ring-cream/60 ${length === l.id ? "border-ember bg-plum" : "border-transparent bg-night-2/90 text-muted hover:bg-plum"}`}
            onClick={() => { play("tap"); setLength(l.id); }}
          >
            <strong className="block text-xl leading-tight font-extrabold rtl:leading-normal">{t(l.name)}</strong>
            <span className="text-sm font-bold">{t(l.detail, { n: l.games, tiles: l.games * TILE_VALUES.length })}</span>
          </button>
        ))}
        <span className="flex items-center gap-1 px-2" aria-hidden>
          {BOARD_GAMES.map((id) => <ModeIcon key={id} modeId={id} className="h-10 w-10" />)}
          <span className="sr-only">{BOARD_GAMES.map((id) => t(GAME_NAMES[id])).join(t(", "))}</span>
        </span>
      </div>
      {error && <p className="anim-shake mx-auto rounded-xl bg-rug/20 px-4 py-2 font-bold text-rug" role="alert">{error}</p>}
      <div className="flex gap-3">
        <button type="button" className="btn btn-ghost" onClick={onHome}>{t("Home")}</button>
        <button className="btn btn-lg flex-1" disabled={!ready}>{t("Start the game")}</button>
      </div>
    </form>
  );
}
