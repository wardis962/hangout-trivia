// Tells the server when the game goes off this screen: another app, another tab, or another window on a laptop.
import { useEffect } from "react";
import { getSocket } from "./socket";

let away = false;
/** The page is being closed or reloaded. That is leaving, not looking something up. */
let closing = false;

/** Also after a reconnect: the server starts from "here". */
export function sendAway(): void {
  const socket = getSocket();
  // Without a connection it would be kept and arrive much later.
  if (socket.connected) socket.emit("player:away", { away });
}

function set(next: boolean): void {
  if (closing || next === away) return;
  away = next;
  sendAway();
}

export function useAway(): void {
  useEffect(() => {
    const look = (): void => set(document.hidden);
    // Next to another app on a split screen, or behind another window, the page is not hidden.
    const blur = (): void => set(true);
    // Some browsers forget to say that they have the focus again. Whoever touches the game is here.
    const close = (): void => void (closing = true);
    const show = (): void => {
      closing = false;
      look();
    };
    const back = ["focus", "pointerdown", "keydown"] as const;
    document.addEventListener("visibilitychange", look);
    window.addEventListener("blur", blur);
    window.addEventListener("pagehide", close);
    window.addEventListener("pageshow", show);
    for (const name of back) window.addEventListener(name, look);
    look();
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pagehide", close);
      window.removeEventListener("pageshow", show);
      for (const name of back) window.removeEventListener(name, look);
    };
  }, []);
}
