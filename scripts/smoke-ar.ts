// Plays every game in an Arabic room, without a network. Run: npm run smoke:ar
import { DEFAULT_EQUIPPED } from "../src/shared/cosmetics";
import { parseGuess } from "../src/shared/howMuch";
import type { GameView, PlayerPublic } from "../src/shared/types";
import { act, newBoard, tick, viewOf } from "../src/server/board/game";
import { BLUFFS } from "../src/server/data/bluffQuestions";
import { inLang } from "../src/server/data/inLang";
import { PROMPTS } from "../src/server/data/listPrompts";
import { RARE_PROMPTS } from "../src/server/data/rare";
import { looseKey, matchAnswer } from "../src/server/modes/answerMatching";
import { bluff, bluffKey, isTruth } from "../src/server/modes/bluff";
import { getMode, listModeInfo } from "../src/server/modes/registry";
import { indexOf } from "../src/server/modes/throughTheRoof";
import { createRoom, joinRoom, openModeSelect, selectMode, setLang, setReady, startMode, toRoomState } from "../src/server/roomManager";

const ARABIC = /[\u0621-\u064a]/;
let failures = 0;
function check(name: string, condition: boolean, detail?: unknown): void {
  if (condition) return console.log(`  ok   ${name}`);
  failures++;
  console.log(`  FAIL ${name}`, detail ?? "");
}
const player = (id: string): PlayerPublic => ({ playerId: id, nickname: id, isLeader: id === "a", ready: true, connected: true, attention: "here", x: 0, y: 0, equipped: DEFAULT_EQUIPPED });

console.log("spelling");
for (const [a, b] of [["مدرسة", "مدرسه"], ["أحمد", "احمد"], ["إربد", "اربد"], ["الكلب", "كلب"], ["مُدَرِّس", "مدرس"], ["مستشفى", "مستشفي"], ["٣ قطط", "3 قطط"]]) {
  check(`${a} is ${b}`, looseKey(a) === looseKey(b), [looseKey(a), looseKey(b)]);
}
check("different words stay different", looseKey("كلب") !== looseKey("قلب") && looseKey("الم") !== looseKey("م"));
check("a list finds an Arabic answer with a typo", matchAnswer("السعوديه", ["Saudi Arabia|السعودية", "Sudan|السودان"]) === "Saudi Arabia" && matchAnswer("السعوددية", ["Saudi Arabia|السعودية"]) === "Saudi Arabia");
check("numbers", parseGuess("١٬٢٠٠") === 1200 && parseGuess("٣٫٥") === 3.5 && parseGuess("5 مليون") === 5e6 && parseGuess("١٢ ألف") === 12_000);

console.log("bluff");
const [question] = inLang(BLUFFS, "ar");
check("the history is shared by both languages", bluffKey(question) === `bluff:${question.key}` && question.key !== question.prompt);
const truth = question.truth.split("|")[0];
check("the truth is caught, also with ال", isTruth(truth, question) && isTruth(`ال${truth.replace(/^ال/, "")}`, question));
let round = { ...bluff.init(["a", "b", "c"].map(player), { lang: "ar" }, 0), questions: [question] };
round = bluff.handleAction(round, "a", "كنافة نابلسية", 1);
round = bluff.handleAction(round, "b", "الكنافه النابلسيه", 1);
round = bluff.handleAction(round, "c", "خروف العيد", 1);
round = bluff.tick(round, 2, new Set(["a", "b", "c"]), new Map());
check("the same lie in two spellings is one line", round.options.some((o) => o.authorIds.join() === "a,b"), round.options);
check("another lie is its own line", round.options.some((o) => o.authorIds.join() === "c"));

console.log("through the roof");
for (const prompt of inLang(RARE_PROMPTS, "ar").slice(0, 6)) {
  const index = indexOf(prompt);
  const lost = index.answers.filter((a) => {
    const found = index.find(a.name);
    return found.kind !== "hit" || found.answer !== a;
  });
  check(`every shown name can be typed or tapped: ${prompt.key}`, lost.length === 0, lost.slice(0, 5).map((a) => a.name));
}

console.log("rooms");
const made = createRoom("leader-123", "Sara", "s1", "ar");
if (!made.ok) throw new Error("no room");
const { code } = made.data.room;
joinRoom(code, "guest-1234", "Omar", "s2");
const lang = (): string => toRoomState(made.data.room).lang;
check("a room keeps the language it was made with", lang() === "ar");
check("only the leader changes it", !setLang(code, "guest-1234", "en").ok && lang() === "ar");
check("nonsense is English", setLang(code, "leader-123", { x: 1 }).ok && lang() === "en");
setLang(code, "leader-123", "ar");
setReady(code, "guest-1234", true);
openModeSelect(code, "leader-123");
selectMode(code, "leader-123", "how-much");
startMode(code, "leader-123", 0);
check("not in the middle of a game", !setLang(code, "leader-123", "en").ok && lang() === "ar");
const old = createRoom("leader-456", "Ali", "s3");
check("without a language it is English", old.ok && old.data.room.lang === "en");

/** Everything players read. */
function wordsIn(view: GameView): string[] {
  switch (view.modeId) {
    case "run-for-it":
      return [view.prompt];
    case "where-in-jordan":
      return view.answer ? [view.answer.name, view.answer.fact] : [];
    case "how-much":
      return [view.prompt, ...(view.unit ? [view.unit] : []), ...(view.answer ? [view.answer.fact] : [])];
    case "bluff":
      return [view.prompt, ...view.options.filter((o) => o.authorIds.length === 0).map((o) => o.text), ...(view.fact ? [view.fact] : [])];
    default:
      return [view.prompt];
  }
}

console.log("every game, to the end");
for (const info of listModeInfo()) {
  const mode = getMode(info.id);
  if (!mode) continue;
  const online = new Set(["a", "b"]);
  let state = mode.init(["a", "b"].map(player), { lang: "ar" }, 0);
  const english = new Set<string>();
  let looks = 0;
  for (let now = 0; now < 3_600_000 && !mode.isComplete(state); now += 500) {
    state = mode.tick(state, now, online, new Map());
    for (const text of wordsIn(mode.getView(state, "a", now))) {
      looks++;
      // Names that are only letters and digits, like "3D", may stay.
      if (!ARABIC.test(text)) english.add(text);
    }
  }
  check(`${info.id} ends, and is in Arabic`, mode.isComplete(state) && looks > 0 && english.size === 0, [...english].slice(0, 5));
}

console.log("one screen");
let board = newBoard("b", { playerId: "screen-123", teams: { A: { name: "A", character: "ember" }, B: { name: "B", character: "puff" } }, length: "full", lang: "ar" }, "A");
const foreign: string[] = [];
let now = 0;
for (let tile = 0; tile < board.tiles.length; tile++) {
  board = act(board, { kind: "pick", tile }, new Map(), now);
  for (let i = 0; i < 400 && board.stage === "round"; i++) {
    now += 1000;
    const view = viewOf(board, now).round;
    if (view && "prompt" in view && view.prompt && !ARABIC.test(view.prompt)) foreign.push(view.prompt);
    board = tick(board, now);
  }
}
check("all tiles are played in Arabic", board.stage === "over" && foreign.length === 0, foreign.slice(0, 5));
check("as many lists as in English, or nearly", inLang(PROMPTS, "ar").length >= 20);

console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
