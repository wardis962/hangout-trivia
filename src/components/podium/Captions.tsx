"use client";

import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import type { PodiumView, TeamId } from "@/shared/teamMatch";
import type { Cast } from "./cast";
import type { BeatName } from "./timeline";
import { Names, TEAM_NAME, TEAM_TEXT, points, winnersOf } from "./words";

/** Its place on the picture is the same in every language; only the text inside turns around. */
function Caption({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <div className="podium-caption">
      <div className="contents" dir={t.lang === "ar" ? "rtl" : "ltr"}>{children}</div>
    </div>
  );
}

/** Text at the bottom of the picture, like on television. On a wide screen it sits at the left. */
function LowerThird({ kicker, tone = "text-ember", main, sub, big = false }: { kicker: ReactNode; tone?: string; main: ReactNode; sub?: ReactNode; big?: boolean }) {
  return (
    <Caption>
      <p className={`anim-pop text-lg leading-tight font-extrabold ${tone} [text-shadow:0_2px_6px_rgb(0_0_0/0.9)]`}>{kicker}</p>
      <p
        className={`title-pop max-w-full text-cream ${big ? "anim-slam text-[clamp(1.9rem,11vmin,4.25rem)]" : "anim-pop text-[clamp(1.6rem,8.5vmin,3rem)]"} leading-[1.1] text-balance rtl:leading-[1.3] break-words`}
      >
        {main}
      </p>
      {sub && <div className="podium-badges anim-rise mt-1 flex flex-wrap gap-2">{sub}</div>}
    </Caption>
  );
}

const Badge = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full bg-night/80 px-3 py-1 text-sm font-extrabold text-ember">{children}</span>
);

/** What the host would say at this moment. Nothing once the card is out. */
export default function Captions({ beat, cast, view, game }: { beat: BeatName; cast: Cast; view: PodiumView; game: string }) {
  const t = useT();
  const winners = winnersOf(cast);
  const on = (place: "second" | "third") => cast.actors.filter((a) => a.role === place).map((a) => a.player);
  const team: TeamId = view.winner ?? "A";
  const loser: TeamId = team === "A" ? "B" : "A";

  if (beat === "intro") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center" dir={t.lang === "ar" ? "rtl" : "ltr"}>
        <p className="anim-rise text-lg font-extrabold text-cream/90 [text-shadow:0_2px_6px_rgb(0_0_0/0.9)]">{view.modeId === null ? t("The final result") : t("The results of")}</p>
        <p className="title-pop anim-slam text-[clamp(2.4rem,14vmin,5.5rem)] leading-none text-ember rtl:leading-tight">{game}</p>
      </div>
    );
  }
  if (beat === "third" || beat === "second") {
    const players = on(beat);
    return (
      <LowerThird
        kicker={beat === "third" ? t("3rd place") : t("2nd place")}
        tone={beat === "third" ? "text-[#ffab7a]" : "text-[#d5def5]"}
        main={<Names players={players} />}
        sub={<Badge>{points(t, players[0]?.score ?? 0)}</Badge>}
      />
    );
  }
  if (beat === "losers") {
    return (
      <LowerThird
        kicker={t("Well played")}
        tone="text-cream"
        main={<span className={TEAM_TEXT[loser]}>{t(TEAM_NAME[loser])}</span>}
        sub={<Badge>{t("What good sports!")}</Badge>}
      />
    );
  }
  if (beat === "drums") {
    return (
      <Caption>
        <p className="title-pop anim-rise text-[clamp(1.5rem,7.5vmin,2.75rem)] leading-tight text-balance text-cream">
          {cast.kind === "draw" ? t("And the winner is...") : cast.kind === "match" ? t("And the winning team is...") : winners.length === 1 && cast.actors.length === 1 ? t("Give it up for...") : t("And first place goes to...")}
        </p>
      </Caption>
    );
  }
  if (beat === "land") {
    if (cast.kind === "nobody") return <LowerThird kicker={t("And the winner is...")} main={t("Nobody!")} sub={<Badge>{t("Not a single point")}</Badge>} big />;
    if (cast.kind === "draw") return <LowerThird kicker={t("Nobody loses today")} main={t("It's a draw!")} sub={view.wins && <Badge><span dir="ltr">{view.wins.A} : {view.wins.B}</span></Badge>} big />;
    if (cast.kind === "match") {
      return (
        <LowerThird
          kicker={t("Winners of the match")}
          main={<span className={TEAM_TEXT[team]}>{t("{team}!", { team: t(TEAM_NAME[team]) })}</span>}
          sub={view.wins && <Badge><span dir="ltr">{view.wins[team]} : {view.wins[loser]}</span></Badge>}
          big
        />
      );
    }
    return (
      <LowerThird
        kicker={cast.actors.length === 1 ? t("The star of the show") : winners.length > 1 ? t("A tie for first place") : t("The winner")}
        main={<Names players={winners} />}
        sub={
          <>
            <Badge>{points(t, winners[0]?.score ?? 0)}</Badge>
            {[...new Set(winners.flatMap((w) => w.titles))].map((title) => <Badge key={title}>{t(title)}</Badge>)}
          </>
        }
        big
      />
    );
  }
  if (beat === "mvp") {
    const mvp = winners.find((p) => p.mvp);
    return mvp ? <LowerThird kicker={t("MVP of the match")} main={<Names players={[mvp]} />} sub={mvp.titles.map((title) => <Badge key={title}>{t(title)}</Badge>)} big /> : null;
  }
  return null;
}
