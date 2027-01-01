// Checks the rules of Bluff and plays a short match on its own fast server. Run: npm run smoke:bluff
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import { BLUFFS } from "../src/server/data/bluffQuestions";
import { bluff, bluffKey, isTruth, tidy } from "../src/server/modes/bluff";
import { ANSWER_MAX_LENGTH, type Ack, type BluffView, type ClientToServerEvents, type PlayerPublic, type RoomCode, type ServerToClientEvents } from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type State = ReturnType<typeof bluff.init>;

const PORT = 3995;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

function look(state: State, id = "a"): BluffView {
  const view = bluff.getView(state, id, 0);
  if (view.modeId !== "bluff") throw new Error("wrong view");
  return view;
}

const player = (id: string): PlayerPublic =>
  ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });

const none = new Map();

function ruleChecks(): void {
  console.log("questions");
  const bad = (test: (q: (typeof BLUFFS)[number]) => boolean): string[] => BLUFFS.filter(test).map((q) => q.prompt);
  check("enough for 10 matches", BLUFFS.length >= 60, BLUFFS.length);
  check("no question twice", new Set(BLUFFS.map((q) => q.prompt)).size === BLUFFS.length);
  check("exactly one gap each", bad((q) => q.prompt.split("____").length !== 2).length === 0, bad((q) => q.prompt.split("____").length !== 2));
  check("at least 5 prepared lies each", bad((q) => q.decoys.length < 5).length === 0);
  const leaky = bad((q) => q.decoys.some((d) => isTruth(d, q)));
  check("no prepared lie is the truth", leaky.length === 0, leaky);
  const long = bad((q) => [q.truth.split("|")[0], ...q.decoys].some((t) => t.length > ANSWER_MAX_LENGTH) || q.fact.length > 110);
  check("everything fits on the screen", long.length === 0, long);

  console.log("writing");
  const online = new Set(["a", "b", "c"]);
  const fixed = BLUFFS.find((q) => q.truth === "Dog");
  if (!fixed) throw new Error("question is gone");
  const start: State = { ...bluff.init(["a", "b", "c"].map(player), {}, 0), questions: BLUFFS.filter((q) => q !== fixed).slice(0, 5) };
  start.questions.unshift(fixed);
  const say = (s: State, id: string, text: unknown): State => bluff.handleAction(s, id, text, 1);
  check("six questions", bluff.init([player("a")], {}, 0).questions.length === 6);
  check("the truth stays secret", !JSON.stringify(look(start)).toLowerCase().includes("pickles") && look(start).options.length === 0 && look(start).truth === null);
  check("empty text and nonsense are refused", ["", "   ", "...", 5, null, {}].every((t) => say(start, "a", t) === start));
  check("a stranger cannot play", say(start, "zz", "Cow") === start);
  for (const text of ["dog", "Dogs", " a DOG! ", "a big dog"]) {
    const caught = say(start, "a", text);
    check(`"${text}" is the truth, so try again`, look(caught).tooTrue && look(caught).myLie === null && look(caught).doneIds.length === 0);
    check("  and only you are told", !look(caught, "b").tooTrue);
  }
  const one = say(say(start, "a", "dog"), "a", "a purple Cow.");
  check("a lie is accepted after that", look(one).myLie === "a purple Cow." && !look(one).tooTrue);
  check("and is final", say(one, "a", "Horse") === one);
  check("friends see that you are ready, not what you wrote", look(one, "b").doneIds.join() === "a" && !JSON.stringify(look(one, "b")).includes("Cow"));
  check("waits for everyone", bluff.tick(one, 5, online, none) === one);
  check("but not for people who left", bluff.tick(one, 5, new Set(["a"]), none).stage === "vote");

  const about = (truth: string): (typeof BLUFFS)[number] => ({ ...fixed, truth });
  check("small typos of the truth are caught", isTruth("unicron", about("Unicorn")) && isTruth("Guinea pigg", about("Guinea pig")) && isTruth("some fruit flys", about("Fruit flies|fruit fly")));
  check("but not other words", !isTruth("socks", about("Rocks")) && !isTruth("cart", about("Cat")) && !isTruth("category", about("Cat")) && !isTruth("قطة", about("Cat")));

  console.log("voting");
  check("one look for all lines", tidy("  the  purple cow. ") === "PURPLE COW" && tidy("“A Cow”") === "COW" && tidy("The") === "THE");
  const vote = bluff.tick(say(say(one, "b", "Purple cows"), "c", "Astronaut"), 5, online, none);
  const list = look(vote).options;
  const at = (text: string): number => list.findIndex((o) => o.text === text);
  check("everyone done starts the vote", vote.stage === "vote");
  check("five lines: truth, two lies, two prepared", list.length === 5 && at("DOG") >= 0 && at("PURPLE COW") >= 0 && at("ASTRONAUT") >= 0, list);
  check("same lie from two people is one line", list.filter((o) => o.text.includes("COW")).length === 1 && list[at("PURPLE COW")].mine && look(vote, "b").options[at("PURPLE COW")].mine);
  check("nothing shows who wrote what or which is true", look(vote, "c").truth === null && look(vote, "c").fact === null && look(vote, "c").options.every((o) => o.authorIds.length === 0 && o.voterIds.length === 0));
  const pick = (s: State, id: string, option: unknown): State => bluff.handleAction(s, id, { option }, 6);
  check("not your own lie", pick(vote, "a", at("PURPLE COW")) === vote && pick(vote, "b", at("PURPLE COW")) === vote);
  check("nonsense votes are refused", [-1, 99, 1.5, "0", null, NaN].every((v) => pick(vote, "a", v) === vote) && say(vote, "a", "text") === vote);
  const two = pick(pick(vote, "a", at("DOG")), "b", at("ASTRONAUT"));
  check("a vote is final and stays secret", pick(two, "a", at("ASTRONAUT")) === two && look(two, "c").options.every((o) => o.voterIds.length === 0) && look(two, "c").myVote === null);
  check("the order does not change", JSON.stringify(look(two).options.map((o) => o.text)) === JSON.stringify(list.map((o) => o.text)));

  console.log("points");
  const lies = bluff.tick(pick(two, "c", at("PURPLE COW")), 7, online, none);
  check("first the lies are opened", look(lies).stage === "reveal" && look(lies).options[at("PURPLE COW")].authorIds.join() === "a,b" && look(lies).options[at("DOG")].voterIds.join() === "a");
  check("without the truth or any points", look(lies).truth === null && look(lies).fact === null && look(lies).gained.length === 0 && look(lies).scores.every((s) => s.score === 0));
  check("it takes a moment", bluff.tick(lies, 100, online, none) === lies);
  const shown = bluff.tick(lies, lies.deadline, online, none);
  const points = Object.fromEntries(look(shown).gained.map((g) => [g.playerId, g.points]));
  check("100 for the truth, 50 for each friend you fool", points.a === 150 && points.b === 50 && points.c === 50, points);
  check("then the truth is out", look(shown).truth === at("DOG") && look(shown).fact !== null);
  check("no more actions", pick(shown, "a", 0) === shown && say(shown, "a", "x") === shown);
  const quiet = bluff.tick(start, start.deadline + 400, online, none);
  check("nobody writes: the game fills the list", quiet.stage === "vote" && quiet.options.length === 5);
  const nobody = bluff.tick(quiet, quiet.deadline + 400, online, none);
  check("nobody votes: no points", nobody.stage === "reveal" && look(nobody).scores.every((s) => s.score === 0));
  let end = shown;
  for (let i = 0; i < 60 && end.stage !== "results"; i++) end = bluff.tick(end, end.deadline + 400, online, none);
  check("ends after 6 rounds with a winner", end.stage === "results" && look(end).round === 6 && look(end).scores[0].playerId === "a");

  const many = Array.from({ length: 12 }, (_, i) => `p${i}`);
  let full: State = bluff.init(many.map(player), {}, 0);
  for (const [i, id] of many.entries()) full = say(full, id, `lie number ${"abcdefghijkl"[i].repeat(4)}`);
  check("12 players: 13 lines", bluff.tick(full, 5, new Set(many), none).options.length === 13);
  const seen = new Map(BLUFFS.slice(0, 40).map((q, i) => [bluffKey(q), i + 1]));
  check("questions you have seen come last", bluff.init([player("a")], {}, 0, [seen]).questions.every((q) => !seen.has(bluffKey(q))));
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
  let view: BluffView | null = null;
  a.on("mode:state", (v) => {
    if (v.modeId === "bluff") view = v;
  });
  const until = async (test: (v: BluffView) => boolean): Promise<BluffView> => {
    for (let i = 0; i < 400; i++) {
      if (view && test(view)) return view;
      await sleep(20);
    }
    throw new Error("timed out waiting for a game view");
  };
  const created = await call<{ code: RoomCode }>((cb) => a.emit("room:create", { playerId: "bluff-leader-001", nickname: "A" }, cb));
  if (!created.ok) throw new Error("create failed");
  await call((cb) => b.emit("room:join", { code: created.data.code, playerId: "bluff-guest-0002", nickname: "B" }, cb));
  b.emit("player:ready", { ready: true });
  await sleep(100);
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "bluff" }, cb));
  check("leader starts the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);
  for (let round = 1; round <= 6; round++) {
    const now = await until((v) => v.stage === "write" && v.round === round);
    const question = BLUFFS.find((q) => q.prompt === now.prompt);
    if (!question) throw new Error("unknown question");
    const lies = await Promise.all([a, b].map((s, i) => call((cb) => s.emit("mode:answer", { text: `secret lie ${"xy"[i]}${"xy"[i]}` }, cb))));
    const list = await until((v) => v.stage === "vote" && v.round === round);
    const truth = list.options.findIndex((o) => o.text === tidy(question.truth.split("|")[0]));
    const lie = list.options.findIndex((o) => o.mine);
    const votes = await Promise.all([a, b].map((s, i) => call((cb) => s.emit("mode:vote", { option: i === 0 ? truth : lie }, cb))));
    if (![...lies, ...votes].every((r) => r.ok)) throw new Error(`round ${round}: something was refused`);
    await until((v) => v.stage !== "vote" && v.round === round);
  }
  const done = await until((v) => v.stage === "results");
  check("A finds every truth and fools B every time", done.scores[0].playerId === "bluff-leader-001" && done.scores[0].score === 900 && done.scores[1].score === 0, done.scores);
  check("back to the lounge", (await call((cb) => a.emit("leader:backToLobby", cb))).ok);
  a.disconnect();
  b.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", BL_REVEAL_MS: "200" },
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
