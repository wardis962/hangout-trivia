// Game sounds, made on the fly with Web Audio: nothing to download, nothing to license.
// Browsers only allow audio after a tap, so armSound() unlocks it on the first one.

export type SoundName =
  | "tap"
  | "join"
  | "ready"
  | "go"
  | "turn"
  | "tick"
  | "correct"
  | "reject"
  | "strike"
  | "lock"
  | "whoosh"
  | "win"
  | "lose"
  | "fanfare"
  | "rebuild"
  | "boing"
  | "run"
  | "freeze"
  | "drumroll"
  | "crack"
  | "crumble"
  | "fall"
  | "splat"
  | "sizzle"
  | "explode"
  | "spotlight"
  | "riser"
  | "thud"
  | "coin"
  | "slap"
  | "kick"
  | "place";

const MUTE_KEY = "hangout-trivia:muted";
let ctx: AudioContext | null = null;
let muted: boolean | null = null;
const listeners = new Set<() => void>();

function context(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  ctx ??= new AudioContext();
  return ctx;
}

/** Call from any component on mount; resumes audio on the first user gesture. */
const UNLOCK_EVENTS = ["pointerdown", "touchend", "click", "keydown"] as const;

export function armSound(): () => void {
  if (typeof window === "undefined") return () => undefined;
  // iPhones only accept some gestures, so keep listening until audio is really running.
  const unlock = (): void => {
    const ac = context();
    if (!ac) return stop();
    if (ac.state === "running") return stop();
    void ac.resume().then(() => {
      if (ac.state === "running") stop();
    });
  };
  const stop = (): void => UNLOCK_EVENTS.forEach((e) => window.removeEventListener(e, unlock, true));
  UNLOCK_EVENTS.forEach((e) => window.addEventListener(e, unlock, true));
  return stop;
}

export function isMuted(): boolean {
  if (muted === null) {
    try {
      muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      muted = false;
    }
  }
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  try {
    localStorage.setItem(MUTE_KEY, next ? "1" : "0");
  } catch {
    // storage blocked: the choice lasts for this visit only
  }
  listeners.forEach((fn) => fn());
}

