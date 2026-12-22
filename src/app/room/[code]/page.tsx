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
import type {
  GameView,
  NoDuplicatesView,
  PlayerPublic,
  RoomError,
  RoomState,
  ThirtySecondsView,
} from "@/shared/types";
import type { Performance } from "@/components/lobby/Avatar";
import Joystick from "@/components/lobby/Joystick";
import WardrobeDrawer from "@/components/lobby/WardrobeDrawer";
import { stageSpot } from "@/components/lobby/stage";
import { useLobbyController, type Zone } from "@/components/lobby/useLobbyController";
import NoDuplicates from "@/components/modes/NoDuplicates";
import ThirtySeconds from "@/components/modes/ThirtySeconds";

// Three.js is browser-only; load it after hydration.
const LobbyScene = dynamic(() => import("@/components/lobby/LobbyScene"), { ssr: false });

/** Turns the game view into what each character does on stage. */
function performancesFor(players: PlayerPublic[], view: GameView | null): Map<string, Performance> {
  if (!view) return new Map();
  return view.modeId === "thirty-seconds" ? thirtySecondsStage(players, view) : noDuplicatesStage(players, view);
}

function thirtySecondsStage(players: PlayerPublic[], view: ThirtySecondsView): Map<string, Performance> {
  const out = new Map<string, Performance>();
  const winner = view.stage === "results" ? view.matchWinner : view.stage === "roundEnd" ? view.roundWinner : null;
  players.forEach((p, i) => {
    const said = view.last?.playerId === p.playerId ? view.last : null;
    const act: Performance = { spot: stageSpot(i, players.length), pose: "idle", bubble: null, tone: "neutral" };
    if (winner) {
      const won = view.teams[winner].includes(p.playerId);
      act.pose = won ? "cheer" : "slump";
      act.bubble = won ? "🏆" : null;
      act.tone = "good";
    } else if (view.stage === "turn" && view.activeId === p.playerId) {
      act.pose = "thinking";
      act.bubble = view.rejected ? `${view.rejected.text}?` : "💭";
      act.tone = view.rejected ? "bad" : "neutral";
    } else if (said && view.stage !== "teams") {
      const good = said.kind === "accepted";
      act.pose = good ? "idle" : "slump";
      act.bubble = said.kind === "timeout" ? "⏰" : said.answer;
      act.tone = good ? "good" : "bad";
    }
    out.set(p.playerId, act);
  });
  return out;
}

function noDuplicatesStage(players: PlayerPublic[], view: NoDuplicatesView): Map<string, Performance> {
  const out = new Map<string, Performance>();
  const best = view.scores[0]?.score ?? 0;
  players.forEach((p, i) => {
    const base = { spot: stageSpot(i, players.length), pose: "idle", bubble: null, tone: "neutral" } as const;
    if (view.stage === "answering") {
      const locked = view.submittedIds.includes(p.playerId);
      out.set(p.playerId, {
        ...base,
        pose: locked ? "idle" : "thinking",
        bubble: locked ? "✓" : "💭",
        tone: locked ? "good" : "neutral",
      });
    } else if (view.stage === "judging") {
      const entry = view.judge.find((x) => x.playerId === p.playerId);
      out.set(p.playerId, {
        ...base,
        pose: "idle",
        bubble: entry?.answer || "...",
        tone: entry?.rejected ? "bad" : "neutral",
      });
    } else if (view.stage === "reveal") {
      const r = view.reveal.find((x) => x.playerId === p.playerId);
      const unique = r?.outcome === "unique";
      out.set(p.playerId, {
        ...base,
        pose: unique ? "cheer" : "slump",
        bubble: r?.answer || "...",
        tone: unique ? "good" : "bad",
      });
    } else {
      const score = view.scores.find((s) => s.playerId === p.playerId)?.score ?? 0;
      const winner = best > 0 && score === best;
      out.set(p.playerId, {
        ...base,
        pose: winner ? "cheer" : "idle",
        bubble: winner ? `🏆 ${score}` : `${score}`,
        tone: winner ? "good" : "neutral",
      });
    }
  });
  return out;
}

