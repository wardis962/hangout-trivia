"use client";

import { useState } from "react";
import { ANSWER_MAX_LENGTH, type NoDuplicatesView, type PlayerPublic } from "@/shared/types";

/** Shrinking bar. Keyed by round and stage, so the duration is captured once per countdown. */
function TimerBar({ msLeft }: { msLeft: number }) {
  const [duration] = useState(msLeft);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/15">
      <div className="timer-bar h-full bg-amber-400" style={{ animationDuration: `${duration}ms` }} />
    </div>
  );
}

function AnswerForm({ locked, onSubmit }: { locked: string | null; onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  if (locked !== null) {
    return (
      <p className="rounded-lg bg-emerald-600/20 px-3 py-3 text-center">
        Locked in: <strong>{locked}</strong>
      </p>
    );
  }
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit(text);
      }}
    >
      <input
        className="min-w-0 flex-1 rounded-lg border border-neutral-500 bg-transparent px-3 py-3 text-base"
        value={text}
        maxLength={ANSWER_MAX_LENGTH}
        onChange={(e) => setText(e.target.value)}
        placeholder="Your answer"
        autoComplete="off"
        autoFocus
      />
      <button className="rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white" type="submit">
        Lock in
      </button>
    </form>
  );
}

interface NoDuplicatesProps {
  view: NoDuplicatesView;
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  onSubmit: (text: string) => void;
  onBackToLobby: () => void;
}

export default function NoDuplicates({
  view,
  players,
  playerId,
  isLeader,
  onSubmit,
  onBackToLobby,
}: NoDuplicatesProps) {
  const name = (id: string): string => players.find((p) => p.playerId === id)?.nickname ?? "Left";
  const mine = view.reveal.find((r) => r.playerId === playerId);
  const verdict = {
    unique: "Nobody else said it! +100",
    duplicate: "Someone said the same. 0",
    invalid: "Not on the list. 0",
    blank: "No answer. 0",
  };

  if (view.stage === "results") {
    return (
      <section className="flex flex-col gap-2 rounded-xl border border-neutral-600 p-3">
        <h2 className="text-center text-lg font-bold">Final scores</h2>
        <ol className="flex flex-col gap-1">
          {view.scores.map((s, i) => (
            <li key={s.playerId} className="flex justify-between rounded-lg bg-white/10 px-3 py-2">
              <span>
                {i + 1}. {name(s.playerId)}
                {s.playerId === playerId ? " (you)" : ""}
              </span>
              <strong>{s.score}</strong>
            </li>
          ))}
        </ol>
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

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-neutral-600 p-3">
      <p className="text-center text-xs opacity-70">
        Round {view.round} of {view.totalRounds}
      </p>
      <h2 className="text-center text-xl font-bold">{view.prompt}</h2>
      <TimerBar key={`${view.round}-${view.stage}`} msLeft={view.msLeft} />
      {view.stage === "answering" ? (
        <AnswerForm key={view.round} locked={view.myAnswer} onSubmit={onSubmit} />
      ) : (
        <p className="rounded-lg bg-white/10 px-3 py-3 text-center font-semibold">
          {mine ? verdict[mine.outcome] : ""}
        </p>
      )}
    </section>
  );
}
