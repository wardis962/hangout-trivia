"use client";

import { useState } from "react";
import {
  ANSWER_MAX_LENGTH,
  type PlayerPublic,
  type TeamAction,
  type TeamId,
  type ThirtySecondsView,
} from "@/shared/types";
import TimerBar from "./TimerBar";

const TEAM_IDS: readonly TeamId[] = ["A", "B"];
const TEAM_STYLE: Record<TeamId, { box: string; button: string }> = {
  A: { box: "border-sky-500 bg-sky-500/15", button: "bg-sky-600" },
  B: { box: "border-rose-500 bg-rose-500/15", button: "bg-rose-600" },
};

interface ThirtySecondsProps {
  view: ThirtySecondsView;
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  onSubmit: (text: string) => void;
  onTeam: (action: TeamAction) => void;
  onBackToLobby: () => void;
}

/**
 * Stays mounted and focusable between turns: phones only open the keyboard on a tap,
 * so a player who keeps it open can type the moment their turn starts.
 */
function AnswerForm({ turn, myTurn, onSubmit }: { turn: number; myTurn: boolean; onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  const [seen, setSeen] = useState({ turn, myTurn });
  if (seen.turn !== turn || seen.myTurn !== myTurn) {
    setSeen({ turn, myTurn });
    // A rejected answer stays so it can be fixed; it is cleared once the turn is over.
    if (seen.myTurn) setText("");
  }
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (myTurn && text.trim()) onSubmit(text);
      }}
    >
      <input
        className={`min-w-0 flex-1 rounded-lg border bg-transparent px-3 py-3 text-base ${
          myTurn ? "border-amber-400 ring-2 ring-amber-400" : "border-neutral-500"
        }`}
        value={text}
        maxLength={ANSWER_MAX_LENGTH}
        onChange={(e) => setText(e.target.value)}
        placeholder={myTurn ? "Type your answer!" : "Tap here to be ready"}
        aria-label="Your answer"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        autoFocus
      />
      <button
        className="rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:opacity-40"
        type="submit"
        disabled={!myTurn}
        onMouseDown={(e) => e.preventDefault()} // keeps the keyboard open
      >
        Send
      </button>
    </form>
  );
}

