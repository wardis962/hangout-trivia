"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";
import {
  CHARACTERS,
  COLORS,
  FACES,
  HATS,
  findColor,
  LEVEL_NAMES,
  findItem,
  levelOf,
  type CosmeticItem,
  type CosmeticKind,
  type Equipped,
  type Level,
} from "@/shared/cosmetics";
import SaveButton from "@/components/account/SaveButton";
import { buyItem } from "@/lib/account";
import { equipCosmetic, type GuestProfile } from "@/lib/profile";
import { msg, useT } from "@/lib/i18n";
import { play } from "@/lib/sound";
import { progressText } from "./progressText";
import { CoinIcon, ItemIcon, TabIcon, WardrobeBackdrop } from "./WardrobeArt";

const WardrobePreview = dynamic(() => import("./WardrobePreview"), { ssr: false });

/** Each part of an outfit goes by its own color, like the games do. */
const TABS: { kind: CosmeticKind; label: string; items: readonly CosmeticItem[]; button: string; ring: string }[] = [
  { kind: "character", label: msg("Buddy"), items: CHARACTERS, button: "", ring: "border-ember" },
  { kind: "color", label: msg("Color"), items: COLORS, button: "btn-team-a", ring: "border-team-a" },
  { kind: "hat", label: msg("Hat"), items: HATS, button: "btn-team-b", ring: "border-team-b" },
  { kind: "face", label: msg("Face"), items: FACES, button: "btn-leaf", ring: "border-leaf" },
];

/** Every level has its own light: text, badge and the glow behind the tile. */
const LEVELS: Record<Level, { text: string; badge: string; tile: string }> = {
  1: { text: "text-muted", badge: "bg-black/40 text-muted", tile: "" },
  2: { text: "text-leaf", badge: "bg-leaf text-night", tile: "bg-[radial-gradient(circle_at_50%_30%,rgb(76_195_138/0.3),transparent_70%)]" },
  3: { text: "text-[#7cc4ff]", badge: "bg-[#7cc4ff] text-night", tile: "bg-[radial-gradient(circle_at_50%_30%,rgb(124_196_255/0.34),transparent_72%)]" },
  4: { text: "text-[#c79bff]", badge: "bg-[#c79bff] text-night", tile: "bg-[radial-gradient(circle_at_50%_30%,rgb(199_155_255/0.4),transparent_75%)]" },
  5: { text: "text-[#ffd34f]", badge: "bg-gradient-to-b from-[#ffe9a0] to-[#f0a52e] text-night", tile: "bg-[radial-gradient(circle_at_50%_30%,rgb(255_198_46/0.5),transparent_78%)]" },
};

function Stars({ level }: { level: Level }) {
  const t = useT();
  const name = t(LEVEL_NAMES[level]);
  return (
    <span className={`flex shrink-0 flex-col items-end text-sm leading-tight ${LEVELS[level].text}`} aria-label={t("Level {n}, {name}", { n: level, name })}>
      <span aria-hidden>{"★".repeat(level)}<span className="opacity-25">{"★".repeat(5 - level)}</span></span>
      <span aria-hidden>{name}</span>
    </span>
  );
}

const tile = (on: boolean, ring: string): string =>
  `flex w-full flex-col items-center rounded-2xl border-[3px] px-1 text-center font-extrabold transition-[background-color] outline-none focus-visible:ring-4 focus-visible:ring-cream/60 ${
    on ? `${ring} bg-plum` : "border-transparent bg-night-2/90 text-muted hover:bg-plum"
  }`;

interface WardrobeDrawerProps {
  profile: GuestProfile;
  onEquip: (equipped: Equipped) => void;
  onClose: () => void;
}

