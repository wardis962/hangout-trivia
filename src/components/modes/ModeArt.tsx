// Drawings for the game picker: a poster and a small icon per game, starring the cushion from the lounge.
import { useT } from "@/lib/i18n";
import { RUN_FOR_IT } from "@/shared/arena";
import { THROUGH_THE_ROOF } from "@/shared/throughTheRoof";
import { WHERE_IN_JORDAN } from "@/shared/whereInJordan";
import { CREAM, Cushion, EMBER, INK, LEAF, LILAC, RUG, TEAM_A, TEAM_B } from "./artKit";
import { HowMuchIcon, HowMuchPoster } from "./howMuchArt";
import { JORDAN_LAND } from "./jordanMaps";
import { RoofIcon, RoofPoster } from "./roof/roofArt";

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
  const t = useT();
  return (
    <>
      <rect width={320} height={150} fill="#7d2b45" />
      <path d="M232 0h34l42 150H190Z" fill={EMBER} opacity={0.3} />
      <ellipse cx={249} cy={136} rx={52} ry={9} fill={EMBER} opacity={0.55} />
      <Says x={57} y={38} word={t("Dog")} taken />
      <Says x={137} y={38} word={t("Dog")} taken />
      <Says x={249} y={32} word={t("Yak!")} />
      <Cushion x={57} y={104} color="#a78bda" mood="glum" />
      <Cushion x={137} y={104} color={TEAM_A} mood="glum" />
      <Cushion x={249} y={100} color={EMBER} size={1.25} />
    </>
  );
}

const SKIN = { 1: "#d19a55", 2: "#dd8743", 3: "#e8643c" };

