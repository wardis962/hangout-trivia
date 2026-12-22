const COLORS = ["#ffb347", "#e2475a", "#4cc38a", "#3bb4c9", "#ff7a9a", "#fff1dc"];

/** A one-off shower of confetti. Positions come from the index, so renders stay pure. */
export default function Confetti({ pieces = 60 }: { pieces?: number }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      {Array.from({ length: pieces }, (_, i) => {
        const r = (n: number): number => ((i * 9301 + n * 49297) % 233280) / 233280;
        return (
          <span
            key={i}
            className="confetti-piece absolute top-0 block rounded-sm"
            style={
              {
                left: `${r(1) * 100}%`,
                width: 6 + r(2) * 8,
                height: 10 + r(3) * 10,
                background: COLORS[i % COLORS.length],
                transform: "translateY(-10vh)",
                "--drift": `${(r(4) - 0.5) * 160}px`,
                "--spin": `${(r(5) - 0.5) * 1440}deg`,
                "--fall": `${2.2 + r(6) * 2}s`,
                "--delay": `${r(7) * 0.8}s`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
