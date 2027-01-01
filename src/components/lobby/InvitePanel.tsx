"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { copyText } from "@/lib/copyText";
import { play } from "@/lib/sound";
import { CloseIcon, CopyIcon, ShareIcon, WhatsAppIcon } from "@/components/ui/icons";

/** Sends friends a link that opens this room. Whoever opens it only has to type a name. */
export default function InvitePanel({ code, onClose }: { code: string; onClose: () => void }) {
  const t = useT();
  const box = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState<"code" | "link" | "no" | null>(null);
  useEffect(() => box.current?.showModal(), []);

  const url = `${window.location.origin}/room/${code}`;
  const text = t("Yalla, come play Tasheh with us! Room {code}", { code });
  // The phone's own list, with every app on it. Only on https.
  const canShare = typeof navigator.share === "function";

  const copy = async (what: "code" | "link"): Promise<void> => {
    play("tap");
    setCopied((await copyText(what === "code" ? code : url)) ? what : "no");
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
        <button
          type="button"
          onClick={() => void copy("code")}
          aria-label={t("Copy the code {code}", { code })}
          className="rounded-2xl border-[3px] border-cream/15 bg-black/30 px-3 pt-2 pb-1.5 text-center outline-none focus-visible:ring-4 focus-visible:ring-cream/60 active:bg-black/45"
        >
          <span dir="ltr" className="block text-5xl font-extrabold tracking-[0.25em] text-ember [text-indent:0.25em]">{code}</span>
          <span className={`mt-1 flex items-center justify-center gap-1.5 text-sm font-bold ${copied === "code" ? "text-leaf" : "text-muted"}`}>
            <CopyIcon /> {copied === "code" ? t("Copied!") : t("Tap to copy the code")}
          </span>
        </button>
        <p className="text-center text-sm font-bold text-muted">{t("They open the link, type a name, and they're in.")}</p>
        <a className="btn btn-lg btn-leaf w-full" href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`} target="_blank" rel="noreferrer" onClick={() => play("tap")}>
          <WhatsAppIcon /> {t("WhatsApp")}
        </a>
        <div className={`grid gap-2 ${canShare ? "grid-cols-2" : ""}`}>
          <button type="button" className="btn btn-ghost !px-2" onClick={() => void copy("link")}>
            <CopyIcon /> {copied === "link" ? t("Copied!") : t("Copy link")}
          </button>
          {canShare && (
            <button type="button" className="btn btn-ghost !px-2" onClick={share}>
              <ShareIcon /> {t("More apps")}
            </button>
          )}
        </div>
        {/* If copying is not allowed, they can still do it by hand. */}
        {copied === "no" && <p dir="ltr" className="rounded-xl bg-black/30 px-3 py-2 text-center text-sm break-all select-all">{url}</p>}
        <span className="sr-only" role="status">{copied === "code" || copied === "link" ? t("Copied!") : ""}</span>
      </div>
    </dialog>
  );
}
