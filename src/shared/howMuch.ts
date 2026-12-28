// Numbers of How Much?, shared by client (typing, number line) and server (verdicts).

export const HOW_MUCH = "how-much";

export const GUESS_MAX_LENGTH = 24;
const BIGGEST_GUESS = 999_999_999_999;

export const MAX_POINTS = 100;
export const CLOSEST_BONUS = 25;
export const EXACT_BONUS = 50;

const BIG_WORDS: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  million: 1e6,
  billion: 1e9,
  الف: 1e3,
  ألف: 1e3,
  مليون: 1e6,
  مليار: 1e9,
};

/**
 * Turns what somebody typed into a number: "1,200", "1 200", "3.5", "3,5", "٣٫٥", "130 m", "5 million".
 * Null when it is not exactly one number of zero or more. No answer is ever negative: many phones have no minus key.
 */
export function parseGuess(raw: unknown): number | null {
  if (typeof raw !== "string" || raw.length > GUESS_MAX_LENGTH) return null;
  const text = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, ".")
    .replace(/[٬،]/g, ",")
    .replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
  const parts = /^(\D*?)(\d[\d ,.]*|\.\d+)(\D*)$/.exec(text);
  if (!parts || /[-−–]\s*$/.test(parts[1])) return null;
  const digits = parts[2].replace(/[ ,.]+$/, "");
  // Groups of three first: "1,200" is twelve hundred, "1,2" and "0,125" have a decimal comma.
  const plain = /^[1-9]\d{0,2}([, ]\d{3})+(\.\d+)?$/.test(digits)
    ? digits.replace(/[, ]/g, "")
    : /^\d*([.,]\d+)?$/.test(digits)
      ? digits.replace(",", ".")
      : null;
  if (plain === null) return null;
  const value = Number(plain) * (BIG_WORDS[parts[3].trim().split(" ")[0]] ?? 1);
  return value <= BIGGEST_GUESS ? Math.round(value * 1000) / 1000 : null;
}

/** Years have no unit, and no commas either. Always these digits, whatever language the phone is in. */
export function formatNumber(value: number, unit: string): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 3, useGrouping: unit !== "" });
}

/** "1 meter", "2 meters". */
export function withUnit(value: number, unit: string): string {
  const one = value === 1 ? unit.replace(/s\b/, "") : unit;
  return `${formatNumber(value, unit)} ${one}`.trim();
}

/** The one distance everything is decided by. Rounded, so ties with decimals are real ties. */
export function distance(guess: number, answer: number): number {
  return Math.round(Math.abs(guess - answer) * 1000) / 1000;
}

/** Points drop to about a third every time you are `fade` further off. */
export function pointsFor(off: number, fade: number): number {
  return Math.round(MAX_POINTS * Math.exp(-off / fade));
}

/** Further off than this many times the middle guess, and you fall off the number line. */
const WILD = 5;
/** A place beyond the break for wild guesses, as a share of the width. */
const GUTTER = 0.15;
const EDGE = 0.05;

export interface LineSpot {
  playerId: string;
  /** The exact spot of the guess on the line, in pixels. */
  dot: number;
  /** Where the character stands: as close to the spot as the others allow. */
  seat: number;
  /** 0 is in front, right above the line. */
  row: number;
  wild: boolean;
}

export interface NumberLine {
  spots: LineSpot[];
  rows: number;
  slot: number;
  answer: number;
  ticks: { at: number; value: number }[];
  /** Where the line is broken because somebody is far beyond it. */
  breaks: number[];
}

/** Moves `wanted` (sorted) apart until everyone has `slot` pixels, as little as possible, between 0 and `width`. */
function spread(wanted: readonly number[], slot: number, width: number): number[] {
  // Without their slots everyone only has to stay in order: neighbors who don't share the average spot.
  const groups: { sum: number; size: number }[] = [];
  wanted.forEach((x, i) => {
    let group = { sum: x - i * slot, size: 1 };
    for (let last = groups.at(-1); last && last.sum / last.size > group.sum / group.size; last = groups.at(-1)) {
      group = { sum: last.sum + group.sum, size: last.size + group.size };
      groups.pop();
    }
    groups.push(group);
  });
  const last = width - slot / 2 - (wanted.length - 1) * slot;
  return groups
    .flatMap(({ sum, size }) => Array<number>(size).fill(Math.max(slot / 2, Math.min(last, sum / size))))
    .map((x, i) => x + i * slot);
}

function ticksBetween(from: number, to: number, unit: string): number[] {
  const rough = (to - from) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const nice = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? rough;
  const step = unit === "" ? Math.max(1, Math.round(nice)) : nice;
  const out: number[] = [];
  for (let n = Math.ceil(from / step); n * step <= to; n++) out.push(Math.round(n * step * 1000) / 1000);
  return out;
}

/** Puts the guesses on a line of `width` pixels. Everybody fits, however wild their guess. */
export function layoutLine(
  guesses: readonly { playerId: string; value: number }[],
  answer: number,
  fade: number,
  unit: string,
  width: number,
): NumberLine {
  const sorted = [...guesses].sort((a, b) => a.value - b.value);
  const offs = sorted.map((g) => distance(g.value, answer)).sort((a, b) => a - b);
  const middle = offs[Math.floor((offs.length - 1) / 2)] ?? 0;
  const isWild = (value: number): boolean => distance(value, answer) > WILD * Math.max(fade, middle);

  const near = [answer, ...sorted.map((g) => g.value).filter((v) => !isWild(v))];
  const low = Math.min(...near);
  const high = Math.max(...near);
  // Never narrower than this, also when everyone is spot on.
  const span = Math.max((high - low) * 1.2, fade * 2);
  const from = Math.max(0, (low + high - span) / 2);
  const to = from + span;

  const below = sorted.filter((g) => isWild(g.value) && g.value < answer);
  const above = sorted.filter((g) => isWild(g.value) && g.value > answer);
  const left = width * (below.length > 0 ? GUTTER : EDGE);
  const right = width * (1 - (above.length > 0 ? GUTTER : EDGE));
  const at = (value: number): number => left + ((value - from) / (to - from)) * (right - left);
  const dotOf = (g: { playerId: string; value: number }): number => {
    if (!isWild(g.value)) return at(g.value);
    const side = g.value < answer ? below : above;
    const start = g.value < answer ? 0 : right + width * 0.03;
    return start + (width * (GUTTER - 0.03) * (side.indexOf(g) + 1)) / (side.length + 1);
  };

  // Wide screens can take a crowd in one row, phones make a second one.
  const slot = Math.max(width < 480 ? 54 : 42, Math.min(76, width / Math.max(1, sorted.length)));
  const rows = Math.max(1, Math.ceil(sorted.length / Math.floor(width / slot + 0.001)));
  const seats = Array.from({ length: rows }, (_, row) =>
    spread(sorted.filter((_g, i) => i % rows === row).map(dotOf), slot, width),
  );
  return {
    spots: sorted.map((g, i) => ({
      playerId: g.playerId,
      dot: dotOf(g),
      seat: seats[i % rows][Math.floor(i / rows)],
      row: i % rows,
      wild: isWild(g.value),
    })),
    rows,
    slot,
    answer: at(answer),
    ticks: ticksBetween(from, to, unit).map((value) => ({ at: at(value), value })),
    breaks: [...(below.length > 0 ? [left - width * 0.015] : []), ...(above.length > 0 ? [right + width * 0.015] : [])],
  };
}
