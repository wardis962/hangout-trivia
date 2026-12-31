"use client";

import { HangerIcon } from "@/components/ui/icons";

/** A coffee cup: empty until I am ready. */
function CupIcon({ full }: { full: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10" fill="none" aria-hidden>
      {full && <path d="M15 8q-3-3 0-6m9 6q-3-3 0-6" stroke="#fff1dc" strokeWidth={2.4} strokeLinecap="round" />}
      <path d="M5 13h30q-1 13-8 22-1.500 2-4 2h-6q-2.500 0-4-2Q6 26 5 13Z" fill="#fff1dc" />
      <ellipse cx={20} cy={13} rx={15} ry={3.6} fill={full ? "#5a2f16" : "#d8bfa0"} stroke="#fff1dc" strokeWidth={2.4} />
      <path d="M9 22q11 4 22 0" stroke="#e2475a" strokeWidth={2.600} />
      <path d="m14 30 3-2.500 3 2.500 3-2.500 3 2.500" stroke="#c9761f" strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
}

interface UseButtonProps {
  zone: "wardrobe" | "ready";
  isLeader: boolean;
  /** Am I ready? */
  ready: boolean;
  /** How many others are not ready yet. */
  waiting: number;
  onUse: () => void;
}

/** The button for whatever I am standing next to. */
export default function UseButton({ zone, isLeader, ready, waiting, onUse }: UseButtonProps) {
  const look =
    zone === "wardrobe"
      ? { style: "btn-lilac", icon: <span className="text-3xl"><HangerIcon /></span>, title: "Wardrobe", sub: "Change your look" }
      : isLeader && waiting > 0
        ? { style: "btn-ghost", icon: <CupIcon full={false} />, title: "Almost", sub: `Waiting for ${waiting} more` }
        : isLeader
          ? { style: "btn-leaf", icon: <CupIcon full />, title: "Yalla!", sub: "Pick a game" }
          : ready
            ? { style: "btn-leaf", icon: <CupIcon full />, title: "Ready!", sub: "Tap to undo" }
            : { style: "", icon: <CupIcon full={false} />, title: "I'm ready", sub: "Fill my cup" };
  return (
    <button
      type="button"
      // A new state pops in again.
      key={look.title}
      className={`btn anim-pop absolute right-4 bottom-[max(1.75rem,env(safe-area-inset-bottom))] z-20 !justify-start !gap-2.5 !rounded-[1.4rem] !py-2.5 !pr-5 !pl-3 text-left ${look.style}`}
      onClick={onUse}
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-night/25">{look.icon}</span>
      <span className="flex flex-col leading-tight">
        <span className="text-xl">{look.title}</span>
        <span className="text-xs font-bold opacity-80">{look.sub}</span>
      </span>
    </button>
  );
}
