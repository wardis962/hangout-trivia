"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CoinIcon } from "@/components/lobby/WardrobeArt";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";
import { logIn, logOut, saveAccount } from "@/lib/account";
import { msg, useT } from "@/lib/i18n";
import { getProfileSnapshot, getServerProfileSnapshot, subscribeProfile } from "@/lib/profile";
import { play } from "@/lib/sound";
import { PIN_MAX, PIN_MIN, USERNAME_MAX, cleanPin, cleanUsername, isWeakPin, plainDigits, type AccountError, type AccountResult } from "@/shared/account";
import { FREE_ITEM_IDS, STARTING_COINS } from "@/shared/cosmetics";

export type AccountMode = "save" | "login";
type Screen = AccountMode | "mine" | "pin";

const ERROR_TEXT: Record<AccountError, string> = {
  OFFLINE: msg("Can't reach the game server."),
  CANNOT_BUY: msg("Something went wrong. Try again."),
  USERNAME_INVALID: msg("3 to 16 letters or numbers, without spaces."),
  USERNAME_TAKEN: msg("Somebody already has that name. Try another one."),
  PIN_INVALID: msg("The PIN is 4 to 8 digits."),
  PIN_WEAK: msg("That PIN is too easy to guess. Pick another one."),
  WRONG_LOGIN: msg("Wrong name or PIN."),
  LOCKED: msg("Too many tries. Try again in {n} minutes."),
};

