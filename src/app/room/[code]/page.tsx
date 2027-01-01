"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { getSocket, hasAccount, isKnown } from "@/lib/socket";
import {
  getProfileSnapshot,
  getServerProfileSnapshot,
  loadProfile,
  subscribeProfile,
} from "@/lib/profile";
import type { Equipped } from "@/shared/cosmetics";
import type {
  Ack,
  BluffView,
  GameView,
  NoDuplicatesView,
  PlayerPublic,
  RoomError,
  RoomState,
  RunForItView,
} from "@/shared/types";
import { RUN_FOR_IT } from "@/shared/arena";
import { THROUGH_THE_ROOF } from "@/shared/throughTheRoof";
import { WHERE_IN_JORDAN } from "@/shared/whereInJordan";
import type { Performance } from "@/components/lobby/Avatar";
import Joystick from "@/components/lobby/Joystick";
import WardrobeDrawer from "@/components/lobby/WardrobeDrawer";
import { stageSpot } from "@/components/lobby/stage";
import { useSlaps } from "@/components/lobby/useSlaps";
import { useTower } from "@/components/tower/useTower";
import { TOWER_SEATS } from "@/shared/tower";
import { findColor } from "@/shared/cosmetics";
import { useLobbyController, type Zone } from "@/components/lobby/useLobbyController";
import Intermission from "@/components/match/Intermission";
import MatchStrip from "@/components/match/MatchStrip";
import TeamPicker from "@/components/match/TeamPicker";
import Bluff from "@/components/modes/Bluff";
import HotPotato from "@/components/modes/HotPotato";
import { hotPotatoStage } from "@/components/modes/hotPotatoStage";
import HowMuch from "@/components/modes/HowMuch";
import NoDuplicates from "@/components/modes/NoDuplicates";
import ModePicker from "@/components/modes/ModePicker";
import RunForIt from "@/components/modes/RunForIt";
import WhereInJordan from "@/components/modes/WhereInJordan";
import UseButton from "@/components/lobby/UseButton";
import { LeaveIcon, ShareIcon } from "@/components/ui/icons";
import LangToggle from "@/components/ui/LangToggle";
import AbsenceChip from "@/components/ui/AbsenceChip";
import InvitePanel from "@/components/lobby/InvitePanel";
import { sendAway, useAway } from "@/lib/away";
import { setDeviceLang, setRoomLang, translate, useT } from "@/lib/i18n";
import type { Lang } from "@/shared/lang";
import SoundToggle from "@/components/ui/SoundToggle";
import { play } from "@/lib/sound";
import { isTyping } from "@/lib/typing";

// Three.js is browser-only; load it after hydration.
const LobbyScene = dynamic(() => import("@/components/lobby/LobbyScene"), { ssr: false });
const ThroughTheRoof = dynamic(() => import("@/components/modes/roof/ThroughTheRoof"), { ssr: false });
const loadTower = () => import("@/components/tower/Tower");
const Tower = dynamic(loadTower, { ssr: false });
const loadPodium = () => import("@/components/podium/PodiumShow");
const PodiumShow = dynamic(loadPodium, { ssr: false });

/** These games fill the screen with their own scene, characters included, so the lounge makes room. */
const OWN_SCENE = new Set<string>([WHERE_IN_JORDAN, "how-much", THROUGH_THE_ROOF]);

/** Turns the game view into what each character does on stage. */
function performancesFor(players: PlayerPublic[], view: GameView | null): Map<string, Performance> {
  if (!view || view.modeId === WHERE_IN_JORDAN || view.modeId === "how-much" || view.modeId === THROUGH_THE_ROOF) return new Map();
  if (view.modeId === RUN_FOR_IT) return runForItStage(players, view);
  if (view.modeId === "bluff") return bluffStage(players, view);
  return view.modeId === "hot-potato" ? hotPotatoStage(players, view) : noDuplicatesStage(players, view);
}

