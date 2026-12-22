"use client";

import { useEffect, useRef, useState } from "react";
import { findColor } from "@/shared/cosmetics";
import {
  ANSWER_MAX_LENGTH,
  type PlayerPublic,
  type TeamAction,
  type TeamId,
  type ThirtySecondsView,
} from "@/shared/types";
import { play, vibrate } from "@/lib/sound";
import { useCountdownTicks } from "@/lib/useCountdownTicks";
import Confetti from "@/components/ui/Confetti";
import Splash, { type SplashTone } from "@/components/ui/Splash";
import TimerBar from "./TimerBar";

const TEAM_IDS: readonly TeamId[] = ["A", "B"];
const TEAM_LOOK: Record<TeamId, { text: string; ring: string; box: string; button: string; tone: SplashTone }> = {
  A: { text: "text-team-a", ring: "border-team-a", box: "border-team-a/60 bg-team-a/12", button: "btn-team-a", tone: "teamA" },
  B: { text: "text-team-b", ring: "border-team-b", box: "border-team-b/60 bg-team-b/12", button: "btn-team-b", tone: "teamB" },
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

const isStrike = (v: ThirtySecondsView): boolean => v.last?.kind === "repeat" || v.last?.kind === "timeout";
/** Changes whenever a turn ends, including the one that ends a round. */
const eventKey = (v: ThirtySecondsView): string =>
  `${v.round}:${v.strikes.A}:${v.strikes.B}:${v.last?.kind}:${v.last?.playerId}:${v.last?.answer}`;

/** Plays sounds for what just changed. Silent for the first view, so a rejoin never replays anything. */
function useGameSounds(view: ThirtySecondsView, myTeam: TeamId | null, myTurn: boolean): void {
  const seen = useRef<ThirtySecondsView | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = view;
    if (!before) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, fn: () => void): void => void timers.push(setTimeout(fn, ms));

    if (before.stage === "teams" && view.stage === "teams") {
      if (view.teams.A.length + view.teams.B.length !== before.teams.A.length + before.teams.B.length) play("tap");
      return;
    }
    if (view.last && eventKey(view) !== eventKey(before)) {
      if (isStrike(view)) {
        play("strike");
        if (before.activeTeam === myTeam) vibrate([90, 50, 140]);
      } else play("correct");
    } else if (view.rejected && view.rejected.count !== before.rejected?.count) play("reject");

    if (view.stage !== before.stage) {
      const won = (team: TeamId | null): boolean => team !== null && (myTeam === null || team === myTeam);
      if (view.stage === "intro") play(before.stage === "teams" ? "go" : "whoosh");
      if (view.stage === "roundEnd") later(isStrike(view) ? 650 : 0, () => play(won(view.roundWinner) ? "win" : "lose"));
      if (view.stage === "results") later(500, () => play(won(view.matchWinner) ? "fanfare" : "lose"));
    }
    if (myTurn && view.turn !== before.turn) {
      later(isStrike(view) ? 550 : 200, () => play("turn"));
      vibrate(80);
    }
    return () => timers.forEach(clearTimeout);
  }, [view, myTeam, myTurn]);
}

/**
 * Stays mounted and focusable between turns: phones only open the keyboard on a tap,
 * so a player who keeps it open can type the moment their turn starts.
 */
