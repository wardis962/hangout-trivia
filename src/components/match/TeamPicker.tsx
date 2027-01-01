"use client";

import { useEffect, useRef, useState } from "react";
import type { PlayerPublic } from "@/shared/types";
import { TEAM_IDS, otherTeam, teamOf, type MatchView, type TeamId, type Teams } from "@/shared/teamMatch";
import { useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { Buddy, TEAM_LOOK } from "./matchArt";

/** Goes by the whole room, so nothing changes size while the leader moves people. */
const ROOMY_UP_TO = 8;

interface TeamPickerProps {
  match: MatchView;
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  onSetTeam: (playerId: string, team: TeamId) => void;
  onShuffle: () => void;
  onStart: () => void;
}

/** Points at the team a player would move to. In Arabic team A is on the right. */
function MoveArrow({ from }: { from: TeamId }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 ${TEAM_LOOK[otherTeam(from)].text} ${from === "B" ? "-scale-x-100 rtl:scale-x-100" : "rtl:-scale-x-100"}`} fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 12h15M13 5.500 19.500 12 13 18.500" />
    </svg>
  );
}

/** A phone held sideways has no room for tall tiles, so there they stay rows. */
const TALL = {
  row: "[@media(min-height:481px)]:h-[4.75rem] [@media(min-height:481px)]:flex-col [@media(min-height:481px)]:justify-center [@media(min-height:481px)]:gap-0.5",
  buddy: "[@media(min-height:481px)]:h-11 [@media(min-height:481px)]:w-11",
  name: "[@media(min-height:481px)]:w-full [@media(min-height:481px)]:flex-none",
  text: "[@media(min-height:481px)]:text-center",
  offline: "[@media(min-height:481px)]:absolute [@media(min-height:481px)]:inset-x-0 [@media(min-height:481px)]:top-1/3 [@media(min-height:481px)]:text-center [@media(min-height:481px)]:text-xs",
  arrow: "[@media(min-height:481px)]:absolute [@media(min-height:481px)]:top-4",
};

/** With `roomy` the name gets a line of its own, under the buddy. */
function PlayerRow({ player, team, isMe, roomy, onMove }: { player: PlayerPublic; team: TeamId; isMe: boolean; roomy: boolean; onMove?: () => void }) {
  const t = useT();
  // Not `start`: the name itself may read the other way.
  const side = t.lang === "ar" ? "text-right" : "text-left";
  const look = `relative flex h-11 w-full min-w-0 items-center gap-1.5 rounded-xl px-2 font-extrabold ${roomy ? TALL.row : ""} ${isMe ? "bg-ember text-night" : "bg-night/55 text-cream"}`;
  const body = (
    <>
      <Buddy player={player} className={`h-9 w-9 ${roomy ? TALL.buddy : ""}`} />
      <span className={`min-w-0 flex-1 text-start leading-tight ${roomy ? TALL.name : ""} ${player.connected ? "" : "opacity-60"}`}>
        <span dir="auto" className={`block truncate ${side} ${roomy ? TALL.text : ""}`}>{player.nickname}</span>
        {!player.connected && <span className={`block text-[0.7rem] leading-3 font-bold ${roomy ? TALL.offline : ""}`}>{t("Offline")}</span>}
      </span>
    </>
  );
  if (!onMove) return <div className={look}>{body}</div>;
  const arrow = <span className={`rounded-md bg-night p-0.5 ${roomy ? `${TALL.arrow} ${team === "A" ? "end-1.5" : "start-1.5"}` : ""}`}><MoveArrow from={team} /></span>;
  return (
    <button
      type="button"
      className={`${look} shadow-[0_3px_0_rgb(0_0_0/0.4)] outline-none transition-[filter] hover:brightness-125 focus-visible:ring-4 focus-visible:ring-cream/60 active:translate-y-0.5 active:shadow-none`}
      aria-label={t("Move {name} to {team}", { name: player.nickname, team: t(TEAM_LOOK[otherTeam(team)].name) })}
      onClick={onMove}
    >
      {team === "B" && arrow}
      {body}
      {team === "A" && arrow}
    </button>
  );
}

/** For everyone who only watches: a sound when the leader moves people, and a clearer one when it is me. */
function useMoveSounds(teams: Teams, playerId: string, active: boolean): void {
  const mine = teamOf(teams, playerId);
  const lineup = teams.A.join();
  const before = useRef({ mine, lineup });
  useEffect(() => {
    const last = before.current;
    before.current = { mine, lineup };
    if (!active) return;
    if (last.mine !== mine) play("turn");
    else if (last.lineup !== lineup) play("tap");
  }, [mine, lineup, active]);
}

export default function TeamPicker({ match, players, playerId, isLeader, onSetTeam, onShuffle, onStart }: TeamPickerProps) {
  const t = useT();
  const { teams } = match;
  const mine = teamOf(teams, playerId);
  // Every new state brings new teams, so a start that did not work can be tried again.
  const [startedWith, setStartedWith] = useState<Teams | null>(null);
  const empty = TEAM_IDS.find((team) => teams[team].length === 0);
  const leaderName = players.find((p) => p.isLeader)?.nickname ?? t("The leader");
  useMoveSounds(teams, playerId, !isLeader);

  const note = empty
    ? t("{team} needs at least one player.", { team: t(TEAM_LOOK[empty].name) })
    : teams.A.length !== teams.B.length
      ? t("Scores are averages, so uneven teams are fair.")
      : null;

  return (
    <section className="anim-rise z-20 mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-2 px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] lg:my-auto lg:max-h-[36rem] lg:gap-3" aria-label={t("Teams")}>
      <div className="flex shrink-0 flex-col items-center gap-1 text-center [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:justify-between">
        <h2 className="title-pop max-w-full text-2xl wrap-anywhere leading-tight text-ember [@media(max-height:480px)]:text-xl">
          {isLeader ? t("Make the teams") : t.rich("{name} is making the teams", { name: <bdi>{leaderName}</bdi> })}
        </h2>
        {mine && (
          <p key={mine} className={`anim-pop shrink-0 rounded-full px-3.5 py-0.5 font-extrabold ${TEAM_LOOK[mine].solid}`} aria-live="polite">
            {t("You are in {team}", { team: t(TEAM_LOOK[mine].name) })}
          </p>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 sm:gap-4">
        {TEAM_IDS.map((team) => (
          <div key={team} className={`flex min-h-0 min-w-0 flex-col gap-1.5 rounded-2xl p-1.5 ring-2 ring-inset sm:p-2.5 ${TEAM_LOOK[team].soft}`}>
            <h3 className={`flex shrink-0 items-center justify-between rounded-xl px-3 py-1 text-lg leading-tight font-extrabold ${TEAM_LOOK[team].solid}`}>
              {t(TEAM_LOOK[team].name)}
              <span aria-label={t("{n} players", { n: teams[team].length })}>{teams[team].length}</span>
            </h3>
            <ul className="grid min-h-0 content-start gap-1.5 overflow-y-auto pb-1 sm:grid-cols-2">
              {teams[team].map((id) => {
                const player = players.find((p) => p.playerId === id);
                return player ? (
                  <li key={id} className="anim-pop min-w-0">
                    <PlayerRow
                      player={player}
                      team={team}
                      isMe={id === playerId}
                      roomy={players.length <= ROOMY_UP_TO}
                      onMove={isLeader ? () => { play("tap"); onSetTeam(id, otherTeam(team)); } : undefined}
                    />
                  </li>
                ) : null;
              })}
              {teams[team].length === 0 && (
                <li className="rounded-xl border-2 border-dashed border-cream/30 px-2 py-4 text-center font-bold text-muted sm:col-span-2">{t("Nobody yet")}</li>
              )}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
        <p className="text-center text-sm leading-tight font-bold text-balance sm:flex-1 sm:text-start" aria-live="polite">
          {/* One line each, always there: the buttons must not move while someone is tapping. */}
          <span className={`block min-h-[1.25em] ${empty ? "text-ember" : "text-cream"}`}>{note}</span>
          <span className="block text-muted">{isLeader ? t("Tap a player to move them.") : t.rich("The match starts when {name} is done.", { name: <bdi>{leaderName}</bdi> })}</span>
        </p>
        {isLeader && (
          <div className="mb-1 flex gap-2.5">
            <button type="button" className="btn btn-ghost flex-1" onClick={() => { play("whoosh"); onShuffle(); }}>
              {t("Shuffle")}
            </button>
            <button
              type="button"
              className="btn btn-leaf flex-[2] sm:min-w-44"
              disabled={!!empty || startedWith === teams}
              onClick={() => { play("ready"); setStartedWith(teams); onStart(); }}
            >
              {t("Start match")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