export function subscribeMuted(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Short buzz on phones that support it (not iPhones). */
export function vibrate(pattern: number | number[]): void {
  if (isMuted() || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  navigator.vibrate(pattern);
}

interface Note {
  freq: number;
  /** Seconds after the sound starts. */
  at?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  /** Glide to this frequency over the note. */
  to?: number;
}

/** Plays into `out` when given, so a long sequence can be cut short. */
function notes(list: Note[], out?: GainNode): void {
  const ac = context();
  if (!ac || ac.state !== "running") return;
  const now = ac.currentTime + 0.01;
  for (const n of list) {
    const start = now + (n.at ?? 0);
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = n.type ?? "triangle";
    osc.frequency.setValueAtTime(n.freq, start);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, start + n.dur);
    const peak = n.gain ?? 0.2;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
    osc.connect(amp).connect(out ?? ac.destination);
    osc.start(start);
    osc.stop(start + n.dur + 0.02);
  }
}

function noise(dur: number, from: number, to: number, gain: number, at = 0): void {
  const ac = context();
  if (!ac || ac.state !== "running") return;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const amp = ac.createGain();
  src.buffer = buffer;
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  const t = ac.currentTime + at;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

// Notes of a C major scale, so everything sounds friendly together.
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;

const SOUNDS: Record<SoundName, () => void> = {
  tap: () => notes([{ freq: 880, dur: 0.06, type: "square", gain: 0.05 }]),
  lock: () => notes([{ freq: 520, dur: 0.05, type: "square", gain: 0.07 }, { freq: 780, at: 0.05, dur: 0.08, type: "square", gain: 0.07 }]),
  join: () => notes([{ freq: E5, dur: 0.1 }, { freq: G5, at: 0.08, dur: 0.16 }]),
  ready: () => notes([{ freq: C5, dur: 0.09 }, { freq: E5, at: 0.07, dur: 0.09 }, { freq: G5, at: 0.14, dur: 0.18 }]),
  go: () =>
    notes([
      { freq: G5 / 2, dur: 0.12, type: "square", gain: 0.08 },
      { freq: G5 / 2, at: 0.2, dur: 0.12, type: "square", gain: 0.08 },
      { freq: G5, at: 0.4, dur: 0.35, type: "square", gain: 0.1 },
    ]),
  turn: () => notes([{ freq: G5, dur: 0.1, gain: 0.25 }, { freq: C6, at: 0.09, dur: 0.22, gain: 0.25 }]),
  tick: () => notes([{ freq: 1500, dur: 0.04, type: "square", gain: 0.06 }]),
  correct: () => notes([{ freq: C5, dur: 0.08 }, { freq: E5, at: 0.06, dur: 0.08 }, { freq: C6, at: 0.12, dur: 0.22 }]),
  reject: () => notes([{ freq: 260, dur: 0.14, type: "square", gain: 0.07, to: 200 }]),
  strike: () =>
    notes([
      { freq: 116, dur: 0.5, type: "sawtooth", gain: 0.14 },
      { freq: 110, dur: 0.5, type: "sawtooth", gain: 0.14 },
    ]),
  whoosh: () => noise(0.35, 400, 2600, 0.12),
  win: () =>
    notes([
      { freq: C5, dur: 0.12 },
      { freq: E5, at: 0.1, dur: 0.12 },
      { freq: G5, at: 0.2, dur: 0.12 },
      { freq: C6, at: 0.3, dur: 0.4, gain: 0.25 },
    ]),
  lose: () =>
    notes([
      { freq: 392, dur: 0.3, type: "sawtooth", gain: 0.07 },
      { freq: 370, at: 0.32, dur: 0.3, type: "sawtooth", gain: 0.07 },
      { freq: 349, at: 0.64, dur: 0.3, type: "sawtooth", gain: 0.07 },
      { freq: 330, at: 0.96, dur: 0.7, type: "sawtooth", gain: 0.07, to: 300 },
    ]),
  fanfare: () =>
    notes([
      { freq: G5 / 2, dur: 0.12, type: "square", gain: 0.08 },
      { freq: C5, at: 0.12, dur: 0.12, type: "square", gain: 0.08 },
      { freq: E5, at: 0.24, dur: 0.12, type: "square", gain: 0.08 },
      { freq: G5, at: 0.36, dur: 0.3, type: "square", gain: 0.09 },
      { freq: E5, at: 0.66, dur: 0.12, type: "square", gain: 0.08 },
      { freq: G5, at: 0.78, dur: 0.18, type: "square", gain: 0.09 },
      { freq: C6, at: 0.98, dur: 0.6, type: "triangle", gain: 0.25 },
    ]),
  // Tiles flying back into place: a rising run of plucks.
  rebuild: () => {
    noise(0.8, 200, 1800, 0.07);
    notes([0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ freq: C5 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][i] / 12 - 1), at: i * 0.085, dur: 0.14, gain: 0.1 })));
  },
  boing: () =>
    notes([
      { freq: 160, to: 420, dur: 0.12, type: "sine", gain: 0.25 },
      { freq: 420, to: 210, at: 0.12, dur: 0.12, type: "sine", gain: 0.2 },
      { freq: 230, to: 330, at: 0.24, dur: 0.14, type: "sine", gain: 0.12 },
    ]),
  run: () =>
    notes([
      { freq: G5, dur: 0.09, type: "square", gain: 0.1 },
      { freq: G5, at: 0.11, dur: 0.09, type: "square", gain: 0.1 },
      { freq: C6, at: 0.22, dur: 0.3, type: "square", gain: 0.12 },
    ]),
  // Everything stops at once.
  freeze: () => {
    noise(0.16, 3200, 300, 0.22);
    notes([{ freq: 900, to: 90, dur: 0.28, type: "sawtooth", gain: 0.12 }]);
  },
  drumroll: () => {
    const hits = 26;
    for (let i = 0; i < hits; i++) noise(0.07, 260, 160, 0.1 + (i / hits) * 0.25, i * 0.05);
    notes([{ freq: 70, to: 130, dur: 1.3, type: "sawtooth", gain: 0.06 }]);
  },
  crack: () => {
    for (const [at, gain] of [[0, 0.3], [0.13, 0.2], [0.22, 0.26], [0.36, 0.22], [0.45, 0.3], [0.57, 0.35]]) noise(0.06, 2600, 700, gain, at);
    notes([{ freq: 48, to: 68, dur: 0.75, type: "sawtooth", gain: 0.13 }]);
  },
  crumble: () => {
    noise(1.1, 900, 70, 0.5);
    noise(0.35, 2400, 300, 0.3);
    notes([{ freq: 110, to: 32, dur: 0.8, type: "sine", gain: 0.4 }]);
    for (let i = 0; i < 7; i++) noise(0.08, 1300 - i * 130, 300, 0.16, 0.2 + i * 0.1);
  },
  // Slide whistle, all the way down.
  fall: () =>
    notes([
      { freq: 1500, to: 170, dur: 1.1, type: "sine", gain: 0.2 },
      { freq: 1518, to: 173, dur: 1.1, type: "triangle", gain: 0.08 },
    ]),
  splat: () => {
    notes([{ freq: 130, to: 38, dur: 0.32, type: "sine", gain: 0.45 }]);
    noise(0.7, 700, 2600, 0.14);
  },
  // One spit of a burning fuse. The game repeats it, faster and faster.
  sizzle: () => {
    noise(0.22, 5200, 3400, 0.05);
    noise(0.05, 3000, 6000, 0.06, 0.08);
  },
  explode: () => {
    noise(1.4, 1100, 50, 0.7);
    noise(0.3, 3600, 400, 0.4);
    notes([
      { freq: 170, to: 28, dur: 0.9, type: "sine", gain: 0.55 },
      { freq: 90, to: 30, dur: 0.5, type: "sawtooth", gain: 0.2 },
    ]);
  },
  // A big theatre lamp switching on.
  spotlight: () => {
    noise(0.09, 1900, 420, 0.4);
    notes([{ freq: 150, to: 62, dur: 0.16, type: "square", gain: 0.12 }, { freq: 118, at: 0.05, dur: 0.5, type: "sawtooth", gain: 0.012 }]);
  },
  // A step of the podium coming up, with a little ding on top.
  riser: () => {
    noise(0.7, 180, 700, 0.12);
    notes([
      { freq: 130, to: 392, dur: 0.7, type: "sawtooth", gain: 0.06 },
      { freq: G5, at: 0.62, dur: 0.12 },
      { freq: C6, at: 0.7, dur: 0.35, gain: 0.22 },
    ]);
  },
  // The winner lands.
  thud: () => {
    notes([{ freq: 170, to: 38, dur: 0.45, type: "sine", gain: 0.5 }]);
    noise(0.5, 900, 120, 0.4);
    noise(1.4, 5200, 7800, 0.12);
  },
  slap: () => {
    noise(0.07, 4200, 1300, 0.75);
    noise(0.16, 1500, 300, 0.3, 0.02);
    notes([{ freq: 260, to: 70, dur: 0.14, type: "square", gain: 0.14 }]);
  },
  kick: () => {
    notes([{ freq: 210, to: 75, dur: 0.12, type: "sine", gain: 0.4 }]);
    noise(0.05, 1800, 500, 0.25);
  },
  // A heavy stone set down on another one.
  place: () => {
    notes([{ freq: 150, to: 58, dur: 0.2, type: "sine", gain: 0.42 }, { freq: 420, to: 210, dur: 0.07, type: "triangle", gain: 0.12 }]);
    noise(0.09, 1400, 320, 0.22);
    noise(0.28, 500, 140, 0.1, 0.03);
  },
  coin: () => notes([{ freq: 1318, dur: 0.05, type: "square", gain: 0.035 }, { freq: 1976, at: 0.03, dur: 0.09, type: "square", gain: 0.035 }]),
};

