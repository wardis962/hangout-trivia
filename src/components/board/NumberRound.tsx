"use client";

import type { NumberRoundView } from "@/shared/board";
import { formatNumber, parseGuess, withUnit } from "@/shared/howMuch";
import { otherTeam } from "@/shared/teamMatch";
import { AnswerField, Handover, LOOK, Mascot, TeamName, Verdict, type RoundProps } from "./shared";

/** Both guesses are on the line for this long before the real number lands. Matches the drumroll. */
const SUSPENSE_MS = 1_300;
const later = (ms: number): React.CSSProperties => ({ animationDelay: `${ms}ms` });

/** Team A stands above the line and team B hangs below it, so they never cover each other. */
function Line({ view, teams, answer }: Pick<RoundProps<NumberRoundView>, "view" | "teams"> & { answer: number }) {
  const values = [answer, ...view.guesses.map((g) => g.value)];
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  const at = (value: number): string => `${span === 0 ? 50 : 14 + ((value - low) / span) * 72}%`;
  return (
    <div className="relative mx-auto h-full max-h-[22rem] w-full max-w-6xl">
      <div className="absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 rounded-full border-[3px] border-[#6b4226] bg-[repeating-linear-gradient(90deg,#e8c48c_0_2.8rem,#b98252_2.8rem_3rem)]" />
      {view.guesses.map((g) => (
        <div key={g.team} className={`bd-walk absolute flex -translate-x-1/2 items-center ${g.team === "A" ? "bottom-[calc(50%+0.9rem)] flex-col" : "top-[calc(50%+0.9rem)] flex-col-reverse"}`} style={{ left: at(g.value) }}>
          <span className={`rounded-xl px-3 text-2xl font-extrabold whitespace-nowrap text-night ${LOOK[g.team].bg}`}>{formatNumber(g.value, view.unit)}</span>
          <span className={view.result?.winner === g.team ? "bd-cheer" : ""} style={later(SUSPENSE_MS)}>
            <Mascot team={g.team} teams={teams} className="h-20 w-20 [@media(max-height:480px)]:h-10 [@media(max-height:480px)]:w-10" />
          </span>
        </div>
      ))}
      <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: at(answer) }}>
        <span className="anim-slam block h-16 w-3 rounded-full border-[3px] border-night bg-leaf" style={later(SUSPENSE_MS)} />
      </div>
    </div>
  );
}

export default function NumberRound({ view, teams, act }: RoundProps<NumberRoundView>) {
  const { stage, team, unit, answer } = view;
  const first = view.done.length === 0;
  return (
    <>
      <h2 className="anim-pop shrink-0 px-2 text-center text-[clamp(1.5rem,5.6vh,3.8rem)] leading-tight font-extrabold text-balance">{view.prompt}</h2>
      {answer ? (
        <>
          <p className="anim-slam title-pop shrink-0 text-center text-[clamp(2.4rem,10vh,6.5rem)] leading-none text-leaf" style={later(SUSPENSE_MS)}>{withUnit(answer.value, unit)}</p>
          <div className="flex min-h-0 flex-1 items-center">
            <Line view={view} teams={teams} answer={answer.value} />
          </div>
          <p className="anim-rise shrink-0 text-center text-xl leading-snug font-bold text-balance text-cream/90" style={later(SUSPENSE_MS + 200)}>
            {answer.fact}{" "}
            <a href={answer.source} target="_blank" rel="noreferrer" className="text-sm font-normal text-muted underline">{new URL(answer.source).hostname.replace(/^(www|en)\./, "")}</a>
          </p>
        </>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
          {stage === "guess" && <Mascot team={team} teams={teams} className="anim-bob h-[min(11rem,24vh)] w-auto" />}
          {stage === "guess" && (
            <>
              <p className="text-center text-2xl font-extrabold">
                <TeamName team={team} teams={teams} />, type your number.
                {first && <span className="block text-lg font-bold text-muted"><bdi>{teams[otherTeam(team)].name}</bdi>, no peeking!</span>}
              </p>
              <AnswerField
                key={team}
                resetKey={team}
                team={team}
                placeholder="?"
                numbers
                secret={first}
                msLeft={view.msLeft}
                button="Lock it in"
                valid={(text) => parseGuess(text) !== null}
                preview={(text) => {
                  const value = parseGuess(text);
                  return value !== null ? <>Your guess: <strong className="text-cream">{withUnit(value, unit)}</strong></> : text.trim() ? "Type one number, zero or more" : unit ? `In ${unit}` : "A year";
                }}
                onSubmit={(text) => act({ kind: "say", text })}
              />
            </>
          )}
          {stage === "handover" && <Handover team={team} teams={teams} act={act} hidden={`${teams[otherTeam(team)].name} locked in. Their number is hidden.`} />}
        </div>
      )}
      {view.result && <Verdict result={view.result} teams={teams} act={act} delay={SUSPENSE_MS + 300} />}
    </>
  );
}
