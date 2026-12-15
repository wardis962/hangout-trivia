import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@/shared/types";

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: AppSocket | null = null;

/** Module-level singleton. Browser only. Defaults to the page's host on :3001 so phones on the LAN work. */
export function getSocket(): AppSocket {
  if (!socket) {
    const url =
      process.env.NEXT_PUBLIC_SOCKET_URL ?? `${window.location.protocol}//${window.location.hostname}:3001`;
    socket = io(url, { autoConnect: false });
  }
  return socket;
}
