"use client";

import { useT } from "@/lib/i18n";

const INK = "#1a1216";

/** A finjan without a handle, like the ones on the table: empty until I am ready. */
function CupArt({ full }: { full: boolean }) {
  return (
    <svg viewBox="0 0 64 70" className="h-full w-full" fill="none" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      {full && (
        <g className="use-steam" stroke="#fff1dc" strokeWidth={4}>
          <path d="M24 15q-5-5 0-11" />
          <path d="M38 15q-5-5 0-11" />
        </g>
      )}
      <ellipse cx={32} cy={62} rx={25} ry={5.5} fill="#d99a2b" />
      <path d="M8 26q1 25 13 34h22q12-9 13-34Z" fill="#fff1dc" />
      <path d="M10.500 38q21.500 9 43 0l-2 8q-19.500 7-39 0Z" fill="#c8323f" stroke="none" />
      <path d="m19 44 4.500-3 4.300 4 4.200-3.500 4.200 3.500 4.300-4 4.500 3" stroke="#ffd98a" strokeWidth={2.400} />
      <path d="M8 26q1 25 13 34h22q12-9 13-34" />
      <ellipse cx={32} cy={26} rx={24} ry={6.500} fill={full ? "#5a2f16" : "#d8bfa0"} />
    </svg>
  );
}

/** A dishdasha and a shirt on one rail. */
function ClothesArt() {
  return (
    <svg viewBox="0 0 64 70" className="h-full w-full" fill="none" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M4 12h56" stroke="#d99a2b" strokeWidth={5} />
      <path d="M20 21v-4q0-5 4-5M44 21v-4q0-5 4-5" />
      <path d="M14 21h12l8 9-6 6-2-2 3 30H11l3-30-2 2-6-6Z" fill="#fff1dc" />
      <path d="M38 21h12l10 10-6 6-3-3v18H37V34l-3 3-6-6Z" fill="#c8323f" />
      <path d="M37 42h14" stroke="#ffd98a" strokeWidth={3} />
    </svg>
  );
}

/** The next floor on its way down. */
function TowerArt() {
  return (
    <svg viewBox="0 0 64 70" className="h-full w-full" fill="none" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M12 46h38v19H12zM15 28h33v18H15z" fill="#fff1dc" />
      <path d="M20 10 31 1l12 9" stroke="#d99a2b" />
      <path d="M17 9h31v13H17z" fill="#c8323f" />
      <g fill="#ffb347" strokeWidth={2.5}>
        <path d="M19 52h6v7h-6zM29 52h6v7h-6zM39 52h6v7h-6zM21 34h6v6h-6zM36 34h6v6h-6z" />
      </g>
    </svg>
  );
}

interface UseButtonProps {
  zone: "wardrobe" | "ready" | "tower";
  /** How many sit at the low table, and how many fit. */
  seated: number;
  seats: number;
  isLeader: boolean;
  /** Am I ready? */
  ready: boolean;
  /** How many others are not ready yet. */
  waiting: number;
  onUse: () => void;
}

/** The button for whatever I am standing next to: a woven tag, with the thing itself standing on it. */
export default function UseButton({ zone, seated, seats, isLeader, ready, waiting, onUse }: UseButtonProps) {
  const t = useT();
  const look =
    zone === "wardrobe"
      ? { style: "use-lilac", art: <ClothesArt />, title: t("Wardrobe"), sub: t("Change your look") }
      : zone === "tower"
      ? { style: "use-sky", art: <TowerArt />, title: t("Tower"), sub: seated >= seats ? t("No free seats") : seated > 0 ? t("{n} playing. Join them!", { n: seated }) : t("Sit down and play") }
      : isLeader && waiting > 0
        ? { style: "use-plum", art: <CupArt full={false} />, title: t("Almost"), sub: t("Waiting for {n} more", { n: waiting }) }
        : isLeader
          ? { style: "use-go", art: <CupArt full />, title: t("Yalla!"), sub: t("Pick a game") }
          : ready
            ? { style: "use-leaf", art: <CupArt full />, title: t("Ready!"), sub: t("Tap to undo") }
            : { style: "use-go", art: <CupArt full={false} />, title: t("I'm ready"), sub: t("Fill my cup") };
  return (
    // It stays on the right in Arabic too: the joystick has the left. A new state pops in again.
    <div key={look.title} className="anim-pop absolute right-4 bottom-[max(1.75rem,env(safe-area-inset-bottom))] z-20">
      <button type="button" className={`use-tag ${look.style}`} onClick={onUse}>
        <span className="use-art">{look.art}</span>
        <span className="flex flex-col text-start">
          <span className="text-[1.6rem] leading-none font-extrabold rtl:leading-tight">{look.title}</span>
          <span className="mt-0.5 text-sm leading-tight font-bold">{look.sub}</span>
        </span>
      </button>
    </div>
  );
}
