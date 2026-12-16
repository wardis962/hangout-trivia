"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket";
import {
  getProfileSnapshot,
  getServerProfileSnapshot,
  loadProfile,
  subscribeProfile,
} from "@/lib/profile";
import type { Equipped } from "@/shared/cosmetics";
import type { RoomError, RoomState } from "@/shared/types";
import Joystick from "@/components/lobby/Joystick";
import WardrobeDrawer from "@/components/lobby/WardrobeDrawer";
import { useLobbyController, type Zone } from "@/components/lobby/useLobbyController";

// Three.js is browser-only; load it after hydration.
const LobbyScene = dynamic(() => import("@/components/lobby/LobbyScene"), { ssr: false });

export default function RoomPage() {
  const router = useRouter();
  const params = useParams<{ code: string }>();
  const code = params.code.toUpperCase();

  const [room, setRoom] = useState<RoomState | null>(null);
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const playerId = profile?.playerId ?? null;
  const nickname = profile?.nickname ?? null;
  const [error, setError] = useState<RoomError | "OFFLINE" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [zone, setZone] = useState<Zone>(null);

  useEffect(() => {
    if (playerId === null || nickname === null) return; // still hydrating
    if (!nickname) {
      router.replace("/");
      return;
    }

    const socket = getSocket();
    // Runs on first connect and on every reconnect, re-attaching the same player.
    const join = (): void => {
      setError(null);
      socket.emit("room:join", { code, playerId, nickname }, (result) => {
        if (!result.ok) setError(result.error);
        else socket.emit("player:equip", loadProfile().equippedCosmetics);
      });
    };
    const onState = (state: RoomState): void => setRoom(state);
    const onDisconnect = (): void => setError("OFFLINE");

    socket.on("connect", join);
    socket.on("room:state", onState);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) join();
    else socket.connect();

    return () => {
      socket.off("connect", join);
      socket.off("room:state", onState);
      socket.off("disconnect", onDisconnect);
    };
  }, [code, router, playerId, nickname]);

  const me = room?.players.find((p) => p.playerId === playerId);
  const isLeader = !!me?.isLeader;

  const onZoneChange = useCallback((next: Zone) => {
    setZone(next);
    if (next !== "wardrobe") setWardrobeOpen(false);
  }, []);
  const controller = useLobbyController(room, playerId, room?.phase === "LOBBY", onZoneChange);

  const myReady = !!me?.ready;
  const inLobby = room?.phase === "LOBBY";

  const openModeSelect = useCallback((): void => {
    setNotice(null);
    getSocket().emit("leader:openModeSelect", (result) => {
      if (!result.ok) {
        setNotice(result.error === "PLAYERS_NOT_READY" ? "Waiting for everyone to be ready." : result.error);
      }
    });
  }, []);

  const interact = useCallback((): void => {
    if (zone === "wardrobe") setWardrobeOpen((open) => !open);
    else if (zone === "ready") {
      // The same big button starts the game for the leader and readies everyone else.
      if (isLeader) openModeSelect();
      else getSocket().emit("player:ready", { ready: !myReady });
    }
  }, [zone, myReady, isLeader, openModeSelect]);

  const guests = room?.players.filter((p) => !p.isLeader) ?? [];
  const readyCount = guests.filter((p) => p.ready).length;
  const actionLabel =
    zone === "wardrobe" ? "👕 Change outfit" : isLeader ? "▶ Start game" : myReady ? "✖ Unready" : "✔ Ready up";

  // Keyboard shortcut for the Use button.
  useEffect(() => {
    if (!inLobby) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === "KeyE" && !e.repeat) interact();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inLobby, interact]);

  function equip(equipped: Equipped): void {
    getSocket().emit("player:equip", equipped);
  }

  function leave(): void {
    getSocket().emit("room:leave");
    router.push("/");
  }


  if (error === "ROOM_NOT_FOUND" || error === "ROOM_FULL" || error === "BAD_PHASE") {
    return (
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-4 p-6">
        <p>{error === "ROOM_NOT_FOUND" ? `Room ${code} doesn't exist.` : "Can't join this room."}</p>
        <button className="rounded-lg bg-indigo-600 px-4 py-3 text-white" onClick={() => router.push("/")}>
          Back
        </button>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <p>{error === "OFFLINE" ? "Can't reach the game server..." : "Joining..."}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 p-4">
      <header className="flex items-center justify-between gap-3 rounded-xl border border-neutral-600 px-3 py-2">
        <div>
          <p className="text-xs opacity-70">Room code</p>
          <h1 className="text-2xl font-bold tracking-widest">{room.code}</h1>
        </div>
        <p className="text-center text-sm">
          {room.phase === "LOBBY"
            ? `${room.players.filter((p) => p.ready && !p.isLeader).length}/${room.players.length - 1} ready`
            : "Choosing a game mode"}
        </p>
        {room.phase === "LOBBY" && isLeader ? (
          <button className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white" onClick={openModeSelect}>
            Start
          </button>
        ) : (
          <span className="text-xs opacity-70">{isLeader ? "Leader" : "Waiting"}</span>
        )}
      </header>
      {notice && <p className="text-center text-sm text-amber-500">{notice}</p>}

      {error === "OFFLINE" && <p className="text-center text-sm text-amber-500">Reconnecting...</p>}

      {room.phase === "LOBBY" && playerId && profile && (
        <div className="relative h-[62vh] min-h-[360px] overflow-hidden rounded-xl bg-neutral-800">
          <LobbyScene
            players={room.players}
            playerId={playerId}
            controller={controller}
            stations={{
              zone,
              // For the leader the button turns green once everyone else is ready.
              ready: isLeader ? readyCount === guests.length : myReady,
              readyLabel: `${readyCount}/${guests.length} ready`,
              onUse: interact,
            }}
          />
          <Joystick onChange={controller.setJoystick} />
          {zone && !wardrobeOpen && (
            <button
              className="absolute bottom-8 right-4 z-10 animate-pulse rounded-full border-4 border-white/70 bg-amber-400 px-6 py-5 text-lg font-bold text-neutral-900 shadow-xl active:scale-95"
              onClick={interact}
            >
              {actionLabel}
            </button>
          )}
          {wardrobeOpen && (
            <WardrobeDrawer profile={profile} onEquip={equip} onClose={() => setWardrobeOpen(false)} />
          )}
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {room.players.map((p) => (
          <li
            key={p.playerId}
            className="flex items-center justify-between rounded-lg border border-neutral-500 px-3 py-2"
          >
            <span className={p.connected ? "" : "opacity-50"}>
              {p.nickname}
              {p.playerId === playerId ? " (you)" : ""}
              {p.isLeader ? " 👑" : ""}
            </span>
            <span className="text-sm">{!p.connected ? "offline" : p.ready ? "ready" : "not ready"}</span>
          </li>
        ))}
      </ul>


      {room.phase === "MODE_SELECT" && (
        <section className="flex flex-col gap-2">
          {room.availableModes.map((mode) => (
            <button
              key={mode.id}
              disabled={!isLeader}
              onClick={() => getSocket().emit("leader:selectMode", { modeId: mode.id }, () => undefined)}
              className={`rounded-lg border px-3 py-3 text-left disabled:opacity-70 ${
                room.selectedModeId === mode.id ? "border-indigo-500 bg-indigo-500/20" : "border-neutral-500"
              }`}
            >
              <span className="block font-semibold">{mode.name}</span>
              <span className="block text-sm opacity-70">{mode.description}</span>
            </button>
          ))}
          {!isLeader && <p className="text-center text-sm opacity-70">The leader is picking a mode...</p>}
        </section>
      )}

      <button className="mt-auto text-sm underline opacity-70" onClick={leave}>
        Leave room
      </button>
    </main>
  );
}
