// Checks the rules of How Much? and plays a short match on its own fast server. Run: npm run smoke:much
import { spawn } from "node:child_process";
import { io, type Socket } from "socket.io-client";
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import { CLOSEST_BONUS, EXACT_BONUS, distance, formatNumber, layoutLine, parseGuess, pointsFor, withUnit } from "../src/shared/howMuch";
import { NUMBER_QUESTIONS } from "../src/server/data/howMuchQuestions";
import { howMuch, questionKey } from "../src/server/modes/howMuch";
import type { Ack, ClientToServerEvents, HowMuchView, PlayerPublic, RoomCode, ServerToClientEvents } from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type State = ReturnType<typeof howMuch.init>;

const PORT = 3994;
let failures = 0;

function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}`, detail ?? "");
  }
}

function look(state: State, id = "a"): HowMuchView {
  const view = howMuch.getView(state, id, 0);
  if (view.modeId !== "how-much") throw new Error("wrong view");
  return view;
}

const player = (id: string): PlayerPublic =>
  ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });
const start = (...ids: string[]): State => howMuch.init(ids.map(player), {}, 0);
const say = (state: State, id: string, text: unknown, now = 1): State => howMuch.handleAction(state, id, text, now);
const tick = (state: State, now: number, ...online: string[]): State => howMuch.tick(state, now, new Set(online), new Map());
/** The same match, but with this answer in the first round. */
const withAnswer = (state: State, answer: number, fade: number, unit = "meters"): State =>
  ({ ...state, questions: state.questions.map((q, i) => (i === 0 ? { ...q, answer, fade, unit } : q)) });

function questionChecks(): void {
  console.log("questions");
  const bad = (test: (q: (typeof NUMBER_QUESTIONS)[number]) => boolean): string[] => NUMBER_QUESTIONS.filter((q) => !test(q)).map((q) => q.prompt);
  const none = (name: string, list: string[]): void => check(name, list.length === 0, list);
  const nearby = NUMBER_QUESTIONS.filter((q) => q.nearby).length;
  check(`at least 90, about a third of them from here (${nearby} of ${NUMBER_QUESTIONS.length})`, NUMBER_QUESTIONS.length >= 90 && nearby / NUMBER_QUESTIONS.length > 0.3);
  check("no question twice", new Set(NUMBER_QUESTIONS.map((q) => q.prompt)).size === NUMBER_QUESTIONS.length);
  none("every question has a fact and a source", bad((q) => q.fact.length > 5 && q.source.startsWith("https://")));
  none("every answer can be typed", bad((q) => parseGuess(String(q.answer)) === q.answer && parseGuess(formatNumber(q.answer, q.unit)) === q.answer));
  none("only years have no unit", bad((q) => (q.unit === "") === /in which year did/i.test(q.prompt) || (q.unit === "" && /^In which year/.test(q.prompt))));
  none("a question does not say its own answer", bad((q) => !new RegExp(`(^|[^\\d.,])${formatNumber(q.answer, q.unit).replace(".", "\\.")}($|[^\\d.,])`).test(q.prompt)));
  none("typing 0 is not a way to get points", bad((q) => q.answer === 0 || pointsFor(q.answer, q.fade) <= 5));
  none("prices say when", bad((q) => !/(dollars|cents|euros|JOD|bitcoins)$/.test(q.unit) || /\b(19|20)\d\d\b/.test(q.prompt)));
}

function typingChecks(): void {
  console.log("typing");
  const good: [string, number][] = [
    ["1200", 1200], ["1,200", 1200], ["1 200", 1200], ["1\u00a0200", 1200], ["3.5", 3.5], ["3,5", 3.5], ["0", 0], [" 42 ", 42],
    ["٣٫٥", 3.5], ["١٢٠٠", 1200], ["١٬٢٠٠", 1200], ["۱۲", 12], ["130 m", 130], ["130 meters", 130], ["5 million", 5_000_000], ["about 130", 130], ["$5", 5],
    ["9999999", 9_999_999], ["1,234,567.5", 1_234_567.5],
  ];
  const wrong = good.filter(([text, value]) => parseGuess(text) !== value).map(([text]) => [text, parseGuess(text)]);
  check("commas, spaces, decimals, Arabic digits and words are understood", wrong.length === 0, wrong);
  const refused = ["", "   ", "abc", "-5", "\u22125", "5-6", "1e9", "1,2,3", "6 ft 2", "Infinity", "NaN", "9".repeat(13), "9".repeat(5000), "1".repeat(25), null, undefined, 5, NaN, {}, [], ["5"], { text: "5" }];
  const taken = refused.filter((raw) => parseGuess(raw) !== null);
  check("everything else is not", taken.length === 0, taken);
  const state = start("a");
  check("and the server ignores it", refused.every((raw) => say(state, "a", raw) === state));
  check("years have no comma, other numbers do", formatNumber(1950, "") === "1950" && withUnit(1950, "meters") === "1,950 meters" && withUnit(1, "US dollars") === "1 US dollar");
}

function ruleChecks(): void {
  console.log("rules");
  const first = start("a", "b", "c");
  const question = first.questions[0];
  check("8 rounds, 3 from here, at most 2 years", Array.from({ length: 200 }, () => start("a").questions).every((qs) =>
    qs.length === 8 && new Set(qs).size === 8 && qs.filter((q) => q.nearby).length === 3 && qs.filter((q) => q.unit === "").length <= 2));

  const open = say(first, "a", "123457.891");
  const secrets = (id: string): boolean => {
    const view = look(open, id);
    const text = JSON.stringify(view);
    return view.answer !== null || view.guesses.length > 0 || text.includes("fade") || text.includes(question.fact) || text.includes(question.source);
  };
  check("nothing gives the number away while guessing", !secrets("a") && !secrets("b"));
  check("others see that you are done, not your number", look(open, "b").doneIds.join() === "a" && look(open, "b").myGuess === null && !JSON.stringify(look(open, "b")).includes("123457"));
  check("you see your own", look(open, "a").myGuess === 123457.891);
  check("a guess is final", say(open, "a", "5") === open);
  check("a stranger cannot play", say(open, "zz", "5") === open);
  check("just in time counts, late does not", say(first, "a", "5", first.deadline + 200) !== first && say(first, "a", "5", first.deadline + 400) === first);

  check("the round waits for everyone", tick(open, 5, "a", "b", "c") === open);
  check("but not for people who left", tick(open, 5, "a").stage === "reveal");
  check("a guess counts after its player left", look(tick(open, 5, "b"), "b").guesses.length === 0 && look(tick(say(open, "b", "7"), 5, "b"), "b").guesses.length === 2);

  const base = withAnswer(first, 100, 30);
  const three = tick(say(say(say(base, "a", "110"), "b", "900"), "c", "800"), 5, "a", "b", "c");
  const [one, two, last] = look(three).guesses;
  check("everyone answered ends the round and shows it all", three.stage === "reveal" && look(three).answer?.value === 100 && look(three).answer?.fact === question.fact);
  check("the closest gets the bonus", one.playerId === "a" && one.closest && one.points === pointsFor(10, 30) + CLOSEST_BONUS, one);
  check("bad guesses are still in order", two.playerId === "c" && last.playerId === "b" && !two.closest && two.points === 0 && last.points === 0);
  check("points go to the score", look(three).scores[0].playerId === "a" && look(three).scores[0].score === one.points);
  check("no guesses once it is over", say(three, "a", "5", 6) === three);

  const spotOn = look(tick(say(say(base, "a", "100"), "b", "90"), 5, "a", "b")).guesses;
  check("exact is worth more", spotOn[0].exact && spotOn[0].points === 100 + CLOSEST_BONUS + EXACT_BONUS && !spotOn[1].exact, spotOn);
  const tied = look(tick(say(say(say(base, "a", "90"), "b", "110"), "c", "50"), 5, "a", "b", "c")).guesses;
  check("too low and too high can tie", tied.filter((g) => g.closest).map((g) => g.playerId).sort().join() === "a,b" && tied[0].points === tied[1].points, tied);
  const decimals = look(tick(say(say(withAnswer(first, 13.7, 4), "a", "13.6"), "b", "13.8"), 5, "a", "b")).guesses;
  check("also with decimals", decimals.every((g) => g.closest), decimals);
  const same = look(tick(say(say(say(base, "a", "70"), "b", "70"), "c", "70"), 5, "a", "b", "c")).guesses;
  check("all the same guess: all closest", same.length === 3 && same.every((g) => g.closest && g.points === same[0].points));
  const alone = look(tick(say(base, "a", "110"), 5, "a")).guesses;
  check("no closest bonus with nobody to beat", alone.length === 1 && !alone[0].closest && alone[0].points === pointsFor(10, 30));
  const nobody = tick(first, first.deadline + 400, "a", "b", "c");
  check("nobody guessed: still an answer, no points", nobody.stage === "reveal" && look(nobody).guesses.length === 0 && look(nobody).answer !== null && look(nobody).scores.every((s) => s.score === 0));

  let end = three;
  for (let i = 0; i < 40 && end.stage !== "results"; i++) end = tick(end, end.deadline + 400, "a", "b", "c");
  check("ends after 8 rounds with a winner", end.stage === "results" && howMuch.isComplete(end) && look(end).round === 8 && howMuch.getResults(end)[0].playerId === "a");
  const seen = new Map(NUMBER_QUESTIONS.filter((_q, i) => i % 2 === 0).map((q, i) => [questionKey(q), i + 1]));
  const fresh = Array.from({ length: 50 }, () => howMuch.init([player("a")], {}, 0, [seen]).questions).flat();
  check("questions you have seen come last", fresh.every((q) => !seen.has(questionKey(q))));
  check("the history knows which question is on", howMuch.currentQuestion?.(first) === questionKey(question));
}

function lineChecks(): void {
  console.log("number line");
  const guesses = (...values: number[]): { playerId: string; value: number }[] => values.map((value, i) => ({ playerId: `p${i}`, value }));
  const problems = (values: number[], answer: number, fade: number, width: number): string[] => {
    const line = layoutLine(guesses(...values), answer, fade, "meters", width);
    const out: string[] = [];
    if (line.spots.length !== values.length) out.push("somebody is missing");
    if (!(line.answer >= 0 && line.answer <= width)) out.push("answer off the line");
    if (line.spots.some((s) => !(s.dot >= 0 && s.dot <= width) || !(s.seat >= line.slot / 2 - 0.01 && s.seat <= width - line.slot / 2 + 0.01))) out.push("somebody off the screen");
    for (let row = 0; row < line.rows; row++) {
      const seats = line.spots.filter((s) => s.row === row).map((s) => s.seat).sort((x, y) => x - y);
      if (seats.some((x, i) => i > 0 && x - seats[i - 1] < line.slot - 0.01)) out.push("two on one spot");
    }
    if (line.ticks.length < 2) out.push("no ticks");
    return out.map((problem) => `${problem}: ${values.join(" ")} on ${width}`);
  };
  const crowds = [[], [0], [100], [90, 110, 150, 9_999_999], [9_999_999, 8_888_888], Array<number>(12).fill(70), Array.from({ length: 12 }, (_, i) => 10 ** i), Array.from({ length: 12 }, (_, i) => 95 + i)];
  const found = [330, 366, 520, 700].flatMap((width) => crowds.flatMap((values) => problems(values, 100, 30, width)));
  check("everyone has a place, from nobody to 12 players", found.length === 0, found);
  const wild = layoutLine(guesses(90, 110, 150, 9_999_999), 100, 30, "meters", 366);
  const near = wild.spots.filter((s) => !s.wild);
  check("9,999,999 does not squeeze the others together", near.length === 3 && Math.max(...near.map((s) => s.dot)) - Math.min(...near.map((s) => s.dot)) > 90 && wild.breaks.length === 1, wild);
  const order = layoutLine(guesses(150, 90, 9_999_999, 110), 100, 30, "meters", 366).spots.map((s) => s.dot);
  check("left is less, right is more", order.every((x, i) => i === 0 || x > order[i - 1]), order);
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
  let view: HowMuchView | null = null;
  let leaks = 0;
  let peeks = 0;
  /** A's number of this round, which B must not get before the reveal. */
  let secret = "";
  b.onAny((_event: string, payload: unknown) => {
    if (secret && view?.stage === "guess" && JSON.stringify(payload).includes(secret) && !(payload as { answer?: unknown }).answer) leaks++;
  });
  b.on("mode:state", (v) => {
    if (v.modeId !== "how-much") return;
    view = v;
    if (v.stage !== "guess") return;
    const question = NUMBER_QUESTIONS.find((q) => q.prompt === v.prompt);
    const text = JSON.stringify(v);
    if (!question || v.answer !== null || v.guesses.length > 0 || text.includes("fade") || text.includes(question.fact) || text.includes(question.source)) leaks++;
    if (v.doneIds.length === 1 && v.myGuess === null) peeks++;
  });
  const until = async (test: (v: HowMuchView) => boolean): Promise<HowMuchView> => {
    for (let i = 0; i < 400; i++) {
      if (view && test(view)) return view;
      await sleep(20);
    }
    throw new Error("timed out waiting for a game view");
  };
  const created = await call<{ code: RoomCode }>((cb) => a.emit("room:create", { playerId: "much-leader-0001", nickname: "A" }, cb));
  if (!created.ok) throw new Error("create failed");
  await call((cb) => b.emit("room:join", { code: created.data.code, playerId: "much-guest-00002", nickname: "B" }, cb));
  b.emit("player:ready", { ready: true });
  await sleep(100);
  await call((cb) => a.emit("leader:openModeSelect", cb));
  await call((cb) => a.emit("leader:selectMode", { modeId: "how-much" }, cb));
  check("leader starts the game", (await call((cb) => a.emit("leader:startMode", cb))).ok);
  let expected = 0;
  let refusals = 0;
  for (let round = 1; round <= 8; round++) {
    const now = await until((v) => v.stage === "guess" && v.round === round);
    const question = NUMBER_QUESTIONS.find((q) => q.prompt === now.prompt);
    if (!question) throw new Error("unknown question");
    secret = `${round}23457.891`;
    if (!(await call((cb) => a.emit("mode:answer", { text: "no idea" }, cb))).ok) refusals++;
    // A is far off, B is right: B wins every round.
    const sent = await call((cb) => a.emit("mode:answer", { text: secret }, cb));
    if (!sent.ok) throw new Error(`round ${round}: guess refused`);
    if (!(await call((cb) => a.emit("mode:answer", { text: "5" }, cb))).ok) refusals++;
    await until((v) => v.doneIds.length === 1 && v.round === round);
    const sentB = await call((cb) => b.emit("mode:answer", { text: formatNumber(question.answer, question.unit) }, cb));
    if (!sentB.ok) throw new Error(`round ${round}: right answer refused`);
    const shown = await until((v) => v.stage !== "guess" && v.round === round);
    expected += 100 + CLOSEST_BONUS + EXACT_BONUS;
    if (shown.answer?.value !== question.answer || shown.guesses.find((g) => g.playerId === "much-leader-0001")?.value !== Number(secret)) throw new Error(`round ${round}: wrong reveal`);
    if (distance(Number(secret), question.answer) === 0) throw new Error("test number is an answer");
  }
  check("B's phone never got the answer or A's guess too early", leaks === 0, leaks);
  check("B did see that A was done", peeks >= 8, peeks);
  check("no number and a second guess are refused", refusals === 16, refusals);
  const done = await until((v) => v.stage === "results");
  check("B was right every time and wins", done.scores[0].playerId === "much-guest-00002" && done.scores[0].score === expected, done.scores);
  check("back to the lounge", (await call((cb) => a.emit("leader:backToLobby", cb))).ok);
  a.disconnect();
  b.disconnect();
}

const server = spawn(process.execPath, ["--import", "tsx", "src/server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), HISTORY_FILE: "", HM_REVEAL_MS: "300" },
  stdio: "inherit",
});

Promise.resolve()
  .then(questionChecks)
  .then(typingChecks)
  .then(ruleChecks)
  .then(lineChecks)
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
