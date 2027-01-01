// Checks the auto-correct, the rules and a full match of Through the Roof! on its own fast server. Run: npm run smoke:roof
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { TIERS, TIER_ORDER, flightOf, floorOf, landsAt } from "../src/shared/throughTheRoof";
import type { Ack, ClientToServerEvents, PlayerPublic, RoomCode, ServerToClientEvents, ThroughTheRoofView } from "../src/shared/types";
import { RARE_PROMPTS } from "../src/server/data/rare";
import type { RarePrompt } from "../src/server/data/rare/types";
import { buildIndex, safest, type RareAnswer } from "../src/server/modes/answerIndex";
import { indexOf, throughTheRoof } from "../src/server/modes/throughTheRoof";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";

const PORT = 3991;
type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
let failures = 0;
function check(what: string, ok: boolean, detail?: unknown): void {
  console.log(`${ok ? "  ok " : "FAIL "} ${what}`);
  if (!ok) {
    failures++;
    if (detail !== undefined) console.log("      ", JSON.stringify(detail)?.slice(0, 600));
  }
}

const TOY: RarePrompt = {
  prompt: "Name a chocolate bar",
  level: 1,
  tiers: { common: "Snickers, Twix, Mars, Kit Kat", good: "Galaxy, Milky Way, Hershey's, Toblerone", rare: "Lion, Marz, Kunafa bar|كنافة", ultra: "Daim" },
  golden: "Curly Wurly",
  goldenFact: "It is a braid.",
};

function typing(): void {
  console.log("auto-correct");
  const index = buildIndex(TOY);
  const read = (text: string): string => {
    const f = index.find(text);
    return f.kind === "hit" ? `${f.answer.name}${f.corrected ? "*" : ""}` : f.kind === "maybe" ? `?${f.options.map((o) => o.name).join("/")}` : "-";
  };
  const cases: Record<string, string> = {
    snickers: "Snickers", " SNICKERS! ": "Snickers", "snickers bar": "Snickers", snikers: "Snickers*", sinckers: "Snickers*", snickerss: "Snickers*",
    kitkat: "Kit Kat", "kit-kat": "Kit Kat", hersheys: "Hershey's", "Hershey’s": "Hershey's", milkyway: "Milky Way", toblorone: "Toblerone*",
    galxay: "Galaxy*", "الكنافة": "Kunafa bar", "كنافه": "Kunafa bar", knafeh: "?Kunafa bar", twxi: "?Twix", curly: "?Curly Wurly", "snickers with nuts": "?Snickers", "a big toblerone": "?Toblerone", "my kit kat": "?Kit Kat",
    chocolate: "-", banana: "-", "": "-", "???": "-",
  };
  for (const [text, want] of Object.entries(cases)) check(`"${text}" -> ${want}`, read(text) === want, read(text));
  const doubt = index.find("mras");
  check("in doubt it asks, and then takes the common one", doubt.kind === "maybe" && safest(doubt.options)?.name === "Mars", doubt);
  const top = index.find("curly");
  check("a top answer needs a yes", top.kind === "maybe" && safest(top.options) === null, top);
}

const player = (id: string): PlayerPublic => ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });

