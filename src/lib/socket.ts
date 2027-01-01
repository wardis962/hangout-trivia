import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@/shared/types";
import { adoptAccount, sayHello } from "./profile";

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: AppSocket | null = null;
/** The server has said who we are on this connection. "guest": nobody it knows. */
let known: "account" | "guest" | null = null;

/** Ready to be used: connected, and the server has answered `account:hello`. */
export const isKnown = (): boolean => known !== null;
export const hasAccount = (): boolean => known === "account";

/** Module-level singleton. Browser only. Defaults to the page's host on :3001 so phones on the LAN work. */
export function getSocket(): AppSocket {
  if (!socket) {
    const url =
      process.env.NEXT_PUBLIC_SOCKET_URL ?? `${window.location.protocol}//${window.location.hostname}:3001`;
    const made: AppSocket = io(url, { autoConnect: false, auth: (send) => send(sayHello()) });
    socket = made;
    // Before any page listens, so they all see the right player.
    made.on("account:hello", (account) => {
      known = account ? "account" : "guest";
      if (account) adoptAccount(account);
    });
    made.on("account:state", adoptAccount);
    made.on("disconnect", (reason) => {
      known = null;
      // After a login or logout the server ends the connection: come back as the other player.
      if (reason === "io server disconnect") made.connect();
    });
  }
  return socket;
}