export default function WardrobeDrawer({ profile, onEquip, onClose }: WardrobeDrawerProps) {
  const t = useT();
  const [kind, setKind] = useState<CosmeticKind>("character");
  // What the preview wears. Trying things on is free and only visible here.
  const [trying, setTrying] = useState<Equipped>(profile.equippedCosmetics);
  const [buying, setBuying] = useState(false);
  /** The same, but already true for the second of two very quick taps. */
  const paying = useRef(false);
  const [failed, setFailed] = useState(false);
  const owned = new Set(profile.unlockedCosmetics);
  const tab = TABS.find((x) => x.kind === kind) ?? TABS[0];
  const picked = findItem(kind, trying[kind]) ?? tab.items[0];
  const buddy = kind === "character" ? CHARACTERS.find((c) => c.id === picked.id) : undefined;
  const paint = findColor(trying.color)?.hex ?? COLORS[0].hex;

  const name = t(picked.name);
  const level = levelOf(picked);
  const isOwned = owned.has(picked.id);
  const isWorn = profile.equippedCosmetics[kind] === picked.id;
  const missing = picked.price - profile.coins;
  const goal = isOwned ? undefined : picked.goal;
  const left = goal ? goal.count - profile.feats[goal.feat] : 0;

  async function confirm(): Promise<void> {
    if (paying.current) return;
    setFailed(false);
    if (!isOwned) {
      paying.current = true;
      setBuying(true);
      const result = await buyItem(kind, picked.id);
      paying.current = false;
      setBuying(false);
      if (!result.ok) {
        setFailed(true);
        return play("reject");
      }
      play("correct");
    } else play("tap");
    const next = equipCosmetic(kind, picked.id);
    if (next) onEquip(next);
  }

  return (
    <section
      aria-label={t("Wardrobe")}
      className="bg-cozy anim-rise absolute inset-0 z-20 px-3 pt-[4.5rem] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="mx-auto flex h-full max-w-xl flex-col gap-3 sm:max-w-4xl">
        <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="chip w-fit text-ember" aria-label={t("{n} coins", { n: profile.coins })}>
              <CoinIcon /> {profile.coins}
            </span>
            <SaveButton className="min-h-10 px-1 text-sm font-extrabold text-leaf underline underline-offset-4">{t("Save")}</SaveButton>
          </div>
          <h2 className="title-pop text-3xl text-ember">{t("Wardrobe")}</h2>
          <button type="button" className="btn btn-ghost h-10 w-10 justify-self-end !p-0" onClick={onClose} aria-label={t("Close wardrobe")}>
            <CloseIcon />
          </button>
        </div>

        {/* Stacked on phones held upright, side by side everywhere else. */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 sm:max-h-[31rem] sm:flex-row">
          <article className={`card flex shrink-0 flex-col overflow-hidden !border-[3px] sm:w-[42%] ${tab.ring}`}>
            <div className="relative h-[clamp(6rem,calc(40dvh-8.5rem),15rem)] shrink-0 sm:h-auto sm:min-h-0 sm:flex-1">
              <WardrobeBackdrop kind={kind} className="absolute inset-0 h-full w-full" />
              <div className="absolute inset-0">
                <WardrobePreview equipped={trying} level={level} />
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-1 px-4 pt-2.5 pb-3" aria-live="polite">
              <h3 className="flex items-center justify-between gap-2 text-2xl leading-tight font-extrabold">
                {name}
                <Stars level={level} />
              </h3>
              <p className="leading-snug font-semibold text-cream/85">
                {failed ? t("That didn't work. Check your internet and try again.") : picked.tagline ? t(picked.tagline) : isWorn ? t("You're wearing this now.") : isOwned ? t("Yours to wear any time.") : t("Trying it on is free.")}
              </p>
              {buddy && (
                <ul className="mt-1 flex min-h-[3.4rem] flex-wrap content-start gap-1.5 [@media(max-height:480px)]:hidden">
                  {buddy.perks.map((perk) => (
                    <li key={perk} className="rounded-lg bg-black/30 px-2 py-0.5 text-xs leading-5 font-bold text-cream">
                      {t(perk)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
            <div className="grid shrink-0 grid-cols-4 gap-2">
              {TABS.map((x) => (
                <button
                  key={x.kind}
                  type="button"
                  aria-pressed={x.kind === kind}
                  onClick={() => {
                    if (x.kind === kind) return;
                    play("tap");
                    setKind(x.kind);
                  }}
                  className={`${tile(x.kind === kind, x.ring)} gap-0.5 py-1.5 text-sm leading-tight [@media(max-height:700px)]:!flex-row [@media(max-height:700px)]:justify-center [@media(max-height:700px)]:gap-1.5 [@media(max-height:700px)]:py-0.5`}
                >
                  <TabIcon kind={x.kind} className={`h-9 w-9 [@media(max-height:700px)]:h-6 [@media(max-height:700px)]:w-6 ${x.kind === kind ? "" : "opacity-75"}`} />
                  {t(x.label)}
                </button>
              ))}
            </div>

            <ul className="grid min-h-0 flex-1 grid-cols-3 content-start gap-2 overflow-y-auto rounded-2xl">
              {tab.items.map((item) => {
                const chosen = item.id === picked.id;
                const itemLevel = levelOf(item);
                const worn = profile.equippedCosmetics[kind] === item.id;
                const hex = kind === "color" ? findColor(item.id)?.hex : undefined;
                return (
                  <li key={item.id} className="relative">
                    <span aria-hidden className={`pointer-events-none absolute inset-0 rounded-2xl ${LEVELS[itemLevel].tile}`} />
                    <span className={`pointer-events-none absolute top-1.5 start-1.5 z-10 rounded-full px-1.5 text-[0.65rem] leading-4 font-extrabold ${LEVELS[itemLevel].badge}`}>{t("Lv {n}", { n: itemLevel })}</span>
                    <button
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => {
                        play("tap");
                        setFailed(false);
                        setTrying({ ...trying, [kind]: item.id });
                      }}
                      className={`${tile(chosen, tab.ring)} gap-0.5 pt-2 pb-1.5`}
                    >
                      <ItemIcon kind={kind} id={item.id} color={hex ?? paint} className="h-12 w-12" />
                      <span className="text-sm leading-tight text-cream">{t(item.name)}</span>
                      <span className="flex items-center gap-1 text-xs leading-4">
                        {worn ? (
                          <span className="flex items-center gap-1 text-leaf">
                            <CheckIcon /> {t("Wearing")}
                          </span>
                        ) : owned.has(item.id) ? (
                          t("Owned")
                        ) : item.goal ? (
                          <span className="text-[#ffe08a]">🏆 {progressText(t, item.goal, profile.feats)}</span>
                        ) : (
                          <>
                            <CoinIcon /> <span className="text-ember">{item.price}</span>
                          </>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              className={`btn btn-lg mb-1.5 w-full shrink-0 [@media(max-height:480px)]:!py-2.5 ${tab.button}`}
              disabled={buying || isWorn || goal !== undefined || (!isOwned && missing > 0)}
              onClick={() => void confirm()}
            >
              {isWorn ? (
                t("Wearing {name}", { name })
              ) : isOwned ? (
                t("Wear {name}", { name })
              ) : goal ? (
                goal.feat === "wins" ? (
                  left === 1 ? t("Win {n} more game", { n: left }) : t("Win {n} more games", { n: left })
                ) : left === 1 ? (
                  t("Be MVP {n} more time", { n: left })
                ) : (
                  t("Be MVP {n} more times", { n: left })
                )
              ) : missing > 0 ? (
                missing === 1 ? t("{n} more coin needed", { n: missing }) : t("{n} more coins needed", { n: missing })
              ) : (
                t.rich("Buy {name} for {price}", { name, price: <><CoinIcon /> {picked.price}</> })
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
