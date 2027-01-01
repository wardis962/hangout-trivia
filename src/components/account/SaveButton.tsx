"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { getProfileSnapshot, getServerProfileSnapshot, subscribeProfile } from "@/lib/profile";
import { play } from "@/lib/sound";
import AccountPanel from "./AccountPanel";

/** Offers guests to save their coins. Nothing for players who already did. */
export default function SaveButton({ className, children }: { className: string; children: ReactNode }) {
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const [open, setOpen] = useState(false);
  if (!profile?.linked || (profile.username && !open)) return null;
  return (
    <>
      {!profile.username && (
        <button
          type="button"
          className={className}
          onClick={() => {
            play("tap");
            setOpen(true);
          }}
        >
          {children}
        </button>
      )}
      {open && <AccountPanel mode="save" onClose={() => setOpen(false)} />}
    </>
  );
}
