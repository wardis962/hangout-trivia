// The name, طشة (a night out with friends), drawn by hand on the letters of the game font. The three dots
// of the ش are three buddies, and the last letter laughs: its two dots are the eyes.

const INK = "#1a1216";
/** The letters without their dots, as outlines, so the logo looks the same before the font loads. */
const LETTERS =
  "M352 -181L403 -106Q383 -82 344.5 -62.5Q306 -43 241 -43Q141 -43 89 -92.5Q37 -142 37 -225Q37 -290 65 -331.5Q93 -373 143 -400Q193 -427 259 -447L354 -476L354 -326L269 -302Q227 -290 211.5 -274.5Q196 -259 196 -236Q196 -214 213 -203.5Q230 -193 259 -193Q287 -193 311.5 -205Q336 -217 336 -235L327 -171L327 -486Q327 -549 412 -549Q435 -549 456 -546Q477 -543 487 -540L487 -231Q487 -197 500 -184Q513 -171 530 -171L547 -171L547 0L523 0Q453 0 405.5 -43.5Q358 -87 352 -181ZM547 0L547 -171Q557 -155 562 -134Q567 -113 567 -86Q567 -59 562 -37Q557 -15 547 0ZM945 -131L971 -134Q971 -101 957 -70.5Q943 -40 911 -20Q879 0 826 0Q755 0 717.5 -40Q680 -80 678 -135L696 -134Q698 -80 660 -40Q622 0 545 0L531 0L531 -171L542 -171Q567 -171 589 -184Q611 -197 612 -243L616 -366Q631 -371 647 -374.5Q663 -378 685 -378Q714 -378 737 -363Q760 -348 762 -308L766 -234Q768 -200 782.5 -185.5Q797 -171 822 -171Q847 -171 861 -186Q875 -201 876 -239L880 -342Q895 -345 912 -347.5Q929 -350 951 -350Q980 -350 1001.5 -340Q1023 -330 1024 -294L1026 -238Q1028 -205 1041 -187.5Q1054 -170 1082 -170Q1108 -170 1121 -185Q1134 -200 1135 -234L1139 -366Q1154 -371 1170 -374.5Q1186 -378 1208 -378Q1237 -378 1260 -363Q1283 -348 1285 -308L1289 -239Q1291 -197 1313.5 -184Q1336 -171 1364 -171L1376 -171L1376 0L1359 0Q1282 0 1242.5 -38.5Q1203 -77 1201 -132L1216 -134Q1216 -73 1183.5 -36Q1151 1 1084 1Q1015 1 982 -33.5Q949 -68 945 -131ZM1376 0L1376 -171Q1386 -155 1391 -134Q1396 -113 1396 -86Q1396 -59 1391 -37Q1386 -15 1376 0ZM1692 -160Q1779 -160 1819 -178Q1859 -196 1859 -227Q1859 -258 1836 -277Q1813 -296 1775 -296Q1753 -296 1728.5 -288.5Q1704 -281 1680.5 -263Q1657 -245 1636 -216Q1615 -187 1599 -143L1417 -134L1462 -234L1557 -290Q1591 -372 1650.5 -414Q1710 -456 1794 -456Q1852 -456 1902 -430Q1952 -404 1983 -353Q2014 -302 2014 -227Q2014 -115 1931 -57.5Q1848 0 1656 0Q1618 0 1581.5 0Q1545 0 1508.5 0Q1472 0 1435 0Q1398 0 1360 0L1360 -171L1501 -171L1561 -160Q1592 -160 1625 -160Q1658 -160 1692 -160ZM1448 -89L1434 -670Q1445 -672 1466.5 -675Q1488 -678 1510 -678Q1551 -678 1574 -660Q1597 -642 1596 -607L1590 -117Z";

function Smile({ x = 26 }: { x?: number }) {
  return (
    <>
      {[-x, x].map((at) => (
        <g key={at}>
          <ellipse cx={at} cy={-4} rx={11} ry={16} fill={INK} />
          <circle cx={at + 4} cy={-10} r={4.5} fill="#fff" />
        </g>
      ))}
      <path d="M-19 20q19 30 38 0Z" fill={INK} />
    </>
  );
}

/** One dot of the ش. The outer group places it, the inner one bobs. */
function Buddy({ at, delay, children }: { at: string; delay: string; children: React.ReactNode }) {
  return (
    <g transform={at}>
      <g className="logo-bob" style={{ animationDelay: delay }} stroke={INK} strokeLinejoin="round">
        {children}
      </g>
    </g>
  );
}

