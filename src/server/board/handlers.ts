import type { Ack } from "../../shared/types";
import type { TypedServer } from "../socketHandlers";
import { actOnBoard, detachBoard, openBoard, startBoard, tickBoards } from "./store";

/** Clients can send anything; only call an ack that really is a function. */
function answer<T>(ack: unknown, result: Ack<T>): void {
  if (typeof ack === "function") (ack as (result: Ack<T>) => void)(result);
}

/** Team Match on one screen. It needs no room, so it stays out of the way of everything else. */
export function registerBoardHandlers(io: TypedServer): void {
  setInterval(() => {
    for (const { socketId, view } of tickBoards(Date.now())) io.to(socketId).emit("board:state", view);
  }, 200).unref();

  io.on("connection", (socket) => {
    socket.on("board:start", (payload, ack) => answer(ack, startBoard(payload, socket.id, Date.now(), socket.data.accountId)));
    socket.on("board:open", (payload, ack) => answer(ack, openBoard(payload, socket.id, Date.now())));
    socket.on("board:act", (payload, ack) => {
      const view = actOnBoard(payload, socket.id, Date.now());
      if (view) socket.emit("board:state", view);
      answer(ack, view ? { ok: true, data: null } : { ok: false, error: "BAD_PHASE" });
    });
    socket.on("disconnect", () => detachBoard(socket.id, Date.now()));
  });
}
