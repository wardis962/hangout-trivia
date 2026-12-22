"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  CHARACTERS,
  COLORS,
  FACES,
  HATS,
  findItem,
  type CosmeticItem,
  type CosmeticKind,
  type Equipped,
  type Rarity,
} from "@/shared/cosmetics";
import { buyCosmetic, equipCosmetic, type GuestProfile } from "@/lib/profile";
import { play } from "@/lib/sound";

const WardrobePreview = dynamic(() => import("./WardrobePreview"), { ssr: false });

const TABS: { kind: CosmeticKind; label: string; items: readonly CosmeticItem[] }[] = [
  { kind: "character", label: "Buddy", items: CHARACTERS },
  { kind: "color", label: "Color", items: COLORS },
  { kind: "hat", label: "Hat", items: HATS },
  { kind: "face", label: "Face", items: FACES },
];

const ICONS: Record<string, string> = {
  ember: "🔥",
  mugsy: "☕",
  puff: "🛋️",
  sprout: "🪴",
  glim: "💡",
  rollo: "🎲",
  none: "🚫",
  cap: "🧢",
  cone: "🥳",
  tophat: "🎩",
  crown: "👑",
  glasses: "👓",
  moustache: "🥸",
  starshades: "🤩",
  monocle: "🧐",
};

const RARITY: Record<Rarity, { label: string; text: string; tile: string }> = {
  common: { label: "Common", text: "text-muted", tile: "border-cream/10" },
  rare: { label: "Rare", text: "text-leaf", tile: "border-leaf/50" },
  epic: { label: "Epic", text: "text-[#c79bff]", tile: "border-[#9b5de5]/70" },
  legendary: { label: "Legendary", text: "text-ember", tile: "border-ember/70 bg-gradient-to-b from-ember/25 to-rug/20" },
};

interface WardrobeDrawerProps {
  profile: GuestProfile;
  onEquip: (equipped: Equipped) => void;
  onClose: () => void;
}

export default function WardrobeDrawer({ profile, onEquip, onClose }: WardrobeDrawerProps) {
  const [kind, setKind] = useState<CosmeticKind>("character");
  // What the preview wears. Trying things on is free and only visible here.
  const [trying, setTrying] = useState<Equipped>(profile.equippedCosmetics);
  const owned = new Set(profile.unlockedCosmetics);
  const tab = TABS.find((t) => t.kind === kind) ?? TABS[0];
  const picked = findItem(kind, trying[kind]) ?? tab.items[0];
  const buddy = CHARACTERS.find((c) => c.id === trying.character) ?? CHARACTERS[0];

  const isOwned = owned.has(picked.id);
  const isWorn = profile.equippedCosmetics[kind] === picked.id;
  const missing = picked.price - profile.coins;

  function confirm(): void {
    if (!isOwned) {
      if (!buyCosmetic(kind, picked.id)) return play("reject");
      play("correct");
    } else play("tap");
    const next = equipCosmetic(kind, picked.id);
    if (next) onEquip(next);
  }

  return (
    <div className="card anim-rise absolute inset-x-2 bottom-2 z-30 flex max-h-[calc(100%-4.5rem)] flex-col gap-2.5 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <h2 className="title-pop flex-1 text-2xl text-ember">Wardrobe</h2>
        <span className="chip text-ember">🪙 {profile.coins}</span>
        <button className="btn btn-ghost h-10 w-10 !p-0" onClick={onClose} aria-label="Close wardrobe">
          ✕
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-3 rounded-2xl bg-black/30 pr-3">
        <div className="h-40 w-36 shrink-0">
          <WardrobePreview equipped={trying} />
        </div>
        <div className="min-w-0 py-2">
          <p className={`text-xs font-extrabold uppercase tracking-wider ${RARITY[buddy.rarity].text}`}>
            {RARITY[buddy.rarity].label}
          </p>
          <p className="text-xl font-extrabold leading-tight">{buddy.name}</p>
          <p className="mb-1 text-xs leading-tight text-muted">{buddy.tagline}</p>
          <ul className="text-xs font-bold leading-snug">
            {buddy.perks.map((perk) => (
              <li key={perk}>✦ {perk}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-4 gap-1 rounded-2xl bg-black/30 p-1">
        {TABS.map((t) => (
          <button
            key={t.kind}
            type="button"
            aria-pressed={t.kind === kind}
            onClick={() => {
              play("tap");
              setKind(t.kind);
            }}
            className={`rounded-xl py-2 text-sm font-extrabold ${t.kind === kind ? "bg-ember text-night" : "text-muted"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ul className="grid min-h-24 grid-cols-3 gap-2 overflow-y-auto">
        {tab.items.map((item) => {
          const chosen = item.id === picked.id;
          const character = kind === "character" ? CHARACTERS.find((c) => c.id === item.id) : undefined;
          const hex = kind === "color" ? COLORS.find((c) => c.id === item.id)?.hex : undefined;
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={chosen}
                onClick={() => {
                  play("tap");
                  setTrying({ ...trying, [kind]: item.id });
                }}
                className={`flex w-full flex-col items-center gap-0.5 rounded-2xl border-[3px] bg-black/25 p-1.5 transition active:scale-95 ${
                  character ? RARITY[character.rarity].tile : "border-cream/10"
                } ${chosen ? "!border-cream" : ""}`}
              >
                {hex ? (
                  <span
                    className="block h-9 w-9 rounded-full border-[3px] border-night/40 shadow-[0_3px_0_rgb(0_0_0/0.35)]"
                    style={{ background: hex }}
                  />
                ) : (
                  <span className="text-3xl leading-9">{ICONS[item.id] ?? "🎁"}</span>
                )}
                <span className="text-xs font-extrabold">{item.name}</span>
                <span className="text-xs font-extrabold text-muted">
                  {profile.equippedCosmetics[kind] === item.id ? (
                    <span className="text-ember">Wearing</span>
                  ) : owned.has(item.id) ? (
                    "Owned"
                  ) : (
                    <span className="text-cream">🪙 {item.price}</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <button
        className={`btn mb-1 w-full shrink-0 ${isOwned ? "" : "btn-leaf"}`}
        disabled={isWorn || (!isOwned && missing > 0)}
        onClick={confirm}
      >
        {isWorn
          ? `Wearing ${picked.name}`
          : isOwned
            ? `Wear ${picked.name}`
            : missing > 0
              ? `${missing} more coins needed`
              : `Buy ${picked.name} · 🪙 ${picked.price}`}
      </button>
    </div>
  );
}
