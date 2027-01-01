"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { copyText } from "@/lib/copyText";
import { play } from "@/lib/sound";
import { CloseIcon, CopyIcon, ShareIcon, TelegramIcon, WhatsAppIcon } from "@/components/ui/icons";

/** Sends friends a link that opens this room. Whoever opens it only has to type a name. */
export default function InvitePanel({ code, onClose }: { code: string; onClose: () => void }) {
  const t = useT();
  const box = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  useEffect(() => box.current?.showModal(), []);

  const url = `${window.location.origin}/room/${code}`;
  const text = t("Yalla, come play Tasheh with us! Room {code}", { code });
  // The phone's own list, with every app on it. Only on https.
  const canShare = typeof navigator.share === "function";

  const copy = async (): Promise<void> => {
    play("tap");
    setCopied((await copyText(url)) ? "yes" : "no");
  };
  const share = (): void => {
    play("tap");
    // Closing that list without picking an app is not an error.
    navigator.share({ title: t("Tasheh"), text, url }).catch(() => undefined);
  };

  return (
    <dialog
      ref={box}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && box.current?.close()}
      aria-label={t("Invite friends")}
      className="m-auto w-[min(22rem,calc(100vw-2rem))] bg-transparent text-cream backdrop:bg-night/75"
    >
      <div className="card anim-pop flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="title-pop text-2xl text-ember rtl:leading-normal">{t("Invite friends")}</h2>
          <button type="button" className="btn btn-ghost h-11 w-11 !p-0" onClick={() => box.current?.close()} aria-label={t("Close")}>
            <CloseIcon />
          </button>
        </div>
        <p dir="ltr" className="text-center text-5xl font-extrabold tracking-[0.25em] text-ember [text-indent:0.25em]">{code}</p>
        <p className="text-center text-sm font-bold text-muted">{t("They open the link, type a name, and they're in.")}</p>
        <a className="btn btn-lg btn-leaf w-full" href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`} target="_blank" rel="noreferrer" onClick={() => play("tap")}>
          <WhatsAppIcon /> {t("WhatsApp")}
        </a>
        <div className="grid grid-cols-2 gap-2">
          <a className="btn btn-team-a" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" onClick={() => play("tap")}>
            <TelegramIcon /> {t("Telegram")}
          </a>
          <button type="button" className="btn btn-ghost" onClick={() => void copy()}>
            <CopyIcon /> {copied === "yes" ? t("Copied!") : t("Copy link")}
          </button>
        </div>
        {canShare && (
          <button type="button" className="btn w-full" onClick={share}>
            <ShareIcon /> {t("More apps")}
          </button>
        )}
        {/* If copying is not allowed, they can still do it by hand. */}
        {copied === "no" && <p dir="ltr" className="rounded-xl bg-black/30 px-3 py-2 text-center text-sm break-all select-all">{url}</p>}
        <span className="sr-only" role="status">{copied === "yes" ? t("Copied!") : ""}</span>
      </div>
    </dialog>
  );
}
