// The poster and icon of Through the Roof! in the game picker: one went up, the others did not.
import { CREAM, Cushion, EMBER, INK, LILAC, RUG, TEAM_A } from "../artKit";

function Spring({ x, y, height }: { x: number; y: number; height: number }) {
  const step = height / 5;
  return (
    <path
      d={`M${x - 9} ${y}${Array.from({ length: 5 }, (_, i) => `L${x + (i % 2 ? -9 : 9)} ${y - step * (i + 1)}`).join("")}`}
      fill="none"
      stroke="#d5dae6"
      strokeWidth={4}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  );
}

/** Drawn in a 320 x 150 box, cropped evenly when the space has another shape. */
export function RoofPoster() {
  return (
    <>
      <rect width={320} height={150} fill="#3a2f7a" />
      <path d="M0 66q80-22 160-8t160-10v40H0Z" fill="#7a4d96" />
      {[[24, 20], [66, 36], [112, 14], [222, 24], [262, 46], [300, 16], [282, 74], [40, 60]].map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r={i % 3 ? 1.8 : 2.8} fill={CREAM} />
      ))}
      <circle cx={274} cy={30} r={15} fill="#ffe9b0" />
      <circle cx={280} cy={26} r={13} fill="#3a2f7a" />
      {/* The room below, and what is left of its ceiling. */}
      <path d="M0 98h320v60H0Z" fill="#5f7d74" />
      {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${12 + i * 24} 98v60`} stroke="#6f9086" strokeWidth={8} />)}
      <path d="M0 86h118l10 7-8 8H0ZM320 86H204l-12 8 9 7h119Z" fill="#e3d2b0" />
      <path d="M0 98h122l-2 4H0ZM320 98H202l-1 4h119Z" fill="#a8946c" />
      {[[128, 66, -24], [190, 60, 30], [142, 84, 50], [205, 78, -12], [116, 44, 12]].map(([x, y, tilt]) => (
        <rect key={x} x={x - 8} y={y - 4} width={16} height={8} rx={1.5} fill="#e3d2b0" transform={`rotate(${tilt} ${x} ${y})`} />
      ))}
      <path d="M140 122 150 44h22l10 78Z" fill={EMBER} opacity={0.35} />
      <Cushion x={161} y={30} color={EMBER} size={1.08} tilt={-10} />
      <Spring x={161} y={148} height={30} />
      <rect x={138} y={110} width={46} height={10} rx={5} fill={RUG} />
      <Cushion x={62} y={124} color={TEAM_A} mood="glum" size={0.82} tilt={-5} />
      <Cushion x={258} y={124} color={LILAC} mood="scared" size={0.82} tilt={6} />
    </>
  );
}

/** Drawn in a 48 x 48 box. */
export function RoofIcon() {
  return (
    <>
      <path d="M2 27h13l4-4 3 4M46 27H33l-4-4-3 4" fill="none" stroke={CREAM} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      <path d="M24 2 35 16h-6.500v9h-9v-9H13Z" fill={EMBER} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <path d="m16 45 16-4-16-3.500 16-4" fill="none" stroke={RUG} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
    </>
  );
}
