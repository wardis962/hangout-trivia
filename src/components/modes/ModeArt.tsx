// Drawings for the game picker: a poster and a small icon per game, starring the cushion from the lounge.
import { RUN_FOR_IT } from "@/shared/arena";
import { WHERE_IN_JORDAN } from "@/shared/whereInJordan";
import { CREAM, Cushion, EMBER, INK, LEAF, LILAC, RUG, TEAM_A, TEAM_B } from "./artKit";
import { HowMuchIcon, HowMuchPoster } from "./howMuchArt";
import { JORDAN_LAND } from "./jordanMaps";

function Says({ x, y, word, taken = false }: { x: number; y: number; word: string; taken?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-22-15h44a9 9 0 0 1 9 9v10a9 9 0 0 1-9 9H6L0 21l-6-8h-16a9 9 0 0 1-9-9V-6a9 9 0 0 1 9-9Z" fill={taken ? "#d9b9b4" : CREAM} />
      <text y={6} textAnchor="middle" fontSize={20} fontWeight={800} fill={INK} opacity={taken ? 0.6 : 1}>
        {word}
      </text>
      {taken && <path d="m-25 7 50-15" stroke={RUG} strokeWidth={5} strokeLinecap="round" />}
    </g>
  );
}

/** Two said the same thing. The third did not. */
function NoDuplicatesPoster() {
  return (
    <>
      <rect width={320} height={150} fill="#7d2b45" />
      <path d="M232 0h34l42 150H190Z" fill={EMBER} opacity={0.3} />
      <ellipse cx={249} cy={136} rx={52} ry={9} fill={EMBER} opacity={0.55} />
      <Says x={57} y={38} word="Dog" taken />
      <Says x={137} y={38} word="Dog" taken />
      <Says x={249} y={32} word="Yak!" />
      <Cushion x={57} y={104} color="#a78bda" mood="glum" />
      <Cushion x={137} y={104} color={TEAM_A} mood="glum" />
      <Cushion x={249} y={100} color={EMBER} size={1.25} />
    </>
  );
}

/** Two teams, one clock. */
function ThirtySecondsPoster() {
  return (
    <>
      <rect width={320} height={150} fill="#1f6f7d" />
      <path d="M186 0h134v150H134Z" fill="#a63a57" />
      <Cushion x={38} y={106} color={TEAM_A} size={0.95} tilt={-5} />
      <Cushion x={84} y={98} color="#7fd6e4" size={1.1} tilt={5} />
      <Cushion x={236} y={98} color="#ffb0c3" mood="scared" size={1.1} tilt={-5} />
      <Cushion x={283} y={106} color={TEAM_B} size={0.95} tilt={5} />
      <g transform="translate(160 80)">
        <path d="M0-52v-10M-10-64h20M36-40l7-7" stroke={CREAM} strokeWidth={8} strokeLinecap="round" />
        <circle r={49} fill={INK} />
        <circle r={43} fill={CREAM} />
        <path d="M0 0V-36A36 36 0 0 1 31.2 18Z" fill={EMBER} />
        <path d="M0-36v5M36 0h-5M0 36v-5M-36 0h5" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <path className="anim-sweep" d="M0 6V-28" stroke={RUG} strokeWidth={6} strokeLinecap="round" />
        <circle r={6} fill={INK} />
      </g>
    </>
  );
}

function Tile({ x, y, color, side, tilt = 0 }: { x: number; y: number; color: string; side: string; tilt?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <path d="M-52 0 0 26 52 0v13L0 39-52 13Z" fill={side} />
      <path d="M0-26 52 0 0 26-52 0Z" fill={color} />
    </g>
  );
}

/** One floor holds, the others are on their way down. */
function RunForItPoster() {
  return (
    <>
      <rect width={320} height={150} fill="#23475c" />
      <path d="M0 150 90 88l70 30 80-34 80 40v26Z" fill="#173242" />
      <Tile x={236} y={64} color="#ffcf87" side="#c9761f" tilt={9} />
      <Tile x={172} y={121} color={TEAM_B} side="#a63a57" tilt={-13} />
      <path d="m214 74 14-10 8 7 15-12" fill="none" stroke="#7a4310" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      <path d="M279 96v26M296 88v20M262 104v14" stroke={CREAM} strokeWidth={4} strokeLinecap="round" opacity={0.45} />
      <Tile x={94} y={92} color={LEAF} side="#2a7f56" />
      <Cushion x={94} y={62} color={EMBER} size={1.15} tilt={-4} />
      <Cushion x={279} y={66} color="#a78bda" mood="scared" size={0.95} tilt={24} />
      <path d="M22 30h26M12 46h24M26 62h18" stroke={CREAM} strokeWidth={4} strokeLinecap="round" opacity={0.45} />
    </>
  );
}

/** Someone landed on the spot, someone else is out in the desert. */
function WhereInJordanPoster() {
  return (
    <>
      <rect width={320} height={150} fill="#2a5d73" />
      <path d={JORDAN_LAND} transform="translate(78 -14) scale(.165)" fill="#f0cf94" stroke="#a8713a" strokeWidth={22} strokeLinejoin="round" />
      <path d="M119 96Q160 40 206 62" fill="none" stroke={RUG} strokeWidth={4} strokeDasharray="2 9" strokeLinecap="round" />
      <path d="M119 118c-9-12-13-17-13-24a13 13 0 0 1 26 0c0 7-4 12-13 24Z" fill={RUG} />
      <circle cx={119} cy={94} r={5} fill={CREAM} />
      <Cushion x={78} y={88} color={EMBER} size={1.05} tilt={-6} />
      <Cushion x={222} y={62} color={TEAM_A} mood="glum" size={0.9} tilt={6} />
      <g transform="translate(275 40) rotate(9)">
        <rect x={-27} y={-24} width={54} height={56} rx={4} fill={CREAM} />
        <rect x={-21} y={-18} width={42} height={36} fill="#74b4d6" />
        <path d="M-21 18V6l12-12L3 6l8-7 10 10v9Z" fill="#c4683f" />
      </g>
    </>
  );
}

