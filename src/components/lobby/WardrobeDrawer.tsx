"use client";

import { COLORS, HATS } from "@/shared/cosmetics";
import { buyCosmetic, equipCosmetic, type GuestProfile } from "@/lib/profile";
import type { Equipped } from "@/shared/cosmetics";

interface WardrobeDrawerProps {
  profile: GuestProfile;
  onEquip: (equipped: Equipped) => void;
  onClose: () => void;
}

export default function WardrobeDrawer({ profile, onEquip, onClose }: WardrobeDrawerProps) {
  const owned = new Set(profile.unlockedCosmetics);

  function action(kind: "color" | "hat", id: string, price: number) {
    const isOwned = owned.has(id);
    const isEquipped = profile.equippedCosmetics[kind] === id;
    const canAfford = profile.coins >= price;
    const label = isEquipped ? "Equipped" : isOwned ? "Equip" : `Buy ${price}`;
    return (
      <button
        disabled={isEquipped || (!isOwned && !canAfford)}
        className="rounded-md bg-indigo-600 px-2 py-1 text-xs font-semibold text-white disabled:opacity-40"
        onClick={() => {
          if (!isOwned && !buyCosmetic(kind, id)) return;
          const next = equipCosmetic(kind, id);
          if (next) onEquip(next);
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="absolute inset-x-0 bottom-0 z-10 max-h-[70%] overflow-y-auto rounded-t-2xl bg-neutral-900/95 p-4 text-white shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">Wardrobe</h2>
        <span className="text-sm">🪙 {profile.coins}</span>
        <button className="text-sm underline" onClick={onClose}>
          Close
        </button>
      </div>

      <h3 className="mb-1 text-xs uppercase opacity-60">Colors</h3>
      <ul className="mb-3 grid grid-cols-2 gap-2">
        {COLORS.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/10 p-2">
            <span className="flex items-center gap-2 text-sm">
              <span className="inline-block h-4 w-4 rounded-full" style={{ background: c.hex }} />
              {c.name}
            </span>
            {action("color", c.id, c.price)}
          </li>
        ))}
      </ul>

      <h3 className="mb-1 text-xs uppercase opacity-60">Hats</h3>
      <ul className="grid grid-cols-2 gap-2">
        {HATS.map((h) => (
          <li key={h.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/10 p-2">
            <span className="text-sm">{h.name}</span>
            {action("hat", h.id, h.price)}
          </li>
        ))}
      </ul>
    </div>
  );
}
