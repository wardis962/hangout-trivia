"use client";

import { useEffect, useSyncExternalStore } from "react";
import { armSound, isMuted, play, setMuted, subscribeMuted } from "@/lib/sound";
import { SoundOffIcon, SoundOnIcon } from "./icons";

export default function SoundToggle() {
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);
  useEffect(armSound, []);
  return (
    <button
      type="button"
      className="btn btn-ghost h-11 w-11 !p-0"
      aria-label={muted ? "Turn sound on" : "Turn sound off"}
      aria-pressed={!muted}
      onClick={() => {
        setMuted(!muted);
        if (muted) play("tap");
      }}
    >
      {muted ? <SoundOffIcon /> : <SoundOnIcon />}
    </button>
  );
}
