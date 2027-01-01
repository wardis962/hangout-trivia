// The poster and icon of How Much? in the game picker: a ruler to stand on, and the spot everyone is looking for.
import { useT } from "@/lib/i18n";
import { CREAM, Cushion, EMBER, INK, LEAF, LILAC, TEAM_A } from "./artKit";

const WOOD = "#ffcf87";
const WOOD_DARK = "#c9761f";

function Guess({ x, y, text, width }: { x: number; y: number; text: string; width: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-width / 2}-13h${width}a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8H6L0 18l-6-7H${-width / 2}a8 8 0 0 1-8-8v-8a8 8 0 0 1 8-8Z`} fill={CREAM} />
      <text y={5.5} textAnchor="middle" fontSize={18} fontWeight={800} fill={INK}>
        {text}
      </text>
    </g>
  );
}

/** Drawn in a 320 x 150 box, cropped evenly when the space has another shape. */
export function HowMuchPoster() {
  const t = useT();
  return (
    <>
      <rect width={320} height={150} fill="#8a4a17" />
      <path d="M126 0h68l44 150H82Z" fill={EMBER} opacity={0.28} />
      <path d="M-10 112h340v44H-10Z" fill={WOOD} />
      <path d="M-10 109h340v5H-10Z" fill={WOOD_DARK} />
      {Array.from({ length: 21 }, (_, i) => (
        <path key={i} d={`M${i * 16} 114v${i % 5 === 0 ? 17 : 8}`} stroke="#7a4310" strokeWidth={i % 5 === 0 ? 4 : 2.5} strokeLinecap="round" />
      ))}
      <path d="M160 50v54" stroke={LEAF} strokeWidth={5} strokeDasharray="1 10" strokeLinecap="round" />
      <Cushion x={60} y={89} color={TEAM_A} mood="glum" size={0.88} tilt={-4} />
      <Cushion x={160} y={86} color={EMBER} size={1.02} />
      <Cushion x={262} y={89} color={LILAC} mood="scared" size={0.88} tilt={6} />
      <Guess x={60} y={50} text={t("{n}?", { n: "7" })} width={22} />
      <Guess x={258} y={50} text={t("{n}?", { n: "9,999" })} width={56} />
      <path d="m160 118 15 24h-30Z" fill={LEAF} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <g transform="translate(160 45)">
        <rect x={-31} y={-19} width={62} height={34} rx={11} fill={LEAF} />
        <path d="m-7 13h14l-7 9Z" fill={LEAF} />
        <text y={6.5} textAnchor="middle" fontSize={24} fontWeight={800} fill={INK}>
          130
        </text>
      </g>
    </>
  );
}

/** Drawn in a 48 x 48 box. */
export function HowMuchIcon() {
  return (
    <>
      <path d="M24 24 13 7a3 3 0 0 1 2.5-4.5h17A3 3 0 0 1 35 7Z" fill={LEAF} />
      <rect x={2} y={25} width={44} height={19} rx={4} fill={EMBER} />
      <path d="M10 26v7M17 26v5M24 26v10M31 26v5M38 26v7" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
    </>
  );
}
