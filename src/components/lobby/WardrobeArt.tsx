// Drawings for the wardrobe, matching the game picker: the poster backdrop, tab icons and one icon per item.
import type { CosmeticKind } from "@/shared/cosmetics";

const INK = "#1a1216";
const CREAM = "#fff1dc";
const EMBER = "#ffb347";
const RUG = "#e2475a";
const LEAF = "#4cc38a";
const GOLD = "#ffc62e";
const BROWN = "#4a2b18";
const VIOLET = "#6d5a92";

function Smile({ x = 24, y, size = 1 }: { x?: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <ellipse cx={-5} rx={2} ry={2.8} fill={INK} />
      <ellipse cx={5} rx={2} ry={2.8} fill={INK} />
      <path d="M-3.5 5q3.5 4.5 7 0Z" fill={INK} />
    </g>
  );
}

const BUDDIES: Record<string, (color: string) => React.ReactNode> = {
  // A falafel in its paper.
  ember: (c) => (
    <>
      <circle cx={24} cy={22} r={17} fill="#b9762f" />
      <path d="M11 13q5-8 13-8 9 0 14 8" stroke="#dca35a" strokeWidth={3} strokeLinecap="round" />
      <path d="m14 13 2-1m6-4 2 1m7 3 2 1m3 6 1 2M10 21l1-2" stroke="#fff0cf" strokeWidth={2.4} strokeLinecap="round" />
      <path d="m19 12 1 1m9-5 1 1" stroke="#6fbf52" strokeWidth={2.6} strokeLinecap="round" />
      <path d="m5 27 4.700 4 4.800-3 4.700 4 4.800-3 4.800 3 4.700-4 4.800 3 4.700-4-6 16q-1 3-4 3H15q-3 0-4-3Z" fill={c} />
      <Smile y={21} />
    </>
  ),
  // A coffee cup without a handle.
  mugsy: (c) => (
    <>
      <path d="M19 8q-3-3 0-6m9 6q-3-3 0-6" stroke={CREAM} strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
      <path d="M6 14h36q-1 16-9 27-1.500 3-5 3h-8q-3.500 0-5-3Q7 30 6 14Z" fill={c} />
      <ellipse cx={24} cy={14} rx={18} ry={4} fill="#4a2614" stroke={CREAM} strokeWidth={2.6} />
      <path d="m15 38 3-3 3 3 3-3 3 3 3-3 3 3" stroke={CREAM} strokeWidth={2} strokeLinejoin="round" />
      <Smile y={25} />
    </>
  ),
  // A woven cushion.
  puff: (c) => (
    <>
      <path d="M5 6q19 5 38 0-4 18 0 36-19-5-38 0 4-18 0-36Z" fill={c} />
      <path d="M6 11q18 4 36 0l-1 7q-17 3-34 0Zm1 19q17-3 34 0l1 7q-18-4-36 0Z" fill="#2b1c22" />
      <path d="m9 15 3-2 3 2-3 2Zm9 1 3-2 3 2-3 2Zm9 0 3-2 3 2-3 2Zm8-1 3-2 2 2-2 2ZM9 33l3-2 3 2-3 2Zm9-1 3-2 3 2-3 2Zm9 0 3-2 3 2-3 2Zm8 1 3-2 2 2-2 2Z" fill={CREAM} />
      {[[5, 6], [43, 6], [5, 42], [43, 42]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={3.6} fill={CREAM} />)}
      <Smile y={23} />
    </>
  ),
  // An olive tree in a pot.
  sprout: (c) => (
    <>
      <path d="M24 22V8" stroke="#8d6a4a" strokeWidth={4} strokeLinecap="round" />
      {[[-62, "#6f9a52"], [-34, "#a9c08a"], [-8, "#4f7d3f"], [18, "#a9c08a"], [42, "#6f9a52"], [66, "#4f7d3f"]].map(([turn, green]) => (
        <path key={turn} d="M24 20q-5-9 0-18 5 9 0 18Z" fill={String(green)} transform={`rotate(${turn} 24 20)`} />
      ))}
      <ellipse cx={12} cy={16} rx={3} ry={3.8} fill="#4a2f4f" />
      <ellipse cx={35} cy={17} rx={3} ry={3.8} fill="#a8bf4a" />
      <path d="M10 25h28l-3 16a4 4 0 0 1-4 3H17a4 4 0 0 1-4-3Z" fill={c} />
      <rect x={7} y={20} width={34} height={7} rx={3} fill={CREAM} />
      <Smile y={33} />
    </>
  ),
  // A lantern with a moon on top.
  glim: (c) => (
    <>
      <path d="M27 1a4 4 0 1 0 1 6 3.500 3.500 0 0 1-1-6Z" fill={GOLD} />
      <path d="M20 9h8l9 9H11Z" fill={c} stroke={c} strokeWidth={2} strokeLinejoin="round" />
      <path d="M11 20h26l-3 20H14Z" fill="#fff0c9" stroke={GOLD} strokeWidth={2.600} strokeLinejoin="round" />
      <path d="M9 19h30M14 41h20" stroke={GOLD} strokeWidth={4} strokeLinecap="round" />
      <path d="M13 24h22M14.500 36.500h19" stroke={c} strokeWidth={2.600} />
      <Smile y={29} size={0.85} />
      <circle cx={5} cy={32} r={2} fill="#fff2a8" />
      <circle cx={43} cy={28} r={2} fill="#fff2a8" />
    </>
  ),
  // A camel, head first.
  jamal: (c) => (
    <>
      <path d="M3 46q0-17 11-19 6-9 12 0 14 1 16 19Z" fill="#c98f4c" />
      <path d="M7 32q12-9 30 0l1 5q-16-6-32 0Z" fill={c} />
      <path d="M6 37q16-6 32 0" stroke={GOLD} strokeWidth={2.400} />
      <path d="M12 13 7 7q-1 7 4 10Zm24 0 5-6q1 7-4 10Z" fill="#c98f4c" />
      <rect x={11} y={5} width={26} height={29} rx={12} fill="#e2b574" />
      <path d="M17 7q2-6 7-5 5-1 7 5-7 3-14 0Z" fill="#8f5d2b" />
      <path d="M11.500 13q12.500 4 25 0" stroke="#a8323a" strokeWidth={2.800} />
      <ellipse cx={24} cy={27} rx={9.500} ry={6.500} fill="#f5dfb4" />
      <Smile y={20} />
      <circle cx={12} cy={16} r={2.200} fill={GOLD} />
      <circle cx={36} cy={16} r={2.200} fill={GOLD} />
    </>
  ),
  rollo: (c) => (
    <>
      <path d="M6 15 17 5h26L34 15Z" fill={c} stroke={CREAM} strokeWidth={2} strokeLinejoin="round" />
      <path d="M6 15 17 5h26L34 15Z" fill={CREAM} opacity={0.35} />
      <path d="M34 15 43 5v26l-9 12Z" fill={c} stroke={CREAM} strokeWidth={2} strokeLinejoin="round" />
      <path d="M34 15 43 5v26l-9 12Z" fill={INK} opacity={0.25} />
      <rect x={6} y={15} width={28} height={28} rx={2} fill={c} stroke={CREAM} strokeWidth={2} />
      <circle cx={24.5} cy={10} r={2.4} fill={CREAM} />
      <circle cx={38.5} cy={17} r={2} fill={CREAM} />
      <circle cx={38.5} cy={29} r={2} fill={CREAM} />
      <Smile x={20} y={27} />
    </>
  ),
  nashmi: (c) => (
    <>
      <path d="M10 46q1-9 14-9t14 9Z" fill="#fff" />
      <path d="M9 17q0-14 15-14t15 14l3 22q-5 3-9 1V20H15v20q-4 2-9-1Z" fill="#fffaf3" />
      <path d="M12 11l5-5m-7 11L25 3M20 13 31 5m-3 8 8-5M8 27l7-6M7 34l8-7M9 40l6-5M33 27l7-6M33 34l8-7M35 40l6-5" stroke="#c81e2e" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M14 19h20v8a10 11 0 0 1-20 0Z" fill="#d99f73" />
      <path d="M14 24q2 5 5 5.500 5-1.500 10 0 3-.5 5-5.500v4a10 11 0 0 1-20 0Z" fill={BROWN} />
      <Smile y={26} size={0.95} />
      <path d="M10 17q14-5 28 0M11 12.500q13-5 26 0" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />
      <circle cx={24} cy={43} r={2.4} fill={c} />
    </>
  ),
};

