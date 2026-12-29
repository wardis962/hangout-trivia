import type { Performance } from "@/components/lobby/Avatar";
import { stageSpot } from "@/components/lobby/stage";
import type { HotPotatoView, PlayerPublic } from "@/shared/types";

/** What every character does on stage during Hot Potato. */
export function hotPotatoStage(players: PlayerPublic[], view: HotPotatoView): Map<string, Performance> {
  const best = view.scores[0]?.score ?? 0;
  const potato = view.heat === 3 ? "🔥" : "🥔";
  return new Map(
    players.map((p, i): [string, Performance] => {
      const id = p.playerId;
      const act: Performance = { spot: stageSpot(i, players.length), pose: "idle", bubble: null, tone: "neutral" };
      if (view.stage === "ready" || view.stage === "hold") {
        if (id === view.holderId) {
          act.pose = view.stage === "hold" && view.heat > 1 ? "panic" : "thinking";
          act.bubble = view.rejected?.text ?? potato;
          act.tone = view.rejected ? "bad" : "neutral";
          act.badge = potato;
        } else if (id === view.last?.playerId && view.last.kind === "passed") {
          // Safe for now.
          act.pose = "cheer";
          act.bubble = view.last.answer;
          act.tone = "good";
        } else if (id === view.nextId) act.pose = "thinking";
      } else if (view.stage === "boom") {
        const points = view.gained.find((g) => g.playerId === id)?.points ?? 0;
        const lost = id === view.lostId;
        act.pose = lost ? "slump" : points > 0 ? "cheer" : "idle";
        act.bubble = lost ? "💥" : points > 0 ? `+${points}` : null;
        act.tone = lost ? "bad" : "good";
        if (lost) act.badge = "🔥";
      } else {
        const score = view.scores.find((s) => s.playerId === id)?.score ?? 0;
        const won = best > 0 && score === best;
        act.pose = won ? "cheer" : "idle";
        act.bubble = won ? `🏆 ${score}` : `${score}`;
        act.tone = won ? "good" : "neutral";
      }
      return [id, act];
    }),
  );
}
