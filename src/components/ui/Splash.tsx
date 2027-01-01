const TONES = {
  ember: "text-ember",
  good: "text-leaf",
  bad: "text-rug",
  teamA: "text-team-a",
  teamB: "text-team-b",
} as const;

export type SplashTone = keyof typeof TONES;

/**
 * Big announcement that zooms in over everything and fades away on its own.
 * Give it a key per event: it plays once when mounted.
 */
export default function Splash({
  text,
  sub,
  tone,
  clear = false,
  delay = 0,
}: {
  text: string;
  sub?: string;
  tone: SplashTone;
  /** Leaves the view behind it undimmed, for moments when people need to see the floor. */
  clear?: boolean;
  /** Seconds to wait first. */
  delay?: number;
}) {
  const wait = { animationDelay: `${delay}s` };
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[42dvh] bottom-0 z-50 flex items-center justify-center px-4" aria-hidden>
      {/* Dims what is behind, so the words read over any panel. */}
      {!clear && (
        <div
          className="splash-backdrop absolute inset-0 bg-[radial-gradient(closest-side,rgb(26_18_22/0.85),rgb(26_18_22/0.55)_60%,transparent)]"
          style={wait}
        />
      )}
      <div className="splash-text relative text-center" style={wait}>
        <p className={`title-pop font-display text-6xl leading-none rtl:leading-tight sm:text-7xl ${TONES[tone]}`}>{text}</p>
        {sub && <p className="title-pop mt-2 text-2xl text-cream">{sub}</p>}
      </div>
    </div>
  );
}
