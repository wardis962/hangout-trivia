"use client";

import { useCallback, useEffect, useState } from "react";
import type { BoardAction, BoardSetup, BoardView } from "@/shared/board";
import { getSocket } from "@/lib/socket";

/** For this tab only: a refresh goes on with the game, a new tab starts fresh. */
const KEY = "hangout-trivia:board";

function savedId(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function saveId(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(KEY, id);
    else sessionStorage.removeItem(KEY);
  } catch {
    // storage blocked: the game works, it just does not survive a refresh
  }
}

export interface BoardLink {
  view: BoardView | null;
  /** Still finding out whether there is a game to go on with. */
  loading: boolean;
  offline: boolean;
  start: (setup: BoardSetup, onError: () => void) => void;
  act: (action: BoardAction) => void;
  leave: () => void;
}

export function useBoard(): BoardLink {
  const [view, setView] = useState<BoardView | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const socket = getSocket();
    const open = (): void => {
      setOffline(false);
      const boardId = savedId();
      if (!boardId) return setLoading(false);
      socket.emit("board:open", { boardId }, (result) => {
        if (result.ok) setView(result.data);
        else {
          // Too long ago, or the server restarted.
          saveId(null);
          setView(null);
        }
        setLoading(false);
      });
    };
    // A board that was left keeps ticking for a moment. Its news is not for this screen any more.
    const onState = (next: BoardView): void => {
      setView((now) => (now?.id === next.id ? next : now));
    };
    const onLost = (): void => setOffline(true);
    socket.on("connect", open);
    socket.on("connect_error", onLost);
    socket.on("disconnect", onLost);
    socket.on("board:state", onState);
    if (socket.connected) open();
    else socket.connect();
    return () => {
      socket.off("connect", open);
      socket.off("connect_error", onLost);
      socket.off("disconnect", onLost);
      socket.off("board:state", onState);
    };
  }, []);

  const start = useCallback((setup: BoardSetup, onError: () => void): void => {
    getSocket().timeout(5000).emit("board:start", setup, (err, result) => {
      if (err || !result.ok) return onError();
      saveId(result.data.id);
      setView(result.data);
    });
  }, []);
  const act = useCallback((action: BoardAction): void => void getSocket().emit("board:act", action, () => undefined), []);
  const leave = useCallback((): void => {
    // Stops the clock of the round nobody is playing any more.
    getSocket().emit("board:act", { kind: "pause", on: true }, () => undefined);
    saveId(null);
    setView(null);
  }, []);

  return { view, loading, offline, start, act, leave };
}
