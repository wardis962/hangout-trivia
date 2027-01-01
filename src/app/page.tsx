"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { whenKnown } from "@/lib/account";
import { getSocket, hasAccount } from "@/lib/socket";
import {
  getProfileSnapshot,
  getServerProfileSnapshot,
  loadProfile,
  saveProfile,
  subscribeProfile,
} from "@/lib/profile";
import AccountPanel, { type AccountMode } from "@/components/account/AccountPanel";
import { CoinIcon } from "@/components/lobby/WardrobeArt";
import { getLang, msg, setDeviceLang, useT } from "@/lib/i18n";
import { armSound, play } from "@/lib/sound";
import Logo from "@/components/ui/Logo";
import LangToggle from "@/components/ui/LangToggle";
import SoundToggle from "@/components/ui/SoundToggle";
import { TeamMatchArt } from "@/components/match/matchArt";
import { NICKNAME_MAX_LENGTH, ROOM_CODE_LENGTH, type RoomError } from "@/shared/types";

const ERROR_TEXT: Record<RoomError, string> = {
  ROOM_NOT_FOUND: msg("No room with that code."),
  ROOM_FULL: msg("That room is full."),
  NICKNAME_INVALID: msg("Pick a nickname (1-16 characters)."),
  INVALID_REQUEST: msg("Something went wrong. Try again."),
  NOT_IN_ROOM: msg("You are not in a room."),
  NOT_LEADER: msg("Only the room leader can do that."),
  BAD_PHASE: msg("That room already started."),
  PLAYERS_NOT_READY: msg("Everyone needs to be ready."),
  UNKNOWN_MODE: msg("Unknown game mode."),
  TEAM_EMPTY: msg("Both teams need at least one player."),
};

/** The letters on the same keys, for whoever forgot to switch their Arabic keyboard. */
const SAME_KEY: Record<string, string> = Object.fromEntries([..."ضصثقفغعهخحشسيبلاتنمئءؤرىة"].map((letter, i) => [letter, "QWERTYUIOPASDFGHJKLZXCVNM"[i]]));
const codeFrom = (typed: string): string => typed.replace(/./g, (letter) => SAME_KEY[letter] ?? letter).replace(/[^a-z]/gi, "");

/** What somebody typed on a slow connection before the page was ready. React empties the fields when it takes over, so this watches them until then. */
const early = { name: "", code: "" };
function watchFields(): void {
  const typed = (id: string): string => document.querySelector<HTMLInputElement>(`#${id}`)?.value ?? "";
  early.name = typed("home-name");
  early.code = codeFrom(typed("home-code"));
}
if (typeof document !== "undefined") {
  watchFields();
  // On the window and first in line: React holds these events back while it takes over.
  window.addEventListener("input", watchFields, true);
}
const earlyName = (): string => early.name;
const earlyCode = (): string => early.code;
const nothing = (): string => "";

/** The room in an invite link, if there is one. */
const invitedTo = (): string => codeFrom(new URLSearchParams(window.location.search).get("join") ?? "").slice(0, ROOM_CODE_LENGTH).toUpperCase();
const never = (): (() => void) => () => undefined;

