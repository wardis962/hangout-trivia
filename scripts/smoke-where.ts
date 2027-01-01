// Checks the rules of Where in Jordan? and plays a short match on its own fast server. Run: npm run smoke:where
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { io, type Socket } from "socket.io-client";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import { isOnMap, kmBetween, pointsFor } from "../src/shared/whereInJordan";
import { PLACES } from "../src/server/data/places";
import { placeKey, whereInJordan } from "../src/server/modes/whereInJordan";
import type { Ack, ClientToServerEvents, PlayerPublic, RoomCode, ServerToClientEvents, WhereInJordanView } from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type State = ReturnType<typeof whereInJordan.init>;

const PORT = 3996;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

function look(state: State, id = "a"): WhereInJordanView {
  const view = whereInJordan.getView(state, id, 0);
  if (view.modeId !== "where-in-jordan") throw new Error("wrong view");
  return view;
}

const player = (id: string): PlayerPublic =>
  ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });

function ruleChecks(): void {
  console.log("places");
  check("at least 20 per map", (["jordan", "amman"] as const).every((m) => PLACES.filter((p) => p.map === m).length >= 20));
  check("every photo exists", PLACES.every((p) => existsSync(`public/places/${p.photo}.webp`)));
  check("no photo twice", new Set(PLACES.map((p) => p.photo)).size === PLACES.length);
  check("every place is on its map", PLACES.every((p) => isOnMap(p.map, p)));
  check("every photo has a credit and a source", PLACES.every((p) => p.credit.length > 10 && p.source.startsWith("https://")));

  console.log("map");
  const km = kmBetween({ lat: 31.95, lon: 35.93 }, { lat: 29.53, lon: 35.0 });
  check("Amman to Aqaba is about 280 km", km > 270 && km < 295, km);
  check("points fall with distance", pointsFor("jordan", 0) === 100 && pointsFor("jordan", 50) > pointsFor("jordan", 100) && pointsFor("jordan", 400) < 5);

  console.log("rules");
  const online = new Set(["a", "b"]);
  const none = new Map();
  const start = whereInJordan.init([player("a"), player("b")], {}, 0);
  check("the two maps take turns", start.places.every((p, i) => p.map === (i % 2 === 0 ? "jordan" : "amman")));
  const place = start.places[0];
  const target = { lat: place.lat, lon: place.lon };
  const far = { lat: 29.3, lon: 38.5 };
  check("nothing gives the place away while guessing", look(start).answer === null && !JSON.stringify(look(start)).includes(place.name));
  check("a pin off the map is refused", whereInJordan.handleAction(start, "a", { lat: 10, lon: 10, lock: false }, 1) === start);
  check("so is nonsense", [null, "x", {}, { lat: "31", lon: 35 }, { lat: NaN, lon: 35 }].every((bad) => whereInJordan.handleAction(start, "a", bad, 1) === start));
  check("a stranger cannot play", whereInJordan.handleAction(start, "zz", { ...far, lock: true }, 1) === start);
  const moved = whereInJordan.handleAction(whereInJordan.handleAction(start, "a", { ...far, lock: false }, 1), "a", { ...target, lock: true }, 2);
  check("you can move your pin until you lock it", moved.pins.get("a")?.lat === target.lat);
  check("then it stays", whereInJordan.handleAction(moved, "a", { ...far, lock: false }, 3) === moved);
  check("others see that you are ready, not where", look(moved, "b").lockedIds.join() === "a" && look(moved, "b").guesses.length === 0 && look(moved, "b").myPin === null);
  check("the round waits for everyone", whereInJordan.tick(moved, 5, online, none) === moved);
  check("but not for people who left", whereInJordan.tick(moved, 5, new Set(["a"]), none).stage === "reveal");
  const both = whereInJordan.tick(whereInJordan.handleAction(moved, "b", { ...far, lock: true }, 6), 7, online, none);
  const [first, second] = look(both).guesses;
  check("all locked ends the round", both.stage === "reveal" && look(both).answer?.name === place.name);
  check("closest gets full points and the bonus", first.playerId === "a" && first.closest && first.points === 125, first);
  check("further off gets less", second.points < 60 && !second.closest, second);
  const late = whereInJordan.tick(start, start.deadline + 400, online, none);
  check("time running out ends it too, without points", late.stage === "reveal" && look(late).scores.every((s) => s.score === 0));
  check("no pins once it is over", whereInJordan.handleAction(late, "a", { ...far, lock: true }, start.deadline + 401) === late);
  let end = both;
  for (let i = 0; i < 40 && end.stage !== "results"; i++) end = whereInJordan.tick(end, end.deadline + 400, online, none);
  check("ends after 8 photos with a winner", end.stage === "results" && look(end).round === 8 && look(end).scores[0].playerId === "a");
  const seen = new Map(PLACES.slice(0, 20).map((p, i) => [placeKey(p), i + 1]));
  const fresh = whereInJordan.init([player("a")], {}, 0, [seen]);
  check("photos you have seen come last", fresh.places.every((p) => !seen.has(placeKey(p))));
}

const call = <T>(run: (cb: (r: Ack<T>) => void) => void): Promise<Ack<T>> => new Promise(run);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function match(): Promise<void> {
  console.log("full match");
  const [a, b] = await Promise.all(
    [0, 1].map(() => new Promise<Client>((resolve) => {
      const s: Client = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
      s.once("connect", () => resolve(s));
    })),
  );
  let view: WhereInJordanView | null = null;
  a.on("mode:state", (v) => {
    if (v.modeId === "where-in-jordan") view = v;
  });
  const until = async (test: (v: WhereInJordanView) => boolean): Promise<WhereInJordanView> => {
    for (let i = 0; i < 400; i++) {
      if (view && test(view)) return view;
      await sleep(20);
    }
    throw new Error("timed out waiting for a game view");
  };
  const created = await call<{ code: RoomCode }>((cb) => a.emit("room:create", { playerId: "where-leader-001", nickname: "A" }, cb));
  if (!created.ok) throw new Error("create failed");
  await call((cb) => b.emit("room:join", { code: created.data.code, playerId: "where-guest-0002", nickname: "B" }, cb));
  b.emit("player:ready", { ready: true });
  await sleep(100);
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "where-in-jordan" }, cb));
  check("leader starts the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);
  for (let round = 1; round <= 8; round++) {
    const now = await until((v) => v.stage === "guess" && v.round === round);
    const place = PLACES.find((p) => now.photo.includes(p.photo));
    if (!place) throw new Error("unknown photo");
    const sent = await call((cb) => a.emit("mode:pin", { lat: place.lat, lon: place.lon, lock: true }, cb));
    const sentB = await call((cb) => b.emit("mode:pin", { ...(place.map === "jordan" ? { lat: 33, lon: 38.5 } : { lat: 32.3, lon: 36.4 }), lock: true }, cb));
    if (!sent.ok || !sentB.ok) throw new Error(`round ${round} on ${place.map}: pin refused`);
    await until((v) => v.stage !== "guess" && v.round === round);
  }
  const done = await until((v) => v.stage === "results");
  check("A was right every time and wins", done.scores[0].playerId === "where-leader-001" && done.scores[0].score === 1000, done.scores);
  check("back to the lounge", (await call((cb) => a.emit("leader:backToLobby", cb))).ok);
  a.disconnect();
  b.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", WJ_REVEAL_MS: "300" },
  stdio: "inherit",
});

Promise.resolve()
  .then(ruleChecks)
  .then(match)
  .catch((err: unknown) => {
    failures++;
    console.error(err);
  })
  .finally(() => {
    server.kill();
    console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