/** The potato itself, about 80 wide around 0,0. The hotter it is, the worse it takes it. */
export function Potato({ heat }: { heat: 1 | 2 | 3 }) {
  const eye = 6 + heat * 1.6;
  return (
    <>
      {heat === 3 && (
        <g className="hp-flames">
          <path d="M-42 26c-10-18 4-26 0-44 12 8 14 14 13 22 6-12 4-26 14-38 2 14 10 16 14 26 6-8 6-16 14-24 0 14 10 16 10 28 6-4 8-8 9-14 12 14 12 32 6 46Z" fill={RUG} />
          <path d="M-32 28c-6-12 4-18 2-30 10 8 10 12 11 18 6-8 6-18 12-26 2 12 8 14 12 22 6-6 6-10 10-16 2 12 8 12 10 20 4-2 6-4 7-8 6 8 6 14 2 22Z" fill={EMBER} />
        </g>
      )}
      <path d="M3-27C3-42 14-49 25-43" fill="none" stroke={CREAM} strokeWidth={4.5} strokeLinecap="round" />
      <g transform="translate(27 -42)">
        <path className="hp-spark" d="m0-14 3 9 9-5-5 9 9 3-9 3 5 9-9-5-3 9-3-9-9 5 5-9-9-3 9-3-5-9 9 5Z" fill={EMBER} stroke={RUG} strokeWidth={2} strokeLinejoin="round" />
        <circle r={3} fill={CREAM} />
      </g>
      <path d="M-38 5C-41-17-21-30 1-29 25-29 42-15 40 7 38 26 20 34-3 33-25 32-36 24-38 5Z" fill={SKIN[heat]} stroke="#7a4a1f" strokeWidth={3} strokeLinejoin="round" />
      <path d="M-28-8c4-9 12-13 21-14" fill="none" stroke={CREAM} strokeWidth={4} strokeLinecap="round" opacity={0.45} />
      <path d="M-29 14h4M28-11h4M22 23h4M-12 26h3" stroke="#7a4a1f" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      {[-13, 13].map((x) => (
        <g key={x}>
          <circle cx={x} cy={-3} r={eye} fill={CREAM} stroke={INK} strokeWidth={1.5} />
          <circle cx={x + (heat === 1 ? 2 : 0)} cy={heat === 1 ? -5 : -3} r={heat === 3 ? 2.4 : 3.6} fill={INK} />
          <path d={x < 0 ? `M${x - 7} ${-12 - heat * 1.5}l12-${2 + heat}` : `M${x + 7} ${-12 - heat * 1.5}l-12-${2 + heat}`} stroke={INK} strokeWidth={3} strokeLinecap="round" />
        </g>
      ))}
      {heat === 1 && <path d="M-7 15q7 5 14 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />}
      {heat === 2 && <path d="M-11 18q3.5-6 7 0t7 0 7 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />}
      {heat === 3 && (
        <>
          <ellipse cy={19} rx={9} ry={10} fill={INK} />
          <path d="M-6 24q6-5 12 0-2 5-6 5t-6-5Z" fill={TEAM_B} />
        </>
      )}
      {heat > 1 && <path d="M-34-26c-5 7-5 11 0 11s5-4 0-11ZM42-21c-5 7-5 11 0 11s5-4 0-11Z" fill="#8fd6f0" />}
    </>
  );
}

/** What is left of it, in the middle of the bang. */
export function BurntPotato() {
  return (
    <>
      <path d="m0-62 11 26 24-17-5 28 30-2-22 19 25 15-29 4 11 27-27-13-8 29-13-26-22 20 3-29-30 5 20-22-27-14 29-5-13-26 27 12Z" fill={RUG} />
      <path d="m0-46 9 19 17-12-3 20 22-1-16 14 18 11-21 3 7 19-19-9-6 21-9-19-16 14 2-21-21 4 14-16-19-10 21-4-9-19 19 9Z" fill={EMBER} />
      <path d="M-25 4C-27-11-14-20 1-20 17-19 28-9 27 5 25 18 13 23-2 22-16 22-24 16-25 4Z" fill="#4a3530" stroke={INK} strokeWidth={3} />
      <path d="m-14-6 8 8m0-8-8 8M6-6l8 8m0-8-8 8M-5 12q5-5 10 0" fill="none" stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
    </>
  );
}

/** Off it goes, to somebody who does not want it. */
function HotPotatoPoster() {
  return (
    <>
      <rect width={320} height={150} fill="#7c3320" />
      <path d="M0 150 160 60l160 90Z" fill={EMBER} opacity={0.2} />
      <path d="M84 60Q150-6 218 48" fill="none" stroke={CREAM} strokeWidth={4} strokeDasharray="2 10" strokeLinecap="round" opacity={0.6} />
      <Cushion x={56} y={98} color={LEAF} size={1.4} tilt={-7} />
      <Cushion x={268} y={100} color={LILAC} mood="scared" size={1.4} tilt={9} />
      <g transform="translate(160 78) rotate(-10) scale(1.12)">
        <Potato heat={3} />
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
  const t = useT();
  return (
    <>
      <rect width={320} height={150} fill="#4b3578" />
      <path d="M168 0h70l82 104V0Z" fill={LILAC} opacity={0.28} />
      <g transform="translate(52 82) rotate(-11)">
        <rect x={-34} y={-44} width={68} height={88} rx={10} fill={CREAM} />
        <text y={14} textAnchor="middle" fontSize={44} fontWeight={800} fill="#6a4fa0">{t("?")}</text>
      </g>
      <g transform="translate(152 84) rotate(10)">
        <rect x={-34} y={-44} width={68} height={88} rx={10} fill={CREAM} />
        <text y={14} textAnchor="middle" fontSize={44} fontWeight={800} fill="#6a4fa0">{t("?")}</text>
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
  "hot-potato": HotPotatoPoster,
  [RUN_FOR_IT]: RunForItPoster,
  [WHERE_IN_JORDAN]: WhereInJordanPoster,
  bluff: BluffPoster,
  "how-much": HowMuchPoster,
  [THROUGH_THE_ROOF]: RoofPoster,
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
  [THROUGH_THE_ROOF]: <RoofIcon />,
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
  "hot-potato": (
    <g transform="translate(22.5 28) scale(.56)">
      <Potato heat={2} />
    </g>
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