export default function ThirtySeconds({
  view,
  players,
  playerId,
  isLeader,
  onSubmit,
  onTeam,
  onBackToLobby,
}: ThirtySecondsProps) {
  const name = (id: string | null): string => players.find((p) => p.playerId === id)?.nickname ?? "Left";
  const who = (id: string | null): string => (id === playerId ? "You" : name(id));
  const myTeam = TEAM_IDS.find((team) => view.teams[team].includes(playerId)) ?? null;

  if (view.stage === "teams") {
    const unassigned = players.filter((p) => !TEAM_IDS.some((team) => view.teams[team].includes(p.playerId)));
    return (
      <section className="flex flex-col gap-3 rounded-xl border border-neutral-600 p-3">
        <h2 className="text-center text-xl font-bold">Pick your team</h2>
        <div className="grid grid-cols-2 gap-2">
          {TEAM_IDS.map((team) => (
            <div key={team} className={`flex flex-col gap-2 rounded-lg border p-2 ${TEAM_STYLE[team].box}`}>
              <p className="text-center font-semibold">
                Team {team} ({view.teams[team].length})
              </p>
              <ul className="flex-1 text-center text-sm">
                {view.teams[team].map((id) => (
                  <li key={id} className="truncate">
                    {name(id)}
                    {id === playerId ? " (you)" : ""}
                  </li>
                ))}
              </ul>
              <button
                className={`rounded-lg px-3 py-3 font-semibold text-white disabled:opacity-40 ${TEAM_STYLE[team].button}`}
                disabled={myTeam === team}
                onClick={() => onTeam({ kind: "join", team })}
              >
                {myTeam === team ? "Joined" : "Join"}
              </button>
            </div>
          ))}
        </div>
        {unassigned.length > 0 && (
          <p className="text-center text-sm opacity-70">
            No team yet: {unassigned.map((p) => p.nickname).join(", ")}. They&apos;ll be added automatically.
          </p>
        )}
        {view.canManage ? (
          <div className="flex gap-2">
            <button
              className="flex-1 rounded-lg border border-neutral-500 px-3 py-3 font-semibold"
              onClick={() => onTeam({ kind: "randomize" })}
            >
              🎲 Randomize
            </button>
            <button
              className="flex-1 rounded-lg bg-indigo-600 px-3 py-3 font-semibold text-white disabled:opacity-40"
              disabled={!view.canStart}
              onClick={() => onTeam({ kind: "start" })}
            >
              Start
            </button>
          </div>
        ) : (
          <p className="text-center text-sm opacity-70">Waiting for the leader to start...</p>
        )}
        {view.canManage && !view.canStart && (
          <p className="text-center text-sm text-amber-500">Both teams need at least one player.</p>
        )}
      </section>
    );
  }

  const scoreboard = (
    <div className="grid grid-cols-2 gap-2">
      {TEAM_IDS.map((team) => {
        const active = view.activeId !== null && view.activeTeam === team;
        return (
          <div
            key={team}
            className={`rounded-lg border px-3 py-2 text-center ${TEAM_STYLE[team].box} ${active ? "" : "opacity-60"}`}
          >
            <p className="text-sm font-semibold">
              Team {team}
              {myTeam === team ? " (you)" : ""}
            </p>
            <p className="text-xs opacity-80">
              {view.wins[team]}/{view.roundsToWin} rounds
            </p>
            <p aria-label={`${view.strikes[team]} of ${view.maxStrikes} strikes`}>
              {Array.from({ length: view.maxStrikes }, (_, i) => (
                <span key={i} className={i < view.strikes[team] ? "" : "opacity-20 grayscale"}>
                  ❌
                </span>
              ))}
            </p>
          </div>
        );
      })}
    </div>
  );

  if (view.stage === "results") {
    return (
      <section className="flex flex-col gap-3 rounded-xl border border-neutral-600 p-3">
        <h2 className="text-center text-2xl font-bold">🏆 Team {view.matchWinner} wins!</h2>
        {view.matchWinner && (
          <p className="text-center text-sm opacity-80">{view.teams[view.matchWinner].map(name).join(", ")}</p>
        )}
        {scoreboard}
        {isLeader ? (
          <button className="rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white" onClick={onBackToLobby}>
            Back to the lounge
          </button>
        ) : (
          <p className="text-center text-sm opacity-70">Waiting for the leader...</p>
        )}
      </section>
    );
  }

  const myTurn = view.stage === "turn" && view.activeId === playerId;
  const { last } = view;
  const lastText = !last
    ? ""
    : last.kind === "accepted"
      ? `✅ ${who(last.playerId)}: ${last.answer}`
      : last.kind === "repeat"
        ? `❌ ${who(last.playerId)}: ${last.answer} was already said. Strike!`
        : `❌ ${who(last.playerId)}: too slow. Strike!`;
  const headline = {
    intro: `Team ${view.activeTeam} starts: ${who(view.activeId)}`,
    turn: myTurn ? "Your turn!" : `${name(view.activeId)}'s turn`,
    paused: `Team ${view.activeTeam} is offline. Waiting for them...`,
    roundEnd: view.roundWinner ? `Team ${view.roundWinner} wins the round!` : "Tie! Replaying with a new prompt.",
  }[view.stage];

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-neutral-600 p-3">
      <p className="text-center text-xs opacity-70">Round {view.round}</p>
      <h2 className="text-center text-xl font-bold">{view.prompt}</h2>
      <TimerBar key={`${view.round}-${view.stage}-${view.turn}`} msLeft={view.msLeft} />
      <p className={`text-center text-lg font-semibold ${myTurn ? "text-amber-500" : ""}`}>{headline}</p>
      {myTeam && <AnswerForm turn={view.turn} myTurn={myTurn} onSubmit={onSubmit} />}
      <p className="min-h-6 text-center text-sm" aria-live="polite">
        {view.rejected ? `"${view.rejected.text}" not accepted${myTurn ? ", try again!" : ""}` : lastText}
      </p>
      {scoreboard}
      {view.stage === "turn" && (
        <p className="text-center text-xs opacity-70">
          Next: {who(view.nextId)} (Team {view.activeTeam === "A" ? "B" : "A"})
        </p>
      )}
    </section>
  );
}