export default function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="-40 -1010 2160 1110" className={className} role="img" aria-label="Tasheh, طشة" fill="none">
      <defs>
        <linearGradient id="logo-letters" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd98a" />
          <stop offset="0.55" stopColor="#ffb347" />
          <stop offset="1" stopColor="#f0862e" />
        </linearGradient>
      </defs>
      <g strokeLinejoin="round">
        <path d={LETTERS} transform="translate(0 34)" fill={INK} stroke={INK} strokeWidth={96} />
        <path d={LETTERS} transform="translate(0 30)" fill="#8f2233" stroke="#8f2233" strokeWidth={44} />
        <path d={LETTERS} fill="url(#logo-letters)" stroke="url(#logo-letters)" strokeWidth={14} />
      </g>

      {/* The laughing ة */}
      <path d="M205-238q0-52 62-66l66-18v90q-8 44-72 44q-56 0-56-50Z" fill="#8f2233" />
      <path d="M222-212q40-40 96-10q-14 32-58 32q-30 0-38-22Z" fill="#ff7a9a" />
      {[[170, -640], [400, -672]].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r={92} fill="#fff1dc" stroke={INK} strokeWidth={26} />
          <circle cx={x + 22} cy={y + 12} r={44} fill={INK} />
          <circle cx={x + 38} cy={y - 6} r={15} fill="#fff" />
        </g>
      ))}

      <Buddy at="translate(806 -505) rotate(-10) scale(1.3)" delay="0ms">
        <path d="M-88-70h176q-6 80-46 134-8 12-24 12h-36q-16 0-24-12-40-54-46-134Z" fill="#ff8a2b" strokeWidth={22} />
        <path d="M-88-70q88 32 176 0-88-32-176 0Z" fill="#4a2614" strokeWidth={16} />
        <path d="M-22-116q-16-14 0-32m44 32q-16-14 0-32" stroke="#fff1dc" strokeWidth={14} strokeLinecap="round" />
        <g transform="translate(0 4)" stroke="none"><Smile /></g>
      </Buddy>
      <Buddy at="translate(1108 -505) rotate(9) scale(1.3)" delay="-800ms">
        <path d="M-70-62q70 24 140 0 18 62 0 128-70-22-140 0-18-62 0-128Z" fill="#3bb4c9" strokeWidth={22} />
        <g stroke="none"><Smile /></g>
      </Buddy>
      <Buddy at="translate(957 -790) scale(1.35)" delay="-1600ms">
        <path d="M-84 74Q-92-84 0-84T84 74q-26 14-46 4H-38q-22 10-46-4Z" fill="#fffaf3" strokeWidth={22} />
        <path d="M-78-10l24-22m-26 56l24-22m-22 52l22-20M78-10l-24-22m26 56l-24-22m22 52l-22-20M-34-58l22-20M2-58l24-20" stroke="#c81e2e" strokeWidth={13} strokeLinecap="round" />
        <g stroke="none">
          <path d="M-52-26H52V22a52 56 0 0 1-104 0Z" fill="#d99f73" />
          <path d="M-52 14q22 14 52 12t52-12v10a52 56 0 0 1-104 0Z" fill="#2a1a14" />
          <ellipse cx={-22} cy={-4} rx={9} ry={13} fill={INK} />
          <ellipse cx={22} cy={-4} rx={9} ry={13} fill={INK} />
          <path d="M-16 40q16 20 32 0Z" fill="#fff" />
        </g>
        <path d="M-72-28q72-26 144 0M-66-50q66-24 132 0" stroke="#3a3340" strokeWidth={15} strokeLinecap="round" />
      </Buddy>

      {/* It is night, and there is a question. */}
      <path d="M1850-935a175 175 0 1 0 172 262 143 143 0 0 1-172-262Z" fill="#ffe3a1" stroke={INK} strokeWidth={26} strokeLinejoin="round" />
      <g strokeLinecap="round" strokeLinejoin="round">
        {[{ stroke: INK, strokeWidth: 72 }, { stroke: "#e2475a", strokeWidth: 38 }].map((line) => (
          <path key={line.stroke} {...line} d="M1935-868a52 52 0 1 1 72 48q-22 12-22 40m0 62v1" />
        ))}
      </g>
    </svg>
  );
}