function AnswerForm({
  turn,
  myTurn,
  team,
  rejectedCount,
  onSubmit,
}: {
  turn: number;
  myTurn: boolean;
  team: TeamId;
  rejectedCount: number;
  onSubmit: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const [seen, setSeen] = useState({ turn, myTurn });
  if (seen.turn !== turn || seen.myTurn !== myTurn) {
    setSeen({ turn, myTurn });
    // A rejected answer stays so it can be fixed; it is cleared once the turn is over.
    if (seen.myTurn) setText("");
  }
  // Shake on a rejected answer without remounting, so the input keeps focus and the keyboard stays open.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (rejectedCount === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    formRef.current?.animate(
      [0, -8, 8, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 380, easing: "ease-in-out" },
    );
  }, [rejectedCount]);
  return (
    <form
      ref={formRef}
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (myTurn && text.trim()) onSubmit(text);
      }}
    >
      <input
        className={`field flex-1 ${myTurn ? `${TEAM_LOOK[team].ring} anim-glow` : ""}`}
        value={text}
        maxLength={ANSWER_MAX_LENGTH}
        onChange={(e) => setText(e.target.value)}
        placeholder={myTurn ? "Type it, quick!" : "Tap here to get ready"}
        aria-label="Your answer"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        dir="auto"
        autoFocus
      />
      <button
        className={`btn ${TEAM_LOOK[team].button}`}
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
  const shirt = (id: string): string =>
    findColor(players.find((p) => p.playerId === id)?.equipped.color ?? "")?.hex ?? "#888";
  const myTeam = TEAM_IDS.find((team) => view.teams[team].includes(playerId)) ?? null;
  const myTurn = view.stage === "turn" && view.activeId === playerId;

  useGameSounds(view, myTeam, myTurn);
  useCountdownTicks(`${view.round}-${view.turn}`, view.msLeft, view.stage === "turn" && view.activeTeam === myTeam);

  const member = (id: string) => (
    <li
      key={id}
      dir="auto"
      className={`anim-pop flex items-center gap-1.5 rounded-full bg-black/30 px-2 py-1 text-sm font-extrabold ${
        id === playerId ? "ring-2 ring-ember" : ""
      }`}
    >
      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: shirt(id) }} />
      <span className="truncate">{id === playerId ? "You" : name(id)}</span>
    </li>
  );

  if (view.stage === "teams") {
    const unassigned = players.filter((p) => !TEAM_IDS.some((team) => view.teams[team].includes(p.playerId)));
    return (
      <section className="card anim-rise z-20 mx-3 flex max-h-[62dvh] flex-col gap-3 overflow-y-auto p-4">
        <h2 className="title-pop text-center text-3xl text-ember">Pick your team</h2>
        <div className="grid grid-cols-2 gap-2">
          {TEAM_IDS.map((team) => (
            <div key={team} className={`flex flex-col gap-2 rounded-2xl border-[3px] p-2 ${TEAM_LOOK[team].box}`}>
              <p className={`title-pop text-center text-2xl ${TEAM_LOOK[team].text}`}>Team {team}</p>
              <ul className="flex min-h-10 flex-1 flex-col gap-1">{view.teams[team].map(member)}</ul>
              <button
                className={`btn w-full ${TEAM_LOOK[team].button}`}
                disabled={myTeam === team}
                onClick={() => onTeam({ kind: "join", team })}
              >
                {myTeam === team ? "You're in!" : "Join"}
              </button>
            </div>
          ))}
        </div>
        {unassigned.length > 0 && (
          <p className="text-center text-sm text-muted">
            No team yet: {unassigned.map((p) => p.nickname).join(", ")}. They&apos;ll be added automatically.
          </p>
        )}
        {view.canManage ? (
          <div className="flex gap-2">
            <button className="btn btn-ghost flex-1" onClick={() => onTeam({ kind: "randomize" })}>
              🎲 Shuffle
            </button>
            <button className="btn flex-1" disabled={!view.canStart} onClick={() => onTeam({ kind: "start" })}>
              ▶ Start
            </button>
          </div>
        ) : (
          <p className="text-center text-sm font-bold text-muted">Waiting for the leader to start...</p>
        )}
        {view.canManage && !view.canStart && (
          <p className="text-center text-sm font-bold text-ember">Both teams need at least one player.</p>
        )}
      </section>
    );
  }

  const scoreboard = (
    <div className="grid grid-cols-2 gap-2">
      {TEAM_IDS.map((team) => {
        const active = view.stage === "turn" && view.activeTeam === team;
        return (
          <div
            key={team}
            className={`rounded-2xl border-[3px] px-2 py-1.5 text-center transition ${TEAM_LOOK[team].box} ${
              active ? "scale-[1.03]" : "opacity-70"
            }`}
          >
            <p className={`text-sm font-extrabold ${TEAM_LOOK[team].text}`}>
              Team {team}
              {myTeam === team ? " (you)" : ""}
            </p>
            <p className="my-0.5 flex justify-center gap-0.5 text-sm" aria-label={`${view.wins[team]} of ${view.roundsToWin} rounds won`}>
              {Array.from({ length: view.roundsToWin }, (_, i) => (
                <span key={i} className={i < view.wins[team] ? "anim-pop" : "opacity-25 grayscale"}>
                  ⭐
                </span>
              ))}
            </p>
            <p className="flex justify-center gap-1" aria-label={`${view.strikes[team]} of ${view.maxStrikes} strikes`}>
              {Array.from({ length: view.maxStrikes }, (_, i) => (
                <span
                  key={i}
                  className={`grid h-7 w-7 place-items-center rounded-lg text-sm font-black ${
                    i < view.strikes[team]
                      ? "anim-slam bg-rug text-cream shadow-[0_3px_0_var(--color-rug-deep)]"
                      : "border-2 border-dashed border-cream/20 text-transparent"
                  }`}
                >
                  ✕
                </span>
              ))}
            </p>
          </div>
        );
      })}
    </div>
  );

  if (view.stage === "results") {
    const winner = view.matchWinner;
    const iWon = winner !== null && myTeam === winner;
    return (
      <>
      {(iWon || myTeam === null) && <Confetti />}
      <section className="card anim-rise z-20 mx-3 flex flex-col gap-3 p-4 text-center">
        <p className="anim-bob text-6xl" aria-hidden>
          {iWon || myTeam === null ? "🏆" : "🥈"}
        </p>
        <h2 className={`title-pop anim-pop text-4xl ${winner ? TEAM_LOOK[winner].text : "text-ember"}`}>
          {iWon ? "You win!" : `Team ${winner} wins!`}
        </h2>
        {winner && <ul className="flex flex-wrap justify-center gap-1">{view.teams[winner].map(member)}</ul>}
        {scoreboard}
        {isLeader ? (
          <button className="btn btn-lg w-full" onClick={onBackToLobby}>
            Back to the lounge
          </button>
        ) : (
          <p className="text-sm font-bold text-muted">Waiting for the leader...</p>
        )}
      </section>
      </>
    );
  }

  const { last } = view;
  const feedback = view.rejected
    ? { key: `r${view.rejected.count}`, text: `"${view.rejected.text}" isn't on the list${myTurn ? ". Try again!" : ""}`, tone: "text-ember" }
    : last
      ? {
          key: eventKey(view),
          text:
            last.kind === "accepted"
              ? `✅ ${who(last.playerId)}: ${last.answer}`
              : last.kind === "repeat"
                ? `❌ ${who(last.playerId)}: ${last.answer} was already said!`
                : `⏰ ${who(last.playerId)} ran out of time!`,
          tone: last.kind === "accepted" ? "text-leaf" : "text-rug",
        }
      : null;

  // One big banner per event; keyed so it plays once.
  const splash: { key: string; text: string; sub?: string; tone: SplashTone } | null =
    view.stage === "intro"
      ? { key: `intro-${view.round}`, text: `Round ${view.round}`, sub: `Team ${view.activeTeam} starts`, tone: "ember" }
      : view.stage === "roundEnd"
        ? view.roundWinner
          ? { key: `end-${view.round}`, text: myTeam === view.roundWinner ? "Round won!" : `Team ${view.roundWinner}`, sub: myTeam === view.roundWinner ? undefined : "takes the round", tone: TEAM_LOOK[view.roundWinner].tone }
          : { key: `end-${view.round}`, text: "Tie!", sub: "New prompt", tone: "ember" }
        : view.stage === "turn" && isStrike(view)
          ? { key: `strike-${eventKey(view)}`, text: "STRIKE!", sub: myTurn ? "Your turn!" : undefined, tone: "bad" }
          : myTurn
            ? { key: `turn-${view.turn}`, text: "YOUR TURN!", tone: "ember" }
            : null;

  const headline =
    view.stage === "turn"
      ? myTurn
        ? "Your turn!"
        : `${name(view.activeId)} is up`
      : view.stage === "paused"
        ? `Team ${view.activeTeam} went offline. Waiting...`
        : view.stage === "intro"
          ? `${who(view.activeId)} goes first`
          : "Next round coming...";

  return (
    <>
    {/* Outside the card: a card with a blur is the box that fixed children are placed in. */}
    {splash && <Splash key={splash.key} text={splash.text} sub={splash.sub} tone={splash.tone} />}
    <section className="card z-20 mx-3 flex flex-col gap-2.5 p-3">
      <div className="flex items-center justify-between">
        <span className="chip text-xs">Round {view.round}</span>
        <span className={`text-sm font-extrabold ${TEAM_LOOK[view.activeTeam].text}`}>
          {view.stage === "turn" && view.nextId ? `Next: ${who(view.nextId)}` : ""}
        </span>
      </div>
      <h2 key={view.round} className="anim-pop text-center text-2xl leading-tight font-extrabold text-cream">
        {view.prompt}
      </h2>
      <TimerBar key={`${view.round}-${view.stage}-${view.turn}`} msLeft={view.msLeft} warn={view.stage === "turn"} />
      <p
        key={`${view.stage}-${view.turn}`}
        className={`anim-pop text-center text-xl font-extrabold ${
          myTurn ? "text-ember" : view.stage === "turn" ? TEAM_LOOK[view.activeTeam].text : "text-muted"
        }`}
      >
        {headline}
      </p>
      {myTeam && (
        <AnswerForm
          turn={view.turn}
          myTurn={myTurn}
          team={myTeam}
          rejectedCount={view.rejected?.count ?? 0}
          onSubmit={onSubmit}
        />
      )}
      <p className="min-h-6 text-center text-sm font-extrabold" aria-live="polite">
        {feedback && (
          <span key={feedback.key} className={`anim-pop inline-block ${feedback.tone}`} dir="auto">
            {feedback.text}
          </span>
        )}
      </p>
      {scoreboard}
    </section>
    </>
  );
}
