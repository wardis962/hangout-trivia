"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket";
import {
  getProfileSnapshot,
  getServerProfileSnapshot,
  loadProfile,
  saveProfile,
  subscribeProfile,
} from "@/lib/profile";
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

  function submit(kind: "create" | "join"): void {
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
        else setError(ERROR_TEXT[result.error]);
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
        setError("Can't reach the game server.");
      };
      socket.once("connect", onConnect);
      socket.once("connect_error", onError);
      socket.connect();
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-center text-3xl font-bold">Hangout Trivia</h1>

      <label className="flex flex-col gap-1 text-sm">
        Nickname
        <input
          className="rounded-lg border border-neutral-500 bg-transparent px-3 py-3 text-base"
          value={nickname}
          maxLength={NICKNAME_MAX_LENGTH}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="Your name"
          autoComplete="off"
        />
      </label>

      <button
        className="rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
        disabled={busy || nickname.trim().length === 0}
        onClick={() => submit("create")}
      >
        Create room
      </button>

      <div className="flex gap-2">
        <input
          className="min-w-0 flex-1 rounded-lg border border-neutral-500 bg-transparent px-3 py-3 text-center text-base uppercase tracking-widest"
          value={code}
          maxLength={ROOM_CODE_LENGTH}
          onChange={(e) => setCode(e.target.value)}
          placeholder="CODE"
          autoCapitalize="characters"
          autoComplete="off"
        />
        <button
          className="rounded-lg border border-indigo-500 px-4 py-3 font-semibold disabled:opacity-50"
          disabled={busy || nickname.trim().length === 0 || code.trim().length !== ROOM_CODE_LENGTH}
          onClick={() => submit("join")}
        >
          Join
        </button>
      </div>

      {error && <p className="text-center text-sm text-red-500">{error}</p>}
    </main>
  );
}