const HATS: Record<string, React.ReactNode> = {
  cap: (
    <>
      <path d="M7 32a16 17 0 0 1 32 0Z" fill={RUG} />
      <path d="M21 30h19c4 0 6 3 6 6H24c-2 0-3-3-3-6Z" fill="#8f2233" />
      <circle cx={23} cy={15} r={2.8} fill={CREAM} />
    </>
  ),
  cone: (
    <>
      <path d="M24 9 38 42H10Z" fill="#e0489b" stroke="#e0489b" strokeWidth={3} strokeLinejoin="round" />
      <path d="m18.5 24 11 3M14 34l21 4" stroke="#ffe08a" strokeWidth={3.5} strokeLinecap="round" />
      <circle cx={24} cy={8} r={5} fill="#6fe3ff" />
    </>
  ),
  tophat: (
    <>
      <path d="M12 8q12-4 24 0l-2 28H14Z" fill={VIOLET} />
      <path d="m13.4 27 .6 9h20l.6-9q-10 3-21.2 0Z" fill={RUG} />
      <rect x={20} y={27.5} width={8} height={7.5} rx={1} stroke={GOLD} strokeWidth={2.5} />
      <rect x={4} y={35} width={40} height={6} rx={3} fill={VIOLET} />
    </>
  ),
  crown: (
    <>
      <path d="m7 15 9 8 8-13 8 13 9-8-3 25H10Z" fill={GOLD} stroke={GOLD} strokeWidth={3} strokeLinejoin="round" />
      <path d="M10.5 37h27" stroke="#c97a00" strokeWidth={3} strokeLinecap="round" />
      <circle cx={7} cy={13} r={3} fill={CREAM} />
      <circle cx={24} cy={8} r={3} fill={CREAM} />
      <circle cx={41} cy={13} r={3} fill={CREAM} />
      <circle cx={24} cy={29} r={3} fill="#ff4d6d" />
      <circle cx={15.5} cy={30} r={2.4} fill="#4dd2ff" />
      <circle cx={32.5} cy={30} r={2.4} fill="#7dff8a" />
    </>
  ),
  // A coffee pot, pouring from the left.
  dallah: (
    <>
      <path d="M33 17c10-3 13 4 11 11s-6 9-10 9" stroke="#d98a1c" strokeWidth={4} strokeLinecap="round" />
      <path d="M17 21C9 19 7 14 3 13c1 9 5 15 13 17Z" fill="#e6a52a" />
      <path d="M17 17h16c-2 6 5 11 5 19 0 5-3 8-6 8H18c-3 0-6-3-6-8 0-8 7-13 5-19Z" fill={GOLD} />
      <path d="M16 17c1-6 5-8 9-8s8 2 9 8Z" fill="#e6a52a" />
      <path d="M25 9V5" stroke={GOLD} strokeWidth={3} strokeLinecap="round" />
      <circle cx={25} cy={4} r={2.5} fill="#fff3c4" />
      <path d="M14 33q11 4 23 0" stroke={RUG} strokeWidth={3} />
      <path d="M19 24c-2 4-3 6-3 9" stroke="#fff3c4" strokeWidth={2.500} strokeLinecap="round" />
    </>
  ),
  // Rice, meat and almonds on a tray.
  mansaf: (
    <>
      <path d="M8 30q4-15 16-15t16 15Z" fill="#fff6dc" />
      <path d="M14 23q1-7 7-7 5 1 4 6-5 4-11 1Zm13 3q0-6 6-6 5 2 3 7-5 2-9-1Z" fill="#9a5a33" />
      <path d="m20 15-3-8" stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
      <path d="m16 27 3 1m4-3 3 1m7 3 3-1M22 29l2 0" stroke="#e0a35a" strokeWidth={2.500} strokeLinecap="round" />
      <path d="m12 28 1-1m14-7 1-1m1 10 1-1" stroke={LEAF} strokeWidth={2.500} strokeLinecap="round" />
      <path d="M3 30h42q-2 10-12 10H15Q5 40 3 30Z" fill="#cfd8ee" />
      <path d="M3 30h42" stroke="#f4f7ff" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  // The Treasury, with candles in front.
  petra: (
    <>
      <path d="M4 42 6 22l6-7 3-8 9-4 9 4 3 8 6 7 2 20Z" fill="#a8483a" stroke="#a8483a" strokeWidth={2} strokeLinejoin="round" />
      <path d="M19 11.5 24 6l5 5.5v7H19ZM9.5 15l6-3v6.5h-6Zm29 0-6-3v6.5h6ZM10 26l14-7 14 7v3H10Z" fill="#f3b594" />
      <path d="M12 29v11m6-11v11m12-11v11m6-11v11" stroke="#f3b594" strokeWidth={3} />
      <path d="M21 31h6v9h-6Z" fill="#4a1a1c" />
      <circle cx={24} cy={5} r={2} fill={GOLD} />
      <rect x={3} y={39} width={42} height={6} rx={2} fill="#d9826a" />
      <path d="M9 34c2 2.5 2 5 0 5s-2-2.5 0-5Zm30 0c2 2.5 2 5 0 5s-2-2.5 0-5Zm-15 0c2 2.5 2 5 0 5s-2-2.5 0-5Z" fill="#ffe08a" />
    </>
  ),
};

const STAR = "m0-9 2.6 5.4 6 .8-4.4 4.1 1.1 5.9L0 4.4l-5.3 2.8 1.1-5.9-4.4-4.1 6-.8Z";

/** Seven points, like the star on the flag. */
const SEVEN = `M${Array.from({ length: 14 }, (_, i) => {
  const r = i % 2 ? 2.3 : 4.8;
  const a = (i / 14) * Math.PI * 2;
  return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
}).join("L")}Z`;

const FACES: Record<string, React.ReactNode> = {
  glasses: (
    <>
      <circle cx={16} cy={22} r={6.5} stroke={CREAM} strokeWidth={3} />
      <circle cx={32} cy={22} r={6.5} stroke={CREAM} strokeWidth={3} />
      <path d="M22 21h4" stroke={CREAM} strokeWidth={3} />
    </>
  ),
  moustache: <path d="M24 30c-3-4-8-3-9 1-1 2-4 2-6 0 1 7 11 9 15 3 4 6 14 4 15-3-2 2-5 2-6 0-1-4-6-5-9-1Z" fill={BROWN} />,
  starshades: (
    <>
      <path d="M20 21h8" stroke={GOLD} strokeWidth={3.5} />
      <path d={STAR} transform="translate(15 22)" fill="#ff4fa3" stroke={CREAM} strokeWidth={1.5} strokeLinejoin="round" />
      <path d={STAR} transform="translate(33 22)" fill="#ff4fa3" stroke={CREAM} strokeWidth={1.5} strokeLinejoin="round" />
    </>
  ),
  monocle: (
    <>
      <circle cx={31} cy={22} r={7} fill="#bfeaff" fillOpacity={0.4} stroke={GOLD} strokeWidth={3} />
      <path d="M37 26q4 8 0 16" stroke={GOLD} strokeWidth={2.5} strokeDasharray=".1 4" strokeLinecap="round" />
    </>
  ),
  nashama: (
    <>
      <path d="M22 20h4" stroke={GOLD} strokeWidth={3} />
      <rect x={7} y={15.5} width={16} height={13} rx={4.5} fill="#d3212f" />
      <path d={SEVEN} transform="translate(15 22)" fill="#fff" />
      <path d="M25 20q0-4.5 4.5-4.5h7q4.5 0 4.5 4.5Z" fill="#17131a" />
      <path d="M25 20h16v4.2H25Z" fill="#fff" />
      <path d="M25 24.2h16q0 4.3-4.5 4.3h-7q-4.5 0-4.5-4.3Z" fill="#0f8f4b" />
      <rect x={7} y={15.5} width={16} height={13} rx={4.5} stroke={GOLD} strokeWidth={2} />
      <rect x={25} y={15.5} width={16} height={13} rx={4.5} stroke={GOLD} strokeWidth={2} />
    </>
  ),
};

function Svg({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      {children}
    </svg>
  );
}

/** `color` is what the buddy is painted in, so the icons match the one on the poster. */
export function ItemIcon({ kind, id, color, className }: { kind: CosmeticKind; id: string; color: string; className?: string }) {
  if (kind === "character") return <Svg className={className}>{BUDDIES[id]?.(color)}</Svg>;
  if (kind === "face") {
    return (
      <Svg className={className}>
        <circle cx={24} cy={25} r={20} fill={color} />
        <g transform="translate(24 22) scale(1.6)">
          <ellipse cx={-5} rx={1.6} ry={2.3} fill={INK} />
          <ellipse cx={5} rx={1.6} ry={2.3} fill={INK} />
        </g>
        {id !== "moustache" && <path d="M19 33q5 6 10 0Z" fill={INK} />}
        {FACES[id]}
      </Svg>
    );
  }
  if (kind === "hat") {
    return (
      <Svg className={className}>
        {HATS[id] ?? <path d="M36.7 11.300A18 18 0 1 0 11.3 36.7 18 18 0 0 0 36.7 11.300ZM11.3 36.7 36.7 11.3" stroke="#cdb4a3" strokeWidth={4} />}
      </Svg>
    );
  }
  // A blob of paint.
  return (
    <Svg className={className}>
      <path d="M24 5c9-3 16 3 16 10 6 4 5 13-1 16 1 8-8 14-15 10-7 4-15-2-14-9-7-4-7-13 0-17C10 8 17 3 24 5Z" fill={color} />
      <path d="M16 16q3-4 8-4" stroke="#fff" strokeOpacity={0.6} strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}

const TABS: Record<CosmeticKind, React.ReactNode> = {
  character: BUDDIES.ember("#ff8a2b"),
  // A palette with every kind of paint on it.
  color: (
    <>
      <path d="M24 6C12 6 4 14 4 24.500S13 42 23 42c4 0 5-3 4-6s1-5 5-5h5c5 0 7-4 7-8C44 13 35 6 24 6Z" fill={CREAM} />
      <circle cx={14} cy={20} r={4} fill={RUG} />
      <circle cx={25} cy={14} r={4} fill={EMBER} />
      <circle cx={35} cy={20} r={4} fill={LEAF} />
      <circle cx={14} cy={31} r={4} fill="#4f7cff" />
    </>
  ),
  hat: HATS.tophat,
  face: (
    <>
      <path d="M4 17h40v4q-2 13-11 13t-9-10q0 10-9 10T4 21Z" fill={INK} stroke={CREAM} strokeWidth={3} strokeLinejoin="round" />
      <path d="m11 27 5-6m15 6 5-6" stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
};

export function TabIcon({ kind, className }: { kind: CosmeticKind; className?: string }) {
  return <Svg className={className}>{TABS[kind]}</Svg>;
}

export function CoinIcon({ className = "h-[1.1em] w-[1.1em]" }: { className?: string }) {
  return (
    <Svg className={`inline-block shrink-0 ${className}`}>
      <circle cx={24} cy={26} r={20} fill="#c9761f" />
      <circle cx={24} cy={22} r={20} fill={GOLD} />
      <path d={STAR} transform="translate(24 23) scale(1.35)" fill="#fff3c4" />
    </Svg>
  );
}

const WALLS: Record<CosmeticKind, string> = { character: "#8a4f1a", color: "#1f6f7d", hat: "#7d2b45", face: "#23604a" };

/** A dressing room: clothes on a rail on both sides, and a spotlight where the buddy stands. */
export function WardrobeBackdrop({ kind, className }: { kind: CosmeticKind; className?: string }) {
  return (
    <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect width={320} height={150} fill={WALLS[kind]} />
      <path d="M0 128h320v22H0Z" fill={INK} opacity={0.3} />
      <path d="M0 22h320" stroke={CREAM} strokeWidth={5} opacity={0.55} />
      <g opacity={0.8} strokeLinejoin="round" strokeWidth={3}>
        <path d="m22 38 12-6 12 6 9 12-9 6-2-4v38H24V52l-2 4-9-6Z" fill={RUG} stroke={RUG} />
        <path d="m72 38 12-6 12 6 6 60H66Z" fill={EMBER} stroke={EMBER} />
        <path d="m224 38 12-6 12 6 6 60h-36Z" fill="#3bb4c9" stroke="#3bb4c9" />
        <path d="m274 38 12-6 12 6 9 12-9 6-2-4v38h-20V52l-2 4-9-6Z" fill="#ff7a9a" stroke="#ff7a9a" />
      </g>
      <path d="M34 32v-6q0-5 4-5M84 32v-6q0-5 4-5M236 32v-6q0-5 4-5M286 32v-6q0-5 4-5" fill="none" stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
      <path d="M142 0h36l46 150H96Z" fill={EMBER} opacity={0.32} />
    </svg>
  );
}
