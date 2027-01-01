import { MAX_POINTS, WHERE_IN_JORDAN, isOnMap, kmBetween, pointsFor, type Pin } from "../../shared/whereInJordan";
import type { Lang } from "../../shared/lang";
import { PLACES, type Place } from "../data/places";
import { inLang } from "../data/inLang";
import { freshestFirst, type Seen } from "../questionHistory";
import { shuffled } from "../shuffle";
import { NEXT, allWantNext, type GameModeHandler } from "./types";

const GUESS_MS = Number(process.env.WJ_GUESS_MS ?? 30_000);
const REVEAL_MS = Number(process.env.WJ_REVEAL_MS ?? 5_000);
/** Taps made just before the end still count after the trip over the network. */
const GRACE_MS = 300;
const ROUNDS = 8;
const SHORT_ROUNDS = 5;
const CLOSEST_BONUS = 25;

interface Guess {
  playerId: string;
  pin: Pin;
  km: number;
  points: number;
  closest: boolean;
}

interface State {
  playerIds: readonly string[];
  places: readonly Place[];
  index: number;
  stage: "guess" | "reveal" | "results";
  deadline: number;
  pins: ReadonlyMap<string, Pin>;
  locked: ReadonlySet<string>;
  /** Closest first. Filled in at the reveal. */
  guesses: readonly Guess[];
  nextIds: ReadonlySet<string>;
  scores: ReadonlyMap<string, number>;
}

export const placeKey = (place: Place): string => `place:${place.photo}`;

/** The two maps take turns. */
function pickPlaces(history: readonly Seen[], rounds: number, lang?: Lang): Place[] {
  const [jordan, amman] = (["jordan", "amman"] as const).map((map) =>
    freshestFirst(shuffled(inLang(PLACES, lang).filter((p) => p.map === map)), placeKey, history),
  );
  return Array.from({ length: rounds }, (_, i) => (i % 2 === 0 ? jordan : amman)[Math.floor(i / 2)]);
}

function parsePin(raw: unknown): { pin: Pin; lock: boolean } | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { lat, lon, lock } = raw as Record<string, unknown>;
  if (typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { pin: { lat, lon }, lock: lock === true };
}

function reveal(state: State, now: number): State {
  const place = state.places[state.index];
  const measured = Array.from(state.pins, ([playerId, pin]) => ({ playerId, pin, km: kmBetween(pin, place) })).sort(
    (a, b) => a.km - b.km,
  );
  const guesses = measured.map((g) => {
    // Being closest only means something when there was somebody to beat.
    const closest = measured.length > 1 && g.km === measured[0].km;
    return { ...g, closest, points: pointsFor(place.map, g.km) + (closest ? CLOSEST_BONUS : 0) };
  });
  const scores = new Map(state.scores);
  for (const g of guesses) scores.set(g.playerId, (scores.get(g.playerId) ?? 0) + g.points);
  return { ...state, stage: "reveal", deadline: now + REVEAL_MS, guesses, scores };
}

export const whereInJordan: GameModeHandler<State, unknown> = {
  info: {
    id: WHERE_IN_JORDAN,
    name: "Where in Jordan?",
    description: "See a photo, then drop your buddy on the map. The closer you land, the more you score.",
  },
  title: "Human GPS",

  init(players, options, nowMs, history = []) {
    const playerIds = players.map((p) => p.playerId);
    return {
      playerIds,
      places: pickPlaces(history, options.short ? SHORT_ROUNDS : ROUNDS, options.lang),
      index: 0,
      stage: "guess",
      deadline: nowMs + GUESS_MS,
      pins: new Map(),
      locked: new Set(),
      guesses: [],
      nextIds: new Set(),
      scores: new Map(playerIds.map((id) => [id, 0])),
    };
  },

  handleAction(state, playerId, action, nowMs) {
    if (state.stage === "reveal" && action === NEXT) {
      return !state.scores.has(playerId) || state.nextIds.has(playerId) ? state : { ...state, nextIds: new Set(state.nextIds).add(playerId) };
    }

    if (state.stage !== "guess" || nowMs > state.deadline + GRACE_MS) return state;
    if (!state.scores.has(playerId) || state.locked.has(playerId)) return state;
    const move = parsePin(action);
    if (!move || !isOnMap(state.places[state.index].map, move.pin)) return state;
    return {
      ...state,
      pins: new Map(state.pins).set(playerId, move.pin),
      locked: move.lock ? new Set(state.locked).add(playerId) : state.locked,
    };
  },

  tick(state, now, connectedIds) {
    if (state.stage === "guess") {
      const waiting = state.playerIds.filter((id) => connectedIds.has(id) && !state.locked.has(id));
      return waiting.length === 0 || now >= state.deadline + GRACE_MS ? reveal(state, now) : state;
    }
    if (state.stage === "results") return state;
    if (now < state.deadline && !allWantNext(state.nextIds, state.playerIds, connectedIds)) return state;
    if (state.index + 1 >= state.places.length) return { ...state, stage: "results" };
    return {
      ...state,
      index: state.index + 1,
      stage: "guess",
      deadline: now + GUESS_MS,
      pins: new Map(),
      locked: new Set(),
      guesses: [],
      nextIds: new Set(),
    };
  },

  isComplete: (state) => state.stage === "results",

  getResults: (state) =>
    Array.from(state.scores, ([playerId, score]) => ({ playerId, score })).sort((a, b) => b.score - a.score),

  fullScore: (state) => state.places.length * MAX_POINTS,

  getView(state, playerId, now) {
    const place = state.places[state.index];
    return {
      modeId: WHERE_IN_JORDAN,
      stage: state.stage,
      round: state.index + 1,
      totalRounds: state.places.length,
      map: place.map,
      photo: `/places/${place.photo}.webp`,
      msLeft: state.stage === "results" ? 0 : Math.max(0, state.deadline - now),
      myPin: state.pins.get(playerId) ?? null,
      lockedIds: [...state.locked],
      // Everything that gives the place away waits for the reveal.
      answer:
        state.stage === "guess"
          ? null
          : { lat: place.lat, lon: place.lon, name: place.name, fact: place.fact, credit: place.credit, source: place.source },
      guesses: [...state.guesses],
      nextIds: [...state.nextIds],
      scores: this.getResults(state),
    };
  },

  currentQuestion: (state) => placeKey(state.places[state.index]),

  isThinking: (state, playerId) => state.stage === "guess" && state.scores.has(playerId) && !state.locked.has(playerId),
};