function rules(): void {
  console.log("rules");
  const online = new Set(["a", "b"]);
  const people = [player("a"), player("b")];
  const game = throughTheRoof;
  const begin = game.init(people, {}, 0);
  check("7 rounds, 5 in a match", begin.prompts.length === 7 && game.init(people, { short: true }, 0).prompts.length === 5);
  const answers = indexOf(begin.prompts[0]).answers;
  const of = (tier: string): string => answers.find((a) => a.tier === tier)?.name ?? "";
  let s = game.handleAction(begin, "a", "qqqqzzzz", 1);
  const view = (id: string): ThroughTheRoofView => game.getView(s, id, 2) as ThroughTheRoofView;
  check("an unknown word does not count, and only its owner hears about it", view("a").myTry?.options.length === 0 && view("b").myTry === null && view("a").doneIds.length === 0);
  s = game.handleAction(s, "a", of("golden"), 3);
  check("the next try counts", view("a").myAnswer?.name === of("golden") && view("a").myTry === null);
  check("nobody learns how rare it is, or what others said", !JSON.stringify(view("a")).includes('"golden"') && view("a").goldenFact === null && !JSON.stringify(view("b")).includes(of("golden")), view("b"));
  check("no second answer", game.handleAction(s, "a", of("common"), 4) === s);
  check("strangers and nonsense are ignored", game.handleAction(s, "x", "Twix", 4) === s && game.handleAction(s, "b", { a: 1 }, 4) === s);
  s = game.handleAction(s, "b", of("common"), 5);
  s = game.tick(s, 6, online, new Map());
  check("everybody answered: launch", s.stage === "launch");
  check("golden 100, common 10", s.scores.get("a") === 100 && s.scores.get("b") === 10, [...s.scores]);
  check("best answer first", view("b").jumps[0].playerId === "a" && view("b").goldenFact === begin.prompts[0].goldenFact);
  const plain = game.tick({ ...begin, given: new Map(["a", "b"].map((id) => [id, { answer: answers.find((a) => a.tier === "common") as RareAnswer, corrected: false }])) }, 6, online, new Map());
  const shown = JSON.stringify(game.getView(plain, "a", 7));
  check("the best answers nobody gave stay secret", plain.stage === "launch" && !shown.includes(of("golden")) && !shown.includes(begin.prompts[0].goldenFact), shown);
  const next = game.handleAction(game.handleAction(s, "a", Symbol("x"), 7), "a", "Twix", 7);
  check("answers after the launch are ignored", next === s);
  const late = game.tick(game.handleAction(begin, "a", of("rare"), 1), 25_000 + 800, online, new Map());
  check("time is up: no answer is worth nothing", late.stage === "launch" && late.scores.get("b") === 0 && late.scores.get("a") === 60);
  const same = game.tick(game.handleAction(game.handleAction(begin, "a", of("good"), 1), "b", of("good"), 1), 2, online, new Map());
  check("the same answer pays both", same.scores.get("a") === 30 && same.scores.get("b") === 30);

  const all = flightOf([null, ...TIER_ORDER]);
  check("the camera goes up floor by floor", all.stops.length === 5 && all.stops.every((x, i) => x.leaveAt > x.burstAt && (i === 0 || x.burstAt > all.stops[i - 1].leaveAt)));
  check("even the longest launch stays under 8 seconds", all.endAt < 8, all.endAt);
  check("a round of common answers is quick", flightOf(["common"]).endAt < 2.5);
  check("nobody lands after the end", TIER_ORDER.every((t) => landsAt(all, t) <= all.endAt) && floorOf(null) === 0);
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
  let view: ThroughTheRoofView | null = null;
  let leaks = 0;
  let payouts = 0;
  b.on("room:state", (r) => (payouts = Math.max(payouts, r.payouts.length)));
  b.on("mode:state", (v) => {
    if (v.modeId !== "through-the-roof") return;
    view = v;
    if (v.stage === "answer" && (v.jumps.length > 0 || v.goldenFact !== null || /"tier"|"points"/.test(JSON.stringify(v)))) leaks++;
  });
  const until = async (test: (v: ThroughTheRoofView) => boolean): Promise<ThroughTheRoofView> => {
    for (let i = 0; i < 400; i++) {
      if (view && test(view)) return view;
      await sleep(20);
    }
    throw new Error("timed out waiting for a game view");
  };
  const created = await call<{ code: RoomCode }>((cb) => a.emit("room:create", { playerId: "roof-leader-0001", nickname: "A" }, cb));
  if (!created.ok) throw new Error("create failed");
  await call((cb) => b.emit("room:join", { code: created.data.code, playerId: "roof-guest-00002", nickname: "B" }, cb));
  b.emit("player:ready", { ready: true });
  await sleep(100);
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "through-the-roof" }, cb));
  check("leader starts the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);
  let expected = 0;
  for (let round = 1; round <= 7; round++) {
    const now = await until((v) => v.stage === "answer" && v.round === round);
    const prompt = RARE_PROMPTS.find((p) => p.prompt === now.prompt);
    if (!prompt) throw new Error("unknown question");
    const tier = TIER_ORDER[round % 5];
    const mine = indexOf(prompt).answers.find((x) => x.tier === tier);
    if (!mine) throw new Error("no answer in this tier");
    if (!(await call((cb) => b.emit("mode:answer", { text: mine.name.toUpperCase() }, cb))).ok) throw new Error(`round ${round}: answer refused`);
    await call((cb) => a.emit("mode:answer", { text: indexOf(prompt).answers[0].name }, cb));
    const shown = await until((v) => v.stage !== "answer" && v.round === round);
    expected += TIERS[tier].points;
    if (shown.jumps.find((j) => j.playerId === "roof-guest-00002")?.tier !== tier) throw new Error(`round ${round}: wrong tier`);
  }
  check("B's phone never got anything before the launch", leaks === 0, leaks);
  const done = await until((v) => v.stage === "results");
  check("points add up over 7 rounds", done.scores.find((x) => x.playerId === "roof-guest-00002")?.score === expected, done.scores);
  await sleep(300);
  check("coins are paid", payouts > 0, payouts);
  a.disconnect();
  b.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", TR_REVEAL_MS: "300" },
  stdio: "inherit",
});

Promise.resolve()
  .then(typing)
  .then(rules)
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
