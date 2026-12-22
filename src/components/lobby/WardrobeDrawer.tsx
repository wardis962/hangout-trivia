"use client";

import { COLORS, HATS } from "@/shared/cosmetics";
import { buyCosmetic, equipCosmetic, type GuestProfile } from "@/lib/profile";
import { play } from "@/lib/sound";
import type { Equipped } from "@/shared/cosmetics";

const HAT_ICONS: Record<string, string> = { none: "🚫", cap: "🧢", cone: "🥳", tophat: "🎩", crown: "👑" };

interface WardrobeDrawerProps {
  profile: GuestProfile;
  onEquip: (equipped: Equipped) => void;
  onClose: () => void;
}

export default function WardrobeDrawer({ profile, onEquip, onClose }: WardrobeDrawerProps) {
  const owned = new Set(profile.unlockedCosmetics);

  function choose(kind: "color" | "hat", id: string): void {
    if (!owned.has(id)) {
      if (!buyCosmetic(kind, id)) return play("reject");
      play("correct");
    } else play("tap");
    const next = equipCosmetic(kind, id);
    if (next) onEquip(next);
  }

  /** One tile per item: tap to wear it, or to buy it if it is not yours yet. */
  function tile(kind: "color" | "hat", id: string, name: string, price: number, art: React.ReactNode) {
    const isOwned = owned.has(id);
    const isEquipped = profile.equippedCosmetics[kind] === id;
    const canAfford = profile.coins >= price;
    return (
      <li key={id}>
        <button
          type="button"
          disabled={isEquipped || (!isOwned && !canAfford)}
          aria-pressed={isEquipped}
          onClick={() => choose(kind, id)}
          className={`flex w-full flex-col items-center gap-1 rounded-2xl border-[3px] p-2 transition active:scale-95 disabled:cursor-default ${
            isEquipped ? "border-ember bg-ember/15" : "border-cream/10 bg-black/25"
          } ${!isOwned && !canAfford ? "opacity-45" : ""}`}
        >
          {art}
          <span className="text-xs font-extrabold">{name}</span>
          <span className={`text-xs font-extrabold ${isEquipped ? "text-ember" : isOwned ? "text-muted" : "text-cream"}`}>
            {isEquipped ? "Wearing" : isOwned ? "Owned" : `🪙 ${price}`}
          </span>
        </button>
      </li>
    );
  }

  return (
    <div className="card anim-rise absolute inset-x-2 bottom-2 z-30 max-h-[75%] overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="title-pop flex-1 text-2xl text-ember">Wardrobe</h2>
        <span className="chip text-ember">🪙 {profile.coins}</span>
        <button className="btn btn-ghost h-10 w-10 !p-0" onClick={onClose} aria-label="Close wardrobe">
          ✕
        </button>
      </div>

      <h3 className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-muted">Shirt</h3>
      <ul className="mb-4 grid grid-cols-3 gap-2">
        {COLORS.map((c) =>
          tile(
            "color",
            c.id,
            c.name,
            c.price,
            <span
              className="block h-9 w-9 rounded-full border-[3px] border-night/40 shadow-[0_3px_0_rgb(0_0_0/0.35)]"
              style={{ background: c.hex }}
            />,
          ),
        )}
      </ul>

      <h3 className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-muted">Hat</h3>
      <ul className="grid grid-cols-3 gap-2">
        {HATS.map((h) => tile("hat", h.id, h.name, h.price, <span className="text-3xl leading-9">{HAT_ICONS[h.id] ?? "🎩"}</span>))}
      </ul>
    </div>
  );
}
