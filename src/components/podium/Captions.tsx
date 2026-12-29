"use client";

import type { ReactNode } from "react";
import type { PodiumView, TeamId } from "@/shared/teamMatch";
import type { Cast } from "./cast";
import type { BeatName } from "./timeline";
import { Names, TEAM_TEXT, points, winnersOf } from "./words";

/** Text at the bottom of the picture, like on television. On a wide screen it sits at the left. */
function LowerThird({ kicker, tone = "text-ember", main, sub, big = false }: { kicker: ReactNode; tone?: string; main: ReactNode; sub?: ReactNode; big?: boolean }) {
  return (
    <div className="podium-caption">
      <p className={`anim-pop text-lg leading-tight font-extrabold ${tone} [text-shadow:0_2px_6px_rgb(0_0_0/0.9)]`}>{kicker}</p>
      <p
        className={`title-pop max-w-full text-cream ${big ? "anim-slam text-[clamp(1.9rem,11vmin,4.25rem)]" : "anim-pop text-[clamp(1.6rem,8.5vmin,3rem)]"} leading-[1.1] text-balance break-words`}
      >
        {main}
      </p>
      {sub && <div className="podium-badges anim-rise mt-1 flex flex-wrap gap-2">{sub}</div>}
    </div>
  );
}

const Badge = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full bg-night/80 px-3 py-1 text-sm font-extrabold text-ember">{children}</span>
);

/** What the host would say at this moment. Nothing once the card is out. */
export default function Captions({ beat, cast, view, game }: { beat: BeatName; cast: Cast; view: PodiumView; game: string }) {
  const winners = winnersOf(cast);
  const on = (place: "second" | "third") => cast.actors.filter((a) => a.role === place).map((a) => a.player);
  const team: TeamId = view.winner ?? "A";
  const loser: TeamId = team === "A" ? "B" : "A";

  if (beat === "intro") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center">
        <p className="anim-rise text-lg font-extrabold text-cream/90 [text-shadow:0_2px_6px_rgb(0_0_0/0.9)]">{view.modeId === null ? "The final result" : "The results of"}</p>
        <p className="title-pop anim-slam text-[clamp(2.4rem,14vmin,5.5rem)] leading-none text-ember">{game}</p>
      </div>
    );
  }
  if (beat === "third" || beat === "second") {
    const players = on(beat);
    return (
      <LowerThird
        kicker={beat === "third" ? "3rd place" : "2nd place"}
        tone={beat === "third" ? "text-[#ffab7a]" : "text-[#d5def5]"}
        main={<Names players={players} />}
        sub={<Badge>{points(players[0]?.score ?? 0)}</Badge>}
      />
    );
  }
  if (beat === "losers") {
    return (
      <LowerThird
        kicker="Well played"
        tone="text-cream"
        main={<span className={TEAM_TEXT[loser]}>Team {loser}</span>}
        sub={<Badge>What good sports!</Badge>}
      />
    );
  }
  if (beat === "drums") {
    return (
      <div className="podium-caption">
        <p className="title-pop anim-rise text-[clamp(1.5rem,7.5vmin,2.75rem)] leading-tight text-balance text-cream">
          {cast.kind === "draw" ? "And the winner is..." : cast.kind === "match" ? "And the winning team is..." : winners.length === 1 && cast.actors.length === 1 ? "Give it up for..." : "And first place goes to..."}
        </p>
      </div>
    );
  }
  if (beat === "land") {
    if (cast.kind === "nobody") return <LowerThird kicker="And the winner is..." main="Nobody!" sub={<Badge>Not a single point</Badge>} big />;
    if (cast.kind === "draw") return <LowerThird kicker="Nobody loses today" main="It's a draw!" sub={view.wins && <Badge>{view.wins.A} : {view.wins.B}</Badge>} big />;
    if (cast.kind === "match") {
      return (
        <LowerThird
          kicker="Winners of the match"
          main={<span className={TEAM_TEXT[team]}>Team {team}!</span>}
          sub={view.wins && <Badge>{view.wins[team]} : {view.wins[loser]}</Badge>}
          big
        />
      );
    }
    return (
      <LowerThird
        kicker={cast.actors.length === 1 ? "The star of the show" : winners.length > 1 ? "A tie for first place" : "The winner"}
        main={<Names players={winners} />}
        sub={
          <>
            <Badge>{points(winners[0]?.score ?? 0)}</Badge>
            {[...new Set(winners.flatMap((w) => w.titles))].map((title) => <Badge key={title}>{title}</Badge>)}
          </>
        }
        big
      />
    );
  }
  if (beat === "mvp") {
    const mvp = winners.find((p) => p.mvp);
    return mvp ? <LowerThird kicker="MVP of the match" main={<Names players={[mvp]} />} sub={mvp.titles.map((title) => <Badge key={title}>{title}</Badge>)} big /> : null;
  }
  return null;
}
