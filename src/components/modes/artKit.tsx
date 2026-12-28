// Colors and the lounge cushion, shared by all game drawings.

export const INK = "#1a1216";
export const CREAM = "#fff1dc";
export const EMBER = "#ffb347";
export const RUG = "#e2475a";
export const LEAF = "#4cc38a";
export const TEAM_A = "#3bb4c9";
export const TEAM_B = "#ff7a9a";
export const LILAC = "#b79cf0";

export type Mood = "happy" | "glum" | "scared";

const MOUTHS: Record<Mood, React.ReactNode> = {
  happy: <path d="M-5 4q5 7 10 0Z" fill={INK} />,
  glum: <path d="M-4 8q4-5 8 0" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />,
  scared: <ellipse cy={7} rx={3.4} ry={4.6} fill={INK} />,
};

export function Cushion({ x, y, color, mood = "happy", size = 1, tilt = 0 }: { x: number; y: number; color: string; mood?: Mood; size?: number; tilt?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${size})`}>
      <ellipse cx={-8} cy={21} rx={6} ry={4} fill={CREAM} />
      <ellipse cx={8} cy={21} rx={6} ry={4} fill={CREAM} />
      <path d="M-21-20Q0-14 21-20Q15 0 21 20Q0 15-21 20Q-15 0-21-20Z" fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />
      {[[-21, -20], [21, -20], [-21, 20], [21, 20]].map(([cx, cy]) => (
        <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={3.6} fill={CREAM} />
      ))}
      <ellipse cx={-6.5} cy={-3} rx={2.6} ry={mood === "scared" ? 4.6 : 3.6} fill={INK} />
      <ellipse cx={6.5} cy={-3} rx={2.6} ry={mood === "scared" ? 4.6 : 3.6} fill={INK} />
      {MOUTHS[mood]}
    </g>
  );
}
