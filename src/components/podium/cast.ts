// Who stands where at the end of the show. Pure, so every case can be checked without a screen.
import type { PodiumPlayer, PodiumView, TeamId } from "@/shared/teamMatch";

/** nobody: everybody is on zero, so there is nothing to celebrate. */
export type Kind = "solo" | "match" | "draw" | "nobody";
/** What a step is for. Everything with the same role moves at the same moment. */
export type Role = "first" | "second" | "third" | "mvp" | "floor";
export type Vec3 = [number, number, number];

export interface Step {
  key: string;
  role: Role;
  /** Middle of the front row. */
  x: number;
  z: number;
  width: number;
  height: number;
  /** Rows further back stand higher. */
  rows: number;
  look: "gold" | "silver" | "bronze" | TeamId;
  text: string;
}

export interface Actor {
  player: PodiumPlayer;
  role: Role;
  /** Where the feet are. */
  spot: Vec3;
  /** Only for the MVP: where it steps forward to. */
  forward: Vec3 | null;
  /** Counts inside its role, so a group does not move as one. */
  order: number;
  /** Shares the last place: the little rain cloud visits. */
  last: boolean;
}

export interface Cast {
  kind: Kind;
  actors: Actor[];
  steps: Step[];
}

export const GAP = 1.3;
export const ROW_DEPTH = 1.35;
export const ROW_RISE = 0.9;
/** Rows on the floor are further apart, because they do not stand higher. */
const FLOOR_ROW_DEPTH = 1.8;
export const STEP_FRONT = 0.72;
/** More people than this on one place do not fit beside the winner. They stand on the floor together. */
const MAX_ON_SIDE_STEPS = 4;

/** Splits a group into rows, front row first. Rows further back take the extra people. */
export function rowsOf(count: number, perRow: number): number[] {
  const rows = Math.max(1, Math.ceil(count / perRow));
  const base = Math.floor(count / rows);
  return Array.from({ length: rows }, (_, row) => base + (row >= rows - (count % rows) ? 1 : 0));
}

interface Seat {
  x: number;
  row: number;
}

function seats(count: number, perRow: number): Seat[] {
  const rows = rowsOf(count, perRow);
  return rows.flatMap((inRow, row) => {
    // Equal rows are shifted, so people behind look between the heads in front.
    const equal = rows.length > 1 && inRow === rows[(row + 1) % rows.length];
    const shift = equal ? (row % 2 === 0 ? -GAP / 4 : GAP / 4) : 0;
    return Array.from({ length: inRow }, (_, i) => ({ x: (i - (inRow - 1) / 2) * GAP + shift, row }));
  });
}

type Look = Pick<Step, "key" | "role" | "look" | "text" | "height">;

/** A step with its people on it. `place` says where its middle goes once its width is known. */
function fill(people: PodiumPlayer[], spots: Seat[], look: Look, place: (width: number) => number): { step: Step; actors: Actor[] } {
  const width = Math.max(...spots.map((s) => Math.abs(s.x))) * 2 + 1.55;
  const x = place(width);
  return {
    step: { ...look, x, z: 0, width, rows: Math.max(...spots.map((s) => s.row)) + 1 },
    actors: people.map((player, i) => ({
      player,
      role: look.role,
      spot: [x + spots[i].x, look.height + spots[i].row * ROW_RISE, -spots[i].row * ROW_DEPTH],
      forward: null,
      order: i,
      last: false,
    })),
  };
}

/** Rows on the floor. `z` is the row nearest to the podium. */
function onFloor(people: PodiumPlayer[], z: number): Actor[] {
  const spots = seats(people.length, 5);
  const rows = Math.max(0, ...spots.map((s) => s.row)) + 1;
  return people.map((player, i) => ({
    player,
    role: "floor",
    spot: [spots[i].x, 0, z + (rows - 1 - spots[i].row) * FLOOR_ROW_DEPTH],
    forward: null,
    order: i,
    last: false,
  }));
}

/** The other team lines both sides of the rug, so nobody stands in front of the winners. */
function besideRug(people: PodiumPlayer[], z: number): Actor[] {
  return people.map((player, i) => {
    const row = Math.floor(i / 4);
    const out = Math.floor((i % 4) / 2);
    const side = i % 2 === 0 ? 1 : -1;
    // The rows take turns standing further in, so nobody is right behind somebody else.
    const x = (people.length <= 4 ? 1.75 : row % 2 === 0 ? 2.05 : 1.35) + out * GAP;
    return { player, role: "floor", spot: [side * x, 0, z + row * FLOOR_ROW_DEPTH], forward: null, order: i, last: true };
  });
}

