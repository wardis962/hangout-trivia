// What a player can do with their account. The server answers, and then sends the new coins and items by itself.
import type { AccountError, AccountResult } from "@/shared/account";
import type { CosmeticKind } from "@/shared/cosmetics";
import { getSocket, isKnown, type AppSocket } from "./socket";
import { startOver } from "./profile";

const WAIT_MS = 6_000;
const OFFLINE: AccountResult = { ok: false, error: "OFFLINE" };

/** Runs once the server knows who we are. Calls `onFail` instead when it cannot be reached. */
export function whenKnown(run: () => void, onFail: () => void): void {
  const socket = getSocket();
  if (isKnown()) return run();
  const stop = (): void => {
    clearTimeout(timer);
    socket.off("account:hello", good);
    socket.off("connect_error", bad);
  };
  const good = (): void => {
    stop();
    run();
  };
  const bad = (): void => {
    stop();
    onFail();
  };
  const timer = setTimeout(bad, WAIT_MS * 2);
  socket.on("account:hello", good);
  socket.on("connect_error", bad);
  if (!socket.connected) socket.connect();
}

function ask(send: (socket: AppSocket, ack: (result: AccountResult) => void) => void): Promise<AccountResult> {
  return new Promise((resolve) => {
    whenKnown(
      () => {
        const timer = setTimeout(() => resolve(OFFLINE), WAIT_MS);
        send(getSocket(), (result) => {
          clearTimeout(timer);
          resolve(result);
        });
      },
      () => resolve(OFFLINE),
    );
  });
}

export const buyItem = (kind: CosmeticKind, id: string): Promise<AccountResult> => ask((socket, ack) => socket.emit("account:buy", { kind, id }, ack));

export const saveAccount = (username: string, pin: string): Promise<AccountResult> => ask((socket, ack) => socket.emit("account:save", { username, pin }, ack));

/** Waits until this browser is the other player. */
export async function logIn(username: string, pin: string): Promise<AccountResult> {
  const result = await ask((socket, ack) => socket.emit("account:login", { username, pin }, ack));
  if (!result.ok) return result;
  const socket = getSocket();
  socket.disconnect();
  return new Promise((resolve) => whenKnown(() => resolve(result), () => resolve(OFFLINE)));
}

export async function logOut(): Promise<AccountResult> {
  const result = await ask((socket, ack) => socket.emit("account:logout", ack));
  if (result.ok) {
    getSocket().disconnect();
    startOver();
  }
  return result;
}

export type { AccountError };