export default function HomePage() {
  const t = useT();
  const router = useRouter();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const [typedNickname, setTypedNickname] = useState<string | null>(null);
  const nameBefore = useSyncExternalStore(never, earlyName, nothing);
  const codeBefore = useSyncExternalStore(never, earlyCode, nothing);
  const nickname = typedNickname ?? (nameBefore || (profile?.nickname ?? ""));
  const setNickname = setTypedNickname;
  const invited = useSyncExternalStore(never, invitedTo, () => "");
  const [typedCode, setCode] = useState<string | null>(null);
  const code = typedCode ?? (codeBefore || invited);
  /** In English: translated where it is shown, so it follows the language button. */
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState<{ mode: AccountMode; was: string | undefined } | null>(null);

  useEffect(armSound, []);
  // From here on the fields work by themselves.
  useEffect(() => window.removeEventListener("input", watchFields, true), []);

  function submit(kind: "create" | "join"): void {
    play("tap");
    setError(null);
    setBusy(true);
    const me = { ...loadProfile(), nickname: nickname.trim() };
    saveProfile(me);
    early.name = early.code = "";

    const socket = getSocket();
    const send = (): void => {
      const done = (
        result: { ok: true; data: { code: string } } | { ok: false; error: RoomError },
      ): void => {
        setBusy(false);
        if (result.ok) router.push(`/room/${result.data.code}`);
        else {
          play("reject");
          setError(ERROR_TEXT[result.error]);
        }
      };
      // The server may have given us another id just now.
      const { playerId } = loadProfile();
      if (kind === "create") {
        socket.emit("room:create", { playerId, nickname: me.nickname, lang: getLang() }, done);
      } else {
        socket.emit(
          "room:join",
          { code: code.trim().toUpperCase(), playerId, nickname: me.nickname },
          done,
        );
      }
    };

    // Connected before there was a name, so there is no account yet: say hello again, with the name.
    if (socket.connected && !hasAccount()) socket.disconnect();
    whenKnown(send, () => {
      // Give up, and do not keep trying behind the error.
      socket.disconnect();
      setBusy(false);
      play("reject");
      setError(msg("Can't reach the game server."));
    });
  }

  function openAccount(mode: AccountMode): void {
    play("tap");
    setAccount({ mode, was: profile?.playerId });
  }

  const named = nickname.trim().length > 0;
  const tiles = code.toUpperCase().padEnd(ROOM_CODE_LENGTH, " ").slice(0, ROOM_CODE_LENGTH).split("");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-1 flex-col gap-5 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex justify-end gap-2">
        <LangToggle onPick={setDeviceLang} />
        <SoundToggle />
      </div>

      <header className="flex flex-col items-center gap-1 pt-2 text-center">
        <h1 className="anim-pop w-full max-w-[19rem]">
          <Logo className="h-auto w-full" />
        </h1>
        <p className="text-lg leading-none font-extrabold tracking-wide text-cream rtl:leading-tight rtl:tracking-normal">
          {t.lang === "ar" ? <span className="text-ember">طشة</span> : <>Tasheh <span className="text-ember">trivia</span></>}
        </p>
        {invited ? (
          <p className="anim-pop mt-3 text-lg font-extrabold text-balance">{t("Your friends are waiting. Type your name and join them!")}</p>
        ) : (
          <p className="mt-3 text-sm text-muted">{t("Grab your phones. One of you makes a room, everyone else joins with the code.")}</p>
        )}
      </header>

      <section className="card anim-rise flex flex-col gap-4 p-5" style={{ animationDelay: "250ms" }}>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-extrabold uppercase tracking-wider text-muted rtl:tracking-normal">{t("Your name")}</span>
          <input
            id="home-name"
            className="field text-center text-xl"
            value={nickname}
            maxLength={NICKNAME_MAX_LENGTH}
            onChange={(e) => setNickname(e.target.value)}
            placeholder={t("e.g. Sara")}
            autoComplete="off"
            dir="auto"
          />
        </label>

        {/* From an invite link, joining comes first. */}
        <button className={`btn w-full ${invited ? "btn-ghost order-3" : "btn-lg"}`} disabled={busy || !named} onClick={() => submit("create")}>
          {t("🎉 Create a room")}
        </button>

        <div className={`${invited ? "hidden" : "flex"} items-center gap-3 text-xs font-extrabold uppercase tracking-wider text-muted rtl:tracking-normal`}>
          <span className="h-0.5 flex-1 rounded bg-cream/10" />
          {t("or join friends")}
          <span className="h-0.5 flex-1 rounded bg-cream/10" />
        </div>

        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (named && code.trim().length === ROOM_CODE_LENGTH) submit("join");
          }}
        >
          {/* One real input under four letter tiles. Codes are always English letters. */}
          <label className="relative block" dir="ltr">
            <span className="sr-only">{t("Room code")}</span>
            <span className="pointer-events-none flex justify-center gap-2" aria-hidden>
              {tiles.map((letter, i) => (
                <span
                  key={i}
                  className={`grid h-16 w-14 place-items-center rounded-2xl border-[3px] bg-black/30 text-4xl font-extrabold ${
                    i === code.length ? "border-ember" : letter.trim() ? "border-cream/30" : "border-cream/10"
                  }`}
                >
                  {letter.trim() && <span className="anim-pop">{letter}</span>}
                </span>
              ))}
            </span>
            <input
              id="home-code"
              className="absolute inset-0 h-full w-full cursor-text opacity-0"
              value={code}
              maxLength={ROOM_CODE_LENGTH}
              onChange={(e) => setCode(codeFrom(e.target.value))}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
            />
          </label>
          <button
            type="submit"
            className={`btn w-full ${invited ? "btn-lg" : "btn-team-a"}`}
            disabled={busy || !named || code.trim().length !== ROOM_CODE_LENGTH}
          >
            {t("Join room")}
          </button>
        </form>

        {error && (
          <p key={error} className="anim-shake rounded-xl bg-rug/20 px-3 py-2 text-center text-sm font-bold text-rug">
            {t(error)}
          </p>
        )}
      </section>

      <div className="-my-1 flex min-h-11 flex-wrap items-center justify-center gap-2">
        {profile?.username ? (
          <button type="button" className="chip min-h-11 max-w-full" onClick={() => openAccount("save")} aria-label={t("Your account")}>
            <bdi className="truncate">{profile.username}</bdi>
            <span className="flex items-center gap-1 text-ember"><CoinIcon /> {profile.coins}</span>
          </button>
        ) : (
          <>
            {profile?.linked && (
              <button type="button" className="chip min-h-11" onClick={() => openAccount("save")}>
                <span className="flex items-center gap-1 text-ember"><CoinIcon /> {profile.coins}</span> {t("Save your account")}
              </button>
            )}
            {profile && (
              <button type="button" className="min-h-11 px-2 text-sm font-extrabold text-muted underline underline-offset-4" onClick={() => openAccount("login")}>
                {t("Log in")}
              </button>
            )}
          </>
        )}
      </div>
      {account && (
        <AccountPanel
          mode={account.mode}
          canLogIn
          onClose={() => {
            // Somebody else now: their name, not the one typed before.
            if (loadProfile().playerId !== account.was) {
              early.name = "";
              setTypedNickname(null);
            }
            setAccount(null);
          }}
        />
      )}

      <Link
        href="/teams"
        onClick={() => play("ready")}
        className="group anim-rise relative block h-24 shrink-0 overflow-hidden rounded-2xl border-[3px] border-cream bg-team-a text-night shadow-[0_5px_0_rgb(0_0_0/0.55)] outline-none transition-transform focus-visible:ring-4 focus-visible:ring-cream/60 active:translate-y-1 active:shadow-none"
        style={{ animationDelay: "350ms" }}
      >
        {/* The words are on the other side in Arabic, so the drawing is too. */}
        <span className="absolute inset-0 rtl:-scale-x-100">
          <TeamMatchArt className="absolute inset-0 h-full w-full transition-transform duration-200 group-hover:scale-105" />
        </span>
        <span className="relative flex h-full w-[48%] flex-col justify-center ps-4">
          <strong className="text-2xl leading-none font-extrabold rtl:leading-tight">{t("Team Match")}</strong>
          <span className="mt-1 text-xs leading-tight font-bold">{t("One screen, two teams. Best on a laptop or TV.")}</span>
        </span>
      </Link>
    </main>
  );
}