/** Three answers, one of them true, and someone whose nose gives them away. */
function BluffPoster() {
  return (
    <>
      <rect width={320} height={150} fill="#4b3578" />
      <path d="M168 0h70l82 104V0Z" fill={LILAC} opacity={0.28} />
      <g transform="translate(52 82) rotate(-11)">
        <rect x={-34} y={-44} width={68} height={88} rx={10} fill={CREAM} />
        <text y={14} textAnchor="middle" fontSize={44} fontWeight={800} fill="#6a4fa0">?</text>
      </g>
      <g transform="translate(152 84) rotate(10)">
        <rect x={-34} y={-44} width={68} height={88} rx={10} fill={CREAM} />
        <text y={14} textAnchor="middle" fontSize={44} fontWeight={800} fill="#6a4fa0">?</text>
      </g>
      <g transform="translate(102 70)">
        <rect x={-37} y={-48} width={74} height={96} rx={11} fill={LEAF} stroke="#4b3578" strokeWidth={5} />
        <path d="m-17 0 12 13L19-13" fill="none" stroke={CREAM} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <Cushion x={268} y={84} color={EMBER} size={1.65} tilt={5} />
      <path d="m266 84-62-13" stroke="#e08a2c" strokeWidth={11} strokeLinecap="round" />
      <path d="M207 58c-6-4-5-11 1-13 5 3 5 9-1 13Z" fill={LEAF} />
      <path d="M205 68q-2-6 2-11" fill="none" stroke="#2a7f56" strokeWidth={3} strokeLinecap="round" />
    </>
  );
}

const POSTERS: Record<string, () => React.ReactNode> = {
  "no-duplicates": NoDuplicatesPoster,
  "thirty-seconds": ThirtySecondsPoster,
  [RUN_FOR_IT]: RunForItPoster,
  [WHERE_IN_JORDAN]: WhereInJordanPoster,
  bluff: BluffPoster,
  "how-much": HowMuchPoster,
};

export function ModePoster({ modeId, className }: { modeId: string; className?: string }) {
  const Scene = POSTERS[modeId];
  return (
    <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      {Scene ? <Scene /> : <Cushion x={160} y={76} color={EMBER} size={1.8} />}
    </svg>
  );
}

const ICONS: Record<string, React.ReactNode> = {
  "how-much": <HowMuchIcon />,
  // A mask with a very long nose.
  bluff: (
    <>
      <path d="M12 9c9-4 19-4 27 0 3 14-2 28-13 32C15 37 9 23 12 9Z" fill={LILAC} />
      <path d="M26 24 4 19c-3 0-3 6 0 6l22 3Z" fill={EMBER} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M17 18q3-4 6 0M29 18q3-4 6 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <path d="M21 32q6 5 11-1" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  // A folded map with a pin in it.
  [WHERE_IN_JORDAN]: (
    <>
      <path d="m4 20 13-5 14 5 13-5v23l-13 5-14-5-13 5Z" fill="#f0cf94" />
      <path d="M17 15v23l14 5V20Z" fill="#d9a860" />
      <path d="M24 34c-8-10-11-14-11-20a11 11 0 0 1 22 0c0 6-3 10-11 20Z" fill={RUG} stroke={INK} strokeWidth={2.5} />
      <circle cx={24} cy={14} r={4.5} fill={CREAM} />
    </>
  ),
  // Two bubbles saying the same, struck out.
  "no-duplicates": (
    <>
      <path d="M8 7h18a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H15l-6 6v-6H8a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5Z" fill={TEAM_B} />
      <path d="M22 18h18a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-1v6l-6-6H22a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5Z" fill={CREAM} stroke={INK} strokeWidth={2.5} />
      <path d="m25 31.5 12-9m-12 0 12 9" stroke={RUG} strokeWidth={4.5} strokeLinecap="round" />
    </>
  ),
  "thirty-seconds": (
    <>
      <path d="M24 9V4M19 4h10M38 13l3-3" stroke={CREAM} strokeWidth={4.5} strokeLinecap="round" />
      <circle cx={24} cy={27} r={17} fill={CREAM} />
      <path d="M24 27V14a13 13 0 0 1 11.3 19.5Z" fill={TEAM_A} />
      <path d="M24 28V17" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  // A floor tile splitting under someone's feet.
  [RUN_FOR_IT]: (
    <>
      <path d="M3 33 20 25l3 7-5 4 4 7Z" fill={LEAF} />
      <path d="m27 25 18 8-17 10-4-7 6-4Z" fill={LEAF} />
      <g transform="translate(24 15) scale(.56)">
        <path d="M-21-20Q0-14 21-20Q15 0 21 20Q0 15-21 20Q-15 0-21-20Z" fill={EMBER} stroke={EMBER} strokeWidth={5} strokeLinejoin="round" />
        <ellipse cx={-7} cy={-4} rx={3.4} ry={5} fill={INK} />
        <ellipse cx={7} cy={-4} rx={3.4} ry={5} fill={INK} />
        <ellipse cy={9} rx={4} ry={5} fill={INK} />
      </g>
    </>
  ),
};

export function ModeIcon({ modeId, className }: { modeId: string; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      {ICONS[modeId] ?? <circle cx={24} cy={24} r={16} fill={EMBER} />}
    </svg>
  );
}
