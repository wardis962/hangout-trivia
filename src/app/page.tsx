"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket";
import {
  getProfileSnapshot,
  getServerProfileSnapshot,
  loadProfile,
  saveProfile,
  subscribeProfile,
} from "@/lib/profile";
import { armSound, play } from "@/lib/sound";
import Logo from "@/components/ui/Logo";
import SoundToggle from "@/components/ui/SoundToggle";
import { TeamMatchArt } from "@/components/match/matchArt";
import { NICKNAME_MAX_LENGTH, ROOM_CODE_LENGTH, type RoomError } from "@/shared/types";

const ERROR_TEXT: Record<RoomError, string> = {
  ROOM_NOT_FOUND: "No room with that code.",
  ROOM_FULL: "That room is full.",
  NICKNAME_INVALID: "Pick a nickname (1-16 characters).",
  INVALID_REQUEST: "Something went wrong. Try again.",
  NOT_IN_ROOM: "You are not in a room.",
  NOT_LEADER: "Only the room leader can do that.",
  BAD_PHASE: "That room already started.",
  PLAYERS_NOT_READY: "Everyone needs to be ready.",
  UNKNOWN_MODE: "Unknown game mode.",
  TEAM_EMPTY: "Both teams need at least one player.",
};

export default function HomePage() {
  const router = useRouter();
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const [typedNickname, setTypedNickname] = useState<string | null>(null);
  const nickname = typedNickname ?? profile?.nickname ?? "";
  const setNickname = setTypedNickname;
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(armSound, []);

  function submit(kind: "create" | "join"): void {
    play("tap");
    setError(null);
    setBusy(true);
    const me = { ...loadProfile(), nickname: nickname.trim() };
    saveProfile(me);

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
      if (kind === "create") {
        socket.emit("room:create", { playerId: me.playerId, nickname: me.nickname }, done);
      } else {
        socket.emit(
          "room:join",
          { code: code.trim().toUpperCase(), playerId: me.playerId, nickname: me.nickname },
          done,
        );
      }
    };

    if (socket.connected) {
      send();
    } else {
      const onConnect = (): void => {
        socket.off("connect_error", onError);
        send();
      };
      const onError = (): void => {
        // Give up: stop auto-reconnects so a late connect doesn't create a room behind the error.
        socket.off("connect", onConnect);
        socket.disconnect();
        setBusy(false);
        play("reject");
        setError("Can't reach the game server.");
      };
      socket.once("connect", onConnect);
      socket.once("connect_error", onError);
      socket.connect();
    }
  }

  const named = nickname.trim().length > 0;
  const tiles = code.toUpperCase().padEnd(ROOM_CODE_LENGTH, " ").slice(0, ROOM_CODE_LENGTH).split("");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-1 flex-col gap-5 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex justify-end">
        <SoundToggle />
      </div>

      <header className="flex flex-col items-center gap-1 pt-2 text-center">
        <h1 className="anim-pop w-full max-w-[19rem]">
          <Logo className="h-auto w-full" />
        </h1>
        <p className="text-lg leading-none font-extrabold tracking-wide text-cream">Tasheh <span className="text-ember">trivia</span></p>
        <p className="mt-3 text-sm text-muted">Grab your phones. One of you makes a room, everyone else joins with the code.</p>
      </header>

      <section className="card anim-rise flex flex-col gap-4 p-5" style={{ animationDelay: "250ms" }}>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-extrabold uppercase tracking-wider text-muted">Your name</span>
          <input
            className="field text-center text-xl"
            value={nickname}
            maxLength={NICKNAME_MAX_LENGTH}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="e.g. Sara"
            autoComplete="off"
            dir="auto"
          />
        </label>

        <button className="btn btn-lg w-full" disabled={busy || !named} onClick={() => submit("create")}>
          🎉 Create a room
        </button>

        <div className="flex items-center gap-3 text-xs font-extrabold uppercase tracking-wider text-muted">
          <span className="h-0.5 flex-1 rounded bg-cream/10" />
          or join friends
          <span className="h-0.5 flex-1 rounded bg-cream/10" />
        </div>

        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (named && code.trim().length === ROOM_CODE_LENGTH) submit("join");
          }}
        >
          {/* One real input under four letter tiles. */}
          <label className="relative block">
            <span className="sr-only">Room code</span>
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
              className="absolute inset-0 h-full w-full cursor-text opacity-0"
              value={code}
              maxLength={ROOM_CODE_LENGTH}
              onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, ""))}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
            />
          </label>
          <button
            type="submit"
            className="btn btn-team-a w-full"
            disabled={busy || !named || code.trim().length !== ROOM_CODE_LENGTH}
          >
            Join room
          </button>
        </form>

        {error && (
          <p key={error} className="anim-shake rounded-xl bg-rug/20 px-3 py-2 text-center text-sm font-bold text-rug">
            {error}
          </p>
        )}
      </section>

      <Link
        href="/teams"
        onClick={() => play("ready")}
        className="group anim-rise relative block h-24 shrink-0 overflow-hidden rounded-2xl border-[3px] border-cream bg-team-a text-night shadow-[0_5px_0_rgb(0_0_0/0.55)] outline-none transition-transform focus-visible:ring-4 focus-visible:ring-cream/60 active:translate-y-1 active:shadow-none"
        style={{ animationDelay: "350ms" }}
      >
        <TeamMatchArt className="absolute inset-0 h-full w-full transition-transform duration-200 group-hover:scale-105" />
        <span className="relative flex h-full w-[60%] flex-col justify-center pl-4">
          <strong className="text-2xl leading-none font-extrabold">Team Match</strong>
          <span className="mt-1 text-sm leading-tight font-bold">One screen, two teams. Best on a laptop or TV.</span>
        </span>
      </Link>
    </main>
  );
}