export default function RoomPage() {
  const router = useRouter();
  const params = useParams<{ code: string }>();
  const code = params.code.toUpperCase();

  const [room, setRoom] = useState<RoomState | null>(null);
  const [game, setGame] = useState<GameView | null>(null);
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
    const onState = (state: RoomState): void => {
      setRoom(state);
      // Forget the finished game, so the next one never flashes old results.
      if (state.phase === "LOBBY" || state.phase === "MODE_SELECT") setGame(null);
    };
    const onGame = (view: GameView): void => setGame(view);
    const onDisconnect = (): void => setError("OFFLINE");

    socket.on("connect", join);
    socket.on("room:state", onState);
    socket.on("mode:state", onGame);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) join();
    else socket.connect();

    return () => {
      socket.off("connect", join);
      socket.off("room:state", onState);
      socket.off("mode:state", onGame);
      socket.off("disconnect", onDisconnect);
    };
  }, [code, router, playerId, nickname]);

  const me = room?.players.find((p) => p.playerId === playerId);
  const isLeader = !!me?.isLeader;
  const myReady = !!me?.ready;
  const inLobby = room?.phase === "LOBBY";
  const view = room?.phase === "MODE_ACTIVE" || room?.phase === "PODIUM" ? game : null;

  const onZoneChange = useCallback((next: Zone) => {
    setZone(next);
    if (next !== "wardrobe") setWardrobeOpen(false);
  }, []);
  const controller = useLobbyController(room, playerId, inLobby, onZoneChange);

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

  // Keyboard shortcut for the Use button.
  useEffect(() => {
    if (!inLobby) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === "KeyE" && !e.repeat) interact();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inLobby, interact]);

  function startGame(modeId: string): void {
    const socket = getSocket();
    socket.emit("leader:selectMode", { modeId }, (picked) => {
      if (!picked.ok) return setNotice(picked.error);
      socket.emit("leader:startMode", (started) => {
        if (!started.ok) setNotice(started.error);
      });
    });
  }

  function backToLobby(): void {
    setNotice(null);
    getSocket().emit("leader:backToLobby", (result) => {
      if (!result.ok) setNotice(result.error);
    });
  }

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

  const guests = room.players.filter((p) => !p.isLeader);
  const readyCount = guests.filter((p) => p.ready).length;
  const actionLabel =
    zone === "wardrobe" ? "👕 Change outfit" : isLeader ? "▶ Start game" : myReady ? "✖ Unready" : "✔ Ready up";
  const sceneHeight = inLobby ? "h-[62vh] min-h-[360px]" : "h-[46vh] min-h-[280px]";

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-3 p-4">
      <header className="flex items-center justify-between gap-3 rounded-xl border border-neutral-600 px-3 py-2">
        <div>
          <p className="text-xs opacity-70">Room code</p>
          <h1 className="text-2xl font-bold tracking-widest">{room.code}</h1>
        </div>
        {inLobby && (
          <p className="text-center text-sm">
            {readyCount}/{guests.length} ready
          </p>
        )}
        {inLobby && isLeader ? (
          <button className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white" onClick={openModeSelect}>
            Start
          </button>
        ) : !inLobby && isLeader && room.phase !== "PODIUM" ? (
          <button className="rounded-lg border border-neutral-500 px-3 py-2 text-sm" onClick={backToLobby}>
            {room.phase === "MODE_SELECT" ? "Back" : "End game"}
          </button>
        ) : (
          <span className="text-xs opacity-70">{isLeader ? "Leader" : ""}</span>
        )}
      </header>
      {notice && <p className="text-center text-sm text-amber-500">{notice}</p>}
      {error === "OFFLINE" && <p className="text-center text-sm text-amber-500">Reconnecting...</p>}

      {room.phase === "MODE_SELECT" && (
        <section className="flex flex-col gap-2">
          <p className="text-center text-sm opacity-70">
            {isLeader ? "Tap a game to start" : "The leader is picking a game..."}
          </p>
          {room.availableModes.map((mode) => (
            <button
              key={mode.id}
              disabled={!isLeader}
              onClick={() => startGame(mode.id)}
              className="rounded-lg border border-indigo-500 bg-indigo-500/15 px-3 py-3 text-left disabled:opacity-70"
            >
              <span className="block font-semibold">{mode.name}</span>
              <span className="block text-sm opacity-70">{mode.description}</span>
            </button>
          ))}
        </section>
      )}

      {view?.modeId === "thirty-seconds" && playerId && (
        <ThirtySeconds
          view={view}
          players={room.players}
          playerId={playerId}
          isLeader={isLeader}
          onSubmit={(text) => getSocket().emit("mode:answer", { text }, () => undefined)}
          onTeam={(action) => getSocket().emit("mode:team", action, () => undefined)}
          onBackToLobby={backToLobby}
        />
      )}

      {view?.modeId === "no-duplicates" && playerId && (
        <NoDuplicates
          view={view}
          players={room.players}
          playerId={playerId}
          isLeader={isLeader}
          onSubmit={(text) => getSocket().emit("mode:answer", { text }, () => undefined)}
          onJudge={(action) => getSocket().emit("mode:judge", action, () => undefined)}
          onBackToLobby={backToLobby}
        />
      )}

      {playerId && profile && (
        <div className={`relative overflow-hidden rounded-xl bg-neutral-800 ${sceneHeight}`}>
          <LobbyScene
            players={room.players}
            playerId={playerId}
            controller={controller}
            performances={performancesFor(room.players, view)}
            stations={{
              playing: view !== null,
              zone: inLobby ? zone : null,
              // For the leader the button turns green once everyone else is ready.
              ready: isLeader ? readyCount === guests.length : myReady,
              readyLabel: inLobby ? `${readyCount}/${guests.length} ready` : "",
              onUse: inLobby ? interact : () => undefined,
            }}
          />
          {inLobby && <Joystick onChange={controller.setJoystick} />}
          {inLobby && zone && !wardrobeOpen && (
            <button
              className="absolute bottom-8 right-4 z-10 animate-pulse rounded-full border-4 border-white/70 bg-amber-400 px-6 py-5 text-lg font-bold text-neutral-900 shadow-xl active:scale-95"
              onClick={interact}
            >
              {actionLabel}
            </button>
          )}
          {inLobby && wardrobeOpen && (
            <WardrobeDrawer profile={profile} onEquip={equip} onClose={() => setWardrobeOpen(false)} />
          )}
        </div>
      )}

      {inLobby && (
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
      )}

      <button className="mt-auto text-sm underline opacity-70" onClick={leave}>
        Leave room
      </button>
    </main>
  );
}