/** Everyone stands wherever they ran to, so there are no spots here. */
function runForItStage(players: PlayerPublic[], view: RunForItView): Map<string, Performance> {
  const out = new Map<string, Performance>();
  const back = new Set(view.respawns.map((r) => r.playerId));
  for (const p of players) {
    const lives = view.lives[p.playerId] ?? 0;
    const fell = view.fell.includes(p.playerId);
    const act: Performance = { pose: "idle", bubble: null, tone: "neutral", fate: "standing", badge: lives > 0 ? `❤️${lives}` : "👻" };
    if (view.stage === "drop" && fell) {
      act.fate = "falling";
    } else if (lives === 0) {
      act.fate = "ghost";
    } else if (view.stage === "drop" || view.stage === "results") {
      act.pose = "cheer";
    } else if (view.stage === "lock") {
      act.pose = "thinking";
    } else if (view.stage === "ready" && view.round > 1 && back.has(p.playerId)) {
      act.fate = "landing";
    }
    out.set(p.playerId, act);
  }
  return out;
}

function bluffStage(players: PlayerPublic[], view: BluffView): Map<string, Performance> {
  const best = view.scores[0]?.score ?? 0;
  return new Map(
    players.map((p, i): [string, Performance] => {
      const act: Performance = { spot: stageSpot(i, players.length), pose: "idle", bubble: null, tone: "neutral" };
      if (view.stage === "write" || view.stage === "vote") {
        const done = view.doneIds.includes(p.playerId);
        act.pose = done ? "idle" : "thinking";
        act.bubble = done ? "✓" : null;
        act.tone = done ? "good" : "neutral";
      } else if (view.stage === "reveal" && view.truth === null) {
        act.pose = "thinking";
      } else if (view.stage === "reveal") {
        const points = view.gained.find((g) => g.playerId === p.playerId)?.points ?? 0;
        act.pose = points > 0 ? "cheer" : "slump";
        act.bubble = points > 0 ? `+${points}` : null;
        act.tone = "good";
      } else {
        const score = view.scores.find((s) => s.playerId === p.playerId)?.score ?? 0;
        const won = best > 0 && score === best;
        act.pose = won ? "cheer" : "idle";
        act.bubble = won ? `🏆 ${score}` : `${score}`;
        act.tone = won ? "good" : "neutral";
      }
      return [p.playerId, act];
    }),
  );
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
        // Only a tick: a bubble on everyone would hide the rows behind.
        bubble: locked ? "✓" : null,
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
  const t = useT();
  const router = useRouter();
  const params = useParams<{ code: string }>();
  const code = params.code.toUpperCase();

  const [room, setRoom] = useState<RoomState | null>(null);
  const [game, setGame] = useState<GameView | null>(null);
  const profile = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const playerId = profile?.playerId ?? null;
  const hasName = profile ? profile.nickname !== "" : null;
  const [error, setError] = useState<RoomError | "OFFLINE" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  useAway();
  const [zone, setZone] = useState<Zone>(null);

  useEffect(() => {
    if (hasName === null) return; // still hydrating
    if (!hasName) {
      // New here, from a link: the home page asks for a name and keeps the code.
      router.replace(`/?join=${code}`);
      return;
    }

    const socket = getSocket();
    // Runs on first connect and on every reconnect, re-attaching the same player. After the hello, so it is the right one.
    const join = (): void => {
      setError(null);
      const { playerId, nickname } = loadProfile();
      socket.emit("room:join", { code, playerId, nickname }, (result) => {
        if (!result.ok) setError(result.error);
        else {
          // With an account the server knows what they wear.
          if (!hasAccount()) socket.emit("player:equip", loadProfile().equippedCosmetics);
          sendAway();
        }
      });
    };
    const onState = (state: RoomState): void => {
      setRoom(state);
      setRoomLang(state.lang);
      // Forget the finished game, so the next one never flashes old results.
      if (state.phase !== "MODE_ACTIVE") setGame(null);
    };
    const onGame = (view: GameView): void => setGame(view);
    const onDisconnect = (): void => setError("OFFLINE");

    socket.on("account:hello", join);
    socket.on("room:state", onState);
    socket.on("mode:state", onGame);
    socket.on("disconnect", onDisconnect);
    if (isKnown()) join();
    else if (!socket.connected) socket.connect();

    return () => {
      setRoomLang(null);
      socket.off("account:hello", join);
      socket.off("room:state", onState);
      socket.off("mode:state", onGame);
      socket.off("disconnect", onDisconnect);
    };
  }, [code, router, hasName]);

  const me = room?.players.find((p) => p.playerId === playerId);
  const isLeader = !!me?.isLeader;
  const myReady = !!me?.ready;
  const inLobby = room?.phase === "LOBBY";
  const view = room?.phase === "MODE_ACTIVE" ? game : null;

  // Fetched while people play, so the show starts right after the last answer.
  const playing = room?.phase === "MODE_ACTIVE";
  useEffect(() => {
    // If it fails, the podium simply loads when it is needed.
    if (playing) loadPodium().catch(() => undefined);
  }, [playing]);

  // Short messages clear themselves.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  // Sounds for things other players do in the lounge. The first snapshot is silent.
  const seenRoom = useRef<RoomState | null>(null);
  useEffect(() => {
    const before = seenRoom.current;
    seenRoom.current = room;
    if (!before || !room) return;
    if (room.phase !== before.phase) {
      if (room.phase === "MODE_SELECT") play("whoosh");
      if (room.phase === "MODE_ACTIVE") play("go");
      return;
    }
    if (room.phase !== "LOBBY") return;
    const readyNow = room.players.filter((p) => p.ready).length;
    const readyBefore = before.players.filter((p) => p.ready).length;
    if (room.players.length > before.players.length) play("join");
    else if (readyNow > readyBefore) play("ready");
  }, [room]);

  const onZoneChange = useCallback((next: Zone) => {
    setZone(next);
    if (next !== "wardrobe") setWardrobeOpen(false);
    // So it is there as soon as somebody sits down.
    if (next === "tower") loadTower().catch(() => undefined);
  }, []);
  const inArena = room?.phase === "MODE_ACTIVE" && room.selectedModeId === RUN_FOR_IT;
  const arenaView = view?.modeId === RUN_FOR_IT ? view : null;
  const canRun = arenaView?.stage === "ready" || arenaView?.stage === "run";
  const { view: towerView, born: towerBorn, drop: dropFloor } = useTower(playerId);
  const tower = inLobby ? towerView : null;
  const seated = tower?.seats.some((s) => s.playerId === playerId) ?? false;
  const controller = useLobbyController(
    room,
    playerId,
    inLobby || inArena,
    onZoneChange,
    inArena ? { frozen: !canRun } : null,
    seated,
  );
  const { place } = controller;
  const { acts: slaps, slap } = useSlaps(playerId, inLobby, controller.shove);
  const placedRound = useRef(0);
  useEffect(() => {
    // Once per round: the same view is sent again whenever someone reconnects.
    const round = arenaView?.round ?? 0;
    if (placedRound.current === round) return;
    placedRound.current = round;
    for (const spot of arenaView?.respawns ?? []) place(spot.playerId, spot);
  }, [arenaView, place]);

  const openModeSelect = useCallback((): void => {
    setNotice(null);
    getSocket().emit("leader:openModeSelect", (result) => {
      if (!result.ok) {
        const t = translate();
        setNotice(result.error === "PLAYERS_NOT_READY" ? t("Waiting for everyone to be ready.") : t(result.error));
      }
    });
  }, []);

  const interact = useCallback((): void => {
    if (seated) return;
    play("tap");
    if (zone === "tower") getSocket().emit("tower:join");
    else if (zone === "wardrobe") setWardrobeOpen((open) => !open);
    else if (zone === "ready") {
      // The same big button starts the game for the leader and readies everyone else.
      if (isLeader) openModeSelect();
      else getSocket().emit("player:ready", { ready: !myReady });
    }
  }, [zone, seated, myReady, isLeader, openModeSelect]);

  // Keyboard shortcut for the Use button.
  useEffect(() => {
    if (!inLobby) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === "KeyE" && !e.repeat && !isTyping(e)) interact();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inLobby, interact]);

  function showMode(modeId: string): void {
    setNotice(null);
    getSocket().emit("leader:selectMode", { modeId }, (picked) => {
      if (!picked.ok) setNotice(translate()(picked.error));
    });
  }

  function startGame(modeId: string): void {
    const socket = getSocket();
    socket.emit("leader:selectMode", { modeId }, (picked) => {
      if (!picked.ok) return setNotice(translate()(picked.error));
      socket.emit("leader:startMode", (started) => {
        if (!started.ok) setNotice(translate()(started.error));
      });
    });
  }

  /** Team Match needs no phones, so everyone else goes back to the lounge meanwhile. */
  function openTeamBoard(): void {
    getSocket().emit("leader:backToLobby", () => router.push("/teams"));
  }

  /** For everybody in the room, and for the next room of this phone. */
  function pickLang(lang: Lang): void {
    setDeviceLang(lang);
    getSocket().emit("leader:setLang", { lang }, shout);
  }

  function backToLobby(): void {
    setNotice(null);
    getSocket().emit("leader:backToLobby", (result) => {
      if (!result.ok) setNotice(translate()(result.error));
    });
  }

  const shout = (result: Ack<null>): void => {
    if (result.ok) return;
    const t = translate();
    setNotice(result.error === "TEAM_EMPTY" ? t("Both teams need at least one player.") : t(result.error));
  };
  const next = (): void => void getSocket().emit("mode:next", () => undefined);

  function equip(equipped: Equipped): void {
    getSocket().emit("player:equip", equipped);
  }

  function invite(): void {
    play("tap");
    setInviting(true);
  }

  function leave(): void {
    // A match does not let anyone back in: its teams are fixed.
    const question = room?.match ? t("Leave this game? You can't rejoin until it ends.") : t("Leave this game?");
    if ((room?.phase === "MODE_ACTIVE" || room?.phase === "INTERMISSION") && !window.confirm(question)) return;
    getSocket().emit("room:leave");
    router.push("/");
  }

  if (error === "ROOM_NOT_FOUND" || error === "ROOM_FULL" || error === "BAD_PHASE") {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
        <p className="anim-bob text-6xl" aria-hidden>
          🚪
        </p>
        <p className="title-pop text-3xl text-ember">
          {error === "ROOM_NOT_FOUND" ? t("Room {code} doesn't exist", { code }) : error === "ROOM_FULL" ? t("This room is full") : t("This game already started")}
        </p>
        <button className="btn btn-lg" onClick={() => router.push("/")}>
          {t("Back home")}
        </button>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="anim-bob text-6xl" aria-hidden>
          🛋️
        </p>
        <p className="title-pop text-2xl text-ember">
          {error === "OFFLINE" ? t("Can't reach the game server...") : t("Joining {code}...", { code })}
        </p>
      </main>
    );
  }

  const colorOf = (id: string): string => findColor(room.players.find((p) => p.playerId === id)?.equipped.color ?? "")?.hex ?? "#ff8a2b";
  const guests = room.players.filter((p) => !p.isLeader);
  const readyCount = guests.filter((p) => p.ready).length;
  const allReady = readyCount === guests.length;

  return (
    <main className="relative flex h-dvh w-full flex-col overflow-hidden">
      <header className="z-30 flex items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <button
          className="chip shrink-0 bg-night-2/80 text-base"
          dir="ltr"
          onClick={invite}
          aria-label={t("Room code {code}. Tap to invite friends.", { code: room.code })}
        >
          <span className="text-sm text-muted"><ShareIcon /></span>
          <span className="tracking-[0.2em] text-ember">{room.code}</span>
        </button>
        {inLobby && (
          <span className={`chip whitespace-nowrap ${allReady && guests.length > 0 ? "border-leaf/60 text-leaf" : ""}`}>
            ✓ {readyCount}/{guests.length}
          </span>
        )}
        {/* In the lounge it is written next to the names. */}
        {!inLobby && <AbsenceChip players={room.players} playerId={playerId} />}
        <span className="flex-1" />
        {inLobby && isLeader && <LangToggle small onPick={pickLang} />}
        <SoundToggle />
        {inLobby && isLeader && (
          <button className="btn btn-leaf h-11 !px-3 text-sm" onClick={openModeSelect}>
            {t("▶ Start")}
          </button>
        )}
        {isLeader && !inLobby && room.phase !== "PODIUM" ? (
          <button className="btn btn-ghost h-11 !px-3 text-sm" onClick={backToLobby}>
            {room.phase === "MODE_SELECT" || room.phase === "TEAMS" ? t("Back") : t("End")}
          </button>
        ) : (
          <button className="btn btn-ghost h-11 w-11 !p-0" onClick={leave} aria-label={t("Leave room")}>
            <LeaveIcon />
          </button>
        )}
      </header>

      {inviting && <InvitePanel code={room.code} onClose={() => setInviting(false)} />}

      {(notice || error === "OFFLINE") && (
        <p
          key={notice ?? "offline"}
          className="anim-pop absolute inset-x-0 top-16 z-40 mx-auto w-fit max-w-[90%] rounded-full bg-night-2/90 px-4 py-1.5 text-center text-sm font-bold text-ember shadow-lg"
          role="status"
        >
          {error === "OFFLINE" ? t("Reconnecting...") : notice}
        </p>
      )}

      {room.phase === "MODE_SELECT" && (
        <ModePicker
          modes={room.availableModes}
          selectedId={room.selectedModeId}
          leaderName={room.players.find((p) => p.isLeader)?.nickname ?? t("The leader")}
          isLeader={isLeader}
          onSelect={showMode}
          onStart={startGame}
          onTeamMatch={openTeamBoard}
        />
      )}

      {room.phase === "TEAMS" && room.match && playerId && (
        <TeamPicker
          match={room.match}
          players={room.players}
          playerId={playerId}
          isLeader={isLeader}
          onSetTeam={(id, team) => getSocket().emit("leader:setTeam", { playerId: id, team }, shout)}
          onShuffle={() => getSocket().emit("leader:shuffleTeams", shout)}
          onStart={() => getSocket().emit("leader:startMatch", shout)}
        />
      )}

      {room.phase === "INTERMISSION" && room.match && playerId && (
        <Intermission
          key={room.match.games.length}
          match={room.match}
          modes={room.availableModes}
          players={room.players}
          playerId={playerId}
          isLeader={isLeader}
          onSkip={() => getSocket().emit("leader:nextGame", shout)}
        />
      )}

      {room.phase === "MODE_ACTIVE" && room.match && playerId && <MatchStrip match={room.match} playerId={playerId} />}

      {room.phase === "PODIUM" && room.podium && playerId && profile && (
        <PodiumShow
          key={room.podium.id}
          podium={room.podium}
          modes={room.availableModes}
          playerId={playerId}
          isLeader={isLeader}
          coins={profile.coins}
          feats={profile.feats}
          onBackToLobby={backToLobby}
        />
      )}

      {view?.modeId === "hot-potato" && playerId && (
        <HotPotato
          view={view}
          players={room.players}
          playerId={playerId}
          teams={room.match?.teams ?? null}
          onSubmit={(text) => getSocket().emit("mode:answer", { text }, () => undefined)}
        />
      )}

      {arenaView && playerId && (
        <RunForIt
          view={arenaView}
          playerId={playerId}
        />
      )}

      {view?.modeId === WHERE_IN_JORDAN && playerId && (
        <WhereInJordan
          view={view}
          players={room.players}
          playerId={playerId}
          onPin={(action) => getSocket().emit("mode:pin", action, () => undefined)}
          onNext={next}
        />
      )}

      {view?.modeId === "bluff" && playerId && (
        <Bluff
          view={view}
          players={room.players}
          playerId={playerId}
          onSubmit={(text) => getSocket().emit("mode:answer", { text }, () => undefined)}
          onVote={(option) => getSocket().emit("mode:vote", { option }, () => undefined)}
          onNext={next}
        />
      )}

      {view?.modeId === THROUGH_THE_ROOF && playerId && (
        <ThroughTheRoof
          view={view}
          players={room.players}
          playerId={playerId}
          onSubmit={(text) => getSocket().emit("mode:answer", { text }, () => undefined)}
          onNext={next}
        />
      )}

      {view?.modeId === "how-much" && playerId && (
        <HowMuch
          view={view}
          players={room.players}
          playerId={playerId}
          onSubmit={(text) => getSocket().emit("mode:answer", { text }, () => undefined)}
          onNext={next}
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
        />
      )}

      {seated && tower && playerId && (
        <Tower
          view={tower}
          born={towerBorn}
          players={room.players}
          playerId={playerId}
          ready={isLeader ? null : myReady}
          onDrop={dropFloor}
          onStart={() => getSocket().emit("tower:start")}
          onLeave={() => getSocket().emit("tower:leave")}
          onReady={() => getSocket().emit("player:ready", { ready: !myReady })}
        />
      )}

      {/* The lounge fills whatever space the panels leave, so the camera frames everyone in view. */}
      {playerId && profile && !seated && !OWN_SCENE.has(view?.modeId ?? "") && !["TEAMS", "INTERMISSION", "PODIUM"].includes(room.phase) && (
        <div className={`relative flex-1 ${inLobby ? "-mt-16" : ""} ${room.phase === "MODE_SELECT" ? "min-h-0" : inArena ? "min-h-[180px]" : "min-h-0 [@media(min-height:501px)]:min-h-24 [@media(min-height:701px)]:min-h-[180px]"}`}>
          <LobbyScene
            players={room.players}
            playerId={playerId}
            controller={controller}
            performances={performancesFor(room.players, view)}
            arena={arenaView}
            slaps={slaps}
            onSlap={inLobby && !wardrobeOpen ? slap : undefined}
            stations={{
              playing: view !== null,
              zone: inLobby ? zone : null,
              ready: readyCount + 1,
              total: guests.length + 1,
              readyLabel: inLobby && guests.length > 0 ? t("{n}/{total} ready", { n: readyCount, total: guests.length }) : "",
              tower,
              colorOf,
              onUse: inLobby ? interact : () => undefined,
            }}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-night/70 to-transparent" />
          {inLobby && !zone && !wardrobeOpen && (
            <p className="anim-rise pointer-events-none absolute inset-x-0 top-16 z-10 mx-auto w-fit rounded-full bg-night-2/80 px-4 py-1.5 text-center text-sm font-bold text-cream/90">
              {isLeader ? t("Walk to the coffee table to start") : t("Walk to the coffee table to get ready")}
            </p>
          )}
          {inLobby && room.players.length === 1 && !zone && !wardrobeOpen && (
            <div className="pointer-events-none absolute inset-x-0 top-28 z-10 flex justify-center">
              <button type="button" className="btn btn-leaf anim-pop pointer-events-auto" onClick={invite}>
                <ShareIcon /> {t("Invite friends")}
              </button>
            </div>
          )}
          {(inLobby || (inArena && arenaView?.stage !== "results")) && (
            <Joystick onChange={controller.setJoystick} seeThrough={inArena} />
          )}
          {inLobby && zone && !wardrobeOpen && (
            <UseButton zone={zone} seated={tower?.seats.length ?? 0} seats={TOWER_SEATS} isLeader={isLeader} ready={myReady} waiting={guests.length - readyCount} onUse={interact} />
          )}
          {inLobby && wardrobeOpen && (
            <WardrobeDrawer profile={profile} onEquip={equip} onClose={() => setWardrobeOpen(false)} />
          )}
        </div>
      )}
    </main>
  );
}
