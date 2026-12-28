"use client";

import type { PlayerPublic } from "@/shared/types";
import Confetti from "@/components/ui/Confetti";

const MEDALS = ["🥇", "🥈", "🥉"];

interface FinalScoresProps {
  /** Best first. */
  scores: { playerId: string; score: number }[];
  players: PlayerPublic[];
  playerId: string;
  isLeader: boolean;
  onBackToLobby: () => void;
}

/** The end of a game: everyone's points, confetti for the winner, and the way back for the leader. */
export default function FinalScores({ scores, players, playerId, isLeader, onBackToLobby }: FinalScoresProps) {
  const best = scores[0]?.score ?? 0;
  const iWon = best > 0 && scores.some((s) => s.playerId === playerId && s.score === best);
  return (
    <>
      {iWon && <Confetti />}
      <section className="card anim-rise z-20 mx-3 flex max-h-[62dvh] flex-col gap-3 overflow-y-auto p-4">
        <h2 className="title-pop text-center text-4xl text-ember">Final scores</h2>
        <ol className="flex flex-col gap-1.5">
          {scores.map((s, i) => {
            // The same score is the same place.
            const place = scores.findIndex((other) => other.score === s.score);
            return (
              <li
                key={s.playerId}
                className={`anim-rise flex items-center gap-2 rounded-2xl px-3 py-2 font-extrabold ${
                  place === 0 ? "bg-ember/20 text-lg ring-2 ring-ember" : "bg-black/25"
                }`}
                style={{ animationDelay: `${(scores.length - i) * 120}ms` }}
              >
                <span className="w-7 text-center">{MEDALS[place] ?? place + 1}</span>
                <span dir="auto" className="flex-1 truncate">
                  {players.find((p) => p.playerId === s.playerId)?.nickname ?? "Left"}
                  {s.playerId === playerId ? " (you)" : ""}
                </span>
                <span className="text-ember">{s.score}</span>
              </li>
            );
          })}
        </ol>
        {isLeader ? (
          <button className="btn btn-lg w-full" onClick={onBackToLobby}>
            Back to the lounge
          </button>
        ) : (
          <p className="text-center text-sm font-bold text-muted">Waiting for the leader...</p>
        )}
      </section>
    </>
  );
}