function solo(players: PodiumPlayer[]): Cast {
  const at = (place: number): PodiumPlayer[] => players.filter((p) => p.place === place);
  const top = fill(at(1), seats(at(1).length, 4), { key: "first", role: "first", look: "gold", text: "1", height: 1.9 }, () => 0);
  const steps = [top.step];
  const actors = [...top.actors];
  const edge = top.step.width / 2;
  const beside = (people: PodiumPlayer[], side: -1 | 1, role: "second" | "third"): void => {
    if (people.length === 0) return;
    const second = role === "second";
    const look: Look = { key: `${role}${side}`, role, look: second ? "silver" : "bronze", text: second ? "2" : "3", height: second ? 1.3 : 0.9 };
    const part = fill(people, seats(people.length, 2), look, (width) => side * (edge + width / 2));
    steps.push(part.step);
    actors.push(...part.actors.map((a) => ({ ...a, order: a.order * 2 + (side > 0 ? 1 : 0) })));
  };
  // A crowd on the same place, or a group on zero points, has not earned a step of its own.
  const fits = (people: PodiumPlayer[], most: number): boolean =>
    people.length <= most && (people.length === 1 || people.every((p) => p.score > 0));
  const seconds = at(2);
  const thirds = at(3);
  const both = seconds.length > 0 && thirds.length > 0;
  if (both) {
    beside(seconds, -1, "second");
    if (fits(thirds, 2)) beside(thirds, 1, "third");
  } else if (fits(seconds, MAX_ON_SIDE_STEPS)) {
    beside(seconds.slice(0, Math.ceil(seconds.length / 2)), -1, "second");
    beside(seconds.slice(Math.ceil(seconds.length / 2)), 1, "second");
  }
  if (!both && fits(thirds, MAX_ON_SIDE_STEPS)) {
    beside(thirds.slice(0, Math.ceil(thirds.length / 2)), 1, "third");
    beside(thirds.slice(Math.ceil(thirds.length / 2)), -1, "third");
  }
  const seated = new Set(actors.map((a) => a.player.playerId));
  actors.push(...onFloor(players.filter((p) => !seated.has(p.playerId)), 2.6));

  const worst = Math.max(...players.map((p) => p.place));
  if (players.length >= 3 && worst > 1) for (const a of actors) a.last = a.player.place === worst;
  return { kind: "solo", steps, actors };
}

function match(players: PodiumPlayer[], winner: TeamId): Cast {
  const winners = players.filter((p) => p.team === winner);
  const spots = seats(winners.length, 4);
  const front = spots.filter((s) => s.row === 0);
  if (winners.some((p) => p.mvp)) {
    // The MVP starts in the middle of the front row. With an even number the rest move aside a little,
    // so nobody is hidden once the MVP has stepped forward.
    const middle = Math.floor(front.length / 2);
    const from = winners.findIndex((p) => p.mvp);
    [winners[middle], winners[from]] = [winners[from], winners[middle]];
    if (front.length % 2 === 0) for (const s of front) s.x += s.x < 0 ? -0.35 : 0.35;
  }
  const top = fill(winners, spots, { key: "first", role: "first", look: winner, text: winner, height: 1.5 }, () => 0);
  const steps = [top.step];
  const star = top.actors.find((a) => a.player.mvp);
  if (star) {
    const plinth: Step = { key: "mvp", role: "mvp", x: 0, z: 1.5, width: 1.5, height: 0.9, rows: 1, look: "gold", text: "MVP" };
    steps.push(plinth);
    star.forward = [plinth.x, plinth.height, plinth.z];
  }
  return { kind: "match", steps, actors: [...top.actors, ...besideRug(players.filter((p) => p.team !== winner), 2.6)] };
}

function draw(players: PodiumPlayer[]): Cast {
  const sides = (["A", "B"] as const).map((team) => {
    const people = players.filter((p) => p.team === team);
    if (people.length === 0) return null;
    const look: Look = { key: team, role: "first", look: team, text: team, height: 1.25 };
    return fill(people, seats(people.length, people.length > 6 ? 4 : 3), look, (width) => (team === "A" ? -1 : 1) * (width / 2 + 0.12));
  });
  const parts = sides.filter((s) => s !== null);
  return { kind: "draw", steps: parts.map((p) => p.step), actors: parts.flatMap((p) => p.actors) };
}

export function castOf(view: PodiumView): Cast {
  const { players } = view;
  if (players.every((p) => p.score <= 0)) return { kind: "nobody", steps: [], actors: onFloor(players, 0.4) };
  if (view.modeId !== null) return solo(players);
  return view.winner ? match(players, view.winner) : draw(players);
}