/** Save a guest's coins with a username and a PIN, log in with them, or look at what is saved. Nobody has to. */
export default function AccountPanel({ mode, canLogIn = false, onClose }: { mode: AccountMode; /** Not in the middle of a room: logging in makes you somebody else. */ canLogIn?: boolean; onClose: () => void }) {
  const t = useT();
  const box = useRef<HTMLDialogElement>(null);
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const [picked, setPicked] = useState<Screen>(mode);
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [problem, setProblem] = useState<Extract<AccountResult, { ok: false }> | null>(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  useEffect(() => box.current?.showModal(), []);
  if (!profile) return null;

  // Somebody who has just saved or logged in sees what they have now.
  const screen: Screen = profile.username && picked !== "pin" ? "mine" : picked;
  const leavesBehind = profile.linked && !profile.username && (profile.coins !== STARTING_COINS || profile.unlockedCosmetics.length > FREE_ITEM_IDS.length);

  function go(next: Screen): void {
    play("tap");
    setPicked(next);
    setProblem(null);
    setPin("");
    setSure(false);
  }

  async function run(job: () => Promise<AccountResult>, done: () => void): Promise<void> {
    setBusy(true);
    setProblem(null);
    const result = await job();
    setBusy(false);
    play(result.ok ? "correct" : "reject");
    if (result.ok) done();
    else setProblem(result);
  }

  function submit(): void {
    const name = screen === "pin" ? profile?.username : cleanUsername(username);
    const digits = cleanPin(pin);
    const error: AccountError | null = !name ? "USERNAME_INVALID" : !digits ? "PIN_INVALID" : screen !== "login" && isWeakPin(digits) ? "PIN_WEAK" : null;
    if (error || !name || !digits) {
      play("reject");
      return setProblem({ ok: false, error: error ?? "PIN_INVALID" });
    }
    void run(
      () => (screen === "login" ? logIn(name, digits) : saveAccount(name, digits)),
      () => {
        setPin("");
        setPicked("mine");
      },
    );
  }

  const coins = (n: number) => (
    <span className="inline-flex items-center gap-1 align-middle font-extrabold whitespace-nowrap text-ember tabular-nums">
      <CoinIcon /> <span dir="ltr">{n.toLocaleString("en-US")}</span>
    </span>
  );
  const title = screen === "save" ? t("Save your account") : screen === "login" ? t("Log in") : screen === "pin" ? t("New PIN") : t("Your account");

  return (
    <dialog
      ref={box}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && box.current?.close()}
      aria-label={title}
      className="m-auto w-[min(22rem,calc(100vw-2rem))] bg-transparent text-cream backdrop:bg-night/75"
    >
      <div className="card anim-pop flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="title-pop text-2xl text-ember rtl:leading-normal">{title}</h2>
          <button type="button" className="btn btn-ghost h-11 w-11 shrink-0 !p-0" onClick={() => box.current?.close()} aria-label={t("Close")}>
            <CloseIcon />
          </button>
        </div>

        {screen === "mine" ? (
          <>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-black/30 px-4 py-3">
              <strong className="flex min-w-0 items-center gap-2 text-xl font-extrabold">
                <span className="shrink-0 text-leaf"><CheckIcon /></span>
                <bdi className="truncate">{profile.username}</bdi>
              </strong>
              {coins(profile.coins)}
            </div>
            <p className="text-sm leading-snug font-bold text-muted">{t("Your coins and outfits are saved. On another phone, log in with this name and your PIN.")}</p>
            <div className={`grid gap-2 ${canLogIn ? "grid-cols-2" : ""}`}>
              <button type="button" className="btn btn-ghost !px-2" disabled={busy} onClick={() => go("pin")}>{t("New PIN")}</button>
              {canLogIn && (
                <button
                  type="button"
                  className={`btn !px-2 ${sure ? "btn-rug" : "btn-ghost"}`}
                  disabled={busy}
                  onClick={() => {
                    play("tap");
                    if (!sure) return setSure(true);
                    void run(logOut, () => box.current?.close());
                  }}
                >
                  {sure ? t("Yes, log out") : t("Log out")}
                </button>
              )}
            </div>
            {sure && <p className="text-center text-sm font-bold text-muted">{t("Do you know your PIN? You need it to come back.")}</p>}
          </>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) submit();
            }}
          >
            {screen === "save" && (
              <p className="leading-snug font-bold">
                {t.rich("Your {coins} and your outfits are only on this phone. If you clear the browser or change your phone, they are gone. Save them!", { coins: coins(profile.coins) })}
              </p>
            )}
            {screen === "pin" && <p className="text-sm leading-snug font-bold text-muted">{t("Your other phones have to log in again with the new one.")}</p>}
            {screen === "login" && leavesBehind && (
              <p className="rounded-xl bg-rug/20 px-3 py-2 text-sm leading-snug font-bold">
                {t.rich("This phone has {coins} from playing as a guest. They don't come with you.", { coins: coins(profile.coins) })}
              </p>
            )}
            {screen !== "pin" && (
              <label className="flex flex-col gap-1">
                <span className="text-sm font-extrabold text-muted">{t("Username")}</span>
                <input
                  className="field text-center text-xl"
                  value={username}
                  maxLength={USERNAME_MAX}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  dir="auto"
                />
              </label>
            )}
            <label className="flex flex-col gap-1">
              <span className="text-sm font-extrabold text-muted">{t("PIN (4 to 8 digits)")}</span>
              {/* Shown while choosing it, so nobody locks themselves out with a typo. */}
              <input
                className="field text-center text-2xl tracking-[0.3em]"
                type={screen === "login" ? "password" : "text"}
                inputMode="numeric"
                value={pin}
                minLength={PIN_MIN}
                maxLength={PIN_MAX}
                onChange={(e) => setPin(plainDigits(e.target.value).replace(/\D/g, ""))}
                autoComplete={screen === "login" ? "current-password" : "new-password"}
                dir="ltr"
              />
            </label>
            {screen !== "login" && <p className="text-sm leading-snug font-bold text-muted">{t("Remember it well. If you forget it, we can't bring your account back.")}</p>}
            <button type="submit" className="btn btn-lg btn-leaf w-full" disabled={busy || !pin || (screen !== "pin" && !username.trim())}>
              {busy ? t("One moment...") : screen === "login" ? t("Log in") : t("Save")}
            </button>
            {canLogIn && screen === "save" && (
              <button type="button" className="min-h-11 text-sm font-bold text-muted underline underline-offset-4" onClick={() => go("login")}>{t("I already have an account")}</button>
            )}
          </form>
        )}
        {problem && (
          <p key={problem.error} className="anim-shake rounded-xl bg-rug/20 px-3 py-2 text-center text-sm font-bold text-rug" role="alert">
            {t(ERROR_TEXT[problem.error], { n: problem.minutes ?? 1 })}
          </p>
        )}
      </div>
    </dialog>
  );
}