/** A bass line that speeds up until the time is over. Returns a function that cuts it off. */
export function playTension(ms: number): () => void {
  const ac = context();
  if (isMuted() || !ac || ac.state !== "running") return () => undefined;
  const out = ac.createGain();
  out.connect(ac.destination);
  const total = ms / 1000;
  const line: Note[] = [];
  const steps = [0, 0, 3, 0, 5, 0, 6, 5];
  for (let at = 0.55, i = 0; at < total - 0.1; i++) {
    const hurry = at / total;
    const freq = 98 * 2 ** ((steps[i % steps.length] + (hurry > 0.66 ? 2 : 0)) / 12);
    line.push({ freq, at, dur: 0.13, type: "square", gain: 0.055 + hurry * 0.03 });
    if (i % 2 === 1) line.push({ freq: freq * 4, at, dur: 0.05, type: "triangle", gain: 0.05 });
    at += 0.24 - hurry * 0.11;
  }
  notes(line, out);
  return () => {
    out.gain.setTargetAtTime(0, ac.currentTime, 0.02);
    setTimeout(() => out.disconnect(), 200);
  };
}

/** A small crowd clapping: hundreds of short bursts of noise in one buffer. Returns a function that ends it early. */
export function playApplause(seconds: number): () => void {
  const ac = context();
  if (isMuted() || !ac || ac.state !== "running") return () => undefined;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * seconds), ac.sampleRate);
  const data = buffer.getChannelData(0);
  const length = Math.floor(ac.sampleRate * 0.022);
  for (let clap = 0; clap < seconds * 70; clap++) {
    const start = Math.floor(Math.random() * (data.length - length));
    const loud = 0.25 + Math.random() * 0.6;
    for (let i = 0; i < length; i++) data[start + i] += (Math.random() * 2 - 1) * loud * Math.exp((-7 * i) / length);
  }
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const out = ac.createGain();
  src.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = 1500;
  filter.Q.value = 0.6;
  const now = ac.currentTime;
  out.gain.setValueAtTime(0.0001, now);
  out.gain.linearRampToValueAtTime(0.32, now + 0.5);
  out.gain.setValueAtTime(0.32, now + seconds * 0.5);
  out.gain.linearRampToValueAtTime(0.0001, now + seconds);
  src.connect(filter).connect(out).connect(ac.destination);
  src.start(now);
  return () => {
    out.gain.cancelScheduledValues(ac.currentTime);
    out.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    setTimeout(() => out.disconnect(), 500);
  };
}

/** A bell for every perfect floor in a row, one step higher each time. */
export function playStep(streak: number): void {
  if (isMuted()) return;
  const SCALE = [0, 2, 4, 7, 9];
  const n = Math.min(Math.max(streak, 1), 13) - 1;
  const freq = C5 * 2 ** ((SCALE[n % 5] + Math.floor(n / 5) * 12) / 12);
  notes([
    { freq, dur: 0.75, type: "sine", gain: 0.22 },
    { freq: freq * 2, dur: 0.4, type: "sine", gain: 0.08 },
    { freq: freq * 3.01, dur: 0.16, type: "sine", gain: 0.05 },
    { freq: freq * 1.5, at: 0.07, dur: 0.6, type: "sine", gain: 0.07 },
  ]);
}

export function play(name: SoundName): void {
  if (isMuted()) return;
  SOUNDS[name]();
}
