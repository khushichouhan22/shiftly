import { useSyncExternalStore } from "react";

/**
 * All arcade sounds, made in code with Web Audio: no files, no downloads.
 * Browsers only allow sound after a tap, so the shell calls `unlock()` on Play.
 */
export type SoundName =
  | "tick" // countdown number
  | "go"
  | "tap" // small neutral click
  | "pick" // something is lifted
  | "drop" // something lands softly
  | "good" // right answer, normal hit
  | "perfect" // bright double chime
  | "coin"
  | "pop" // bubble
  | "shoot"
  | "bounce"
  | "whoosh"
  | "power" // special ability
  | "wrong"
  | "angry" // a customer is about to leave
  | "hurt" // a heart is lost
  | "win"
  | "over";

const KEY = "shiftly-arcade-sound";
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let musicOut: GainNode | null = null;
let muted: boolean | null = null;
const listeners = new Set<() => void>();

function isMuted(): boolean {
  if (muted === null) {
    try {
      muted = window.localStorage.getItem(KEY) === "off";
    } catch {
      muted = false;
    }
  }
  return muted;
}

function setMuted(value: boolean): void {
  muted = value;
  try {
    window.localStorage.setItem(KEY, value ? "off" : "on");
  } catch {
    // Private windows may refuse storage; the choice then lasts for this visit.
  }
  if (out && ctx) out.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.02);
  listeners.forEach((l) => l());
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function getAudioContextCtor(): typeof AudioContext | undefined {
  if (typeof window !== "undefined") {
    return (
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    );
  }
  return typeof AudioContext !== "undefined" ? AudioContext : undefined;
}

function note(to: AudioNode, midi: number, at: number, length: number, gain: number, type: OscillatorType = "sine", slideTo?: number): void {
  if (!ctx) return;
  const peak = Math.max(0.0002, gain);
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz(midi), at);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(hz(slideTo), at + length);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(peak, at + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(env).connect(to);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

let hiss: AudioBuffer | null = null;
function noise(at: number, length: number, gain: number, from: number, to: number): void {
  if (!ctx || !out) return;
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const peak = Math.max(0.0002, gain);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  src.buffer = hiss;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  env.gain.setValueAtTime(peak, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(env).connect(out);
  src.start(at);
  src.stop(at + length);
}

/** `pitch` lifts the sound by semitones: raise it with the combo. */
function play(name: SoundName, { pitch = 0, gain = 1 }: { pitch?: number; gain?: number } = {}): void {
  if (!ctx || !out || isMuted() || ctx.state !== "running") return;
  const o = out;
  const t = ctx.currentTime;
  const p = Math.min(24, pitch);
  const n = (midi: number, delay: number, length: number, g: number, type?: OscillatorType, slide?: number) =>
    note(o, midi + p, t + delay, length, g * gain, type, slide === undefined ? undefined : slide + p);
  switch (name) {
    case "tick":
      return n(72, 0, 0.12, 0.25, "triangle");
    case "go":
      n(79, 0, 0.3, 0.3, "triangle");
      return n(84, 0.06, 0.35, 0.22, "triangle");
    case "tap":
      return n(76, 0, 0.06, 0.18, "triangle");
    case "pick":
      return n(67, 0, 0.1, 0.22, "sine", 74);
    case "drop":
      n(50, 0, 0.16, 0.5, "sine", 38);
      return noise(t, 0.07, 0.16 * gain, 900, 300);
    case "good":
      n(72, 0, 0.16, 0.24, "triangle");
      return n(76, 0.05, 0.2, 0.2, "triangle");
    case "perfect":
      n(76, 0, 0.18, 0.24, "triangle");
      n(83, 0.07, 0.3, 0.24, "triangle");
      return n(95, 0.07, 0.3, 0.07);
    case "coin":
      n(83, 0, 0.07, 0.16, "square");
      return n(88, 0.06, 0.24, 0.12, "square");
    case "pop":
      n(66, 0, 0.09, 0.34, "sine", 82);
      return noise(t, 0.04, 0.1 * gain, 2400, 1200);
    case "shoot":
      n(58, 0, 0.13, 0.32, "triangle", 70);
      return noise(t, 0.1, 0.1 * gain, 700, 2200);
    case "bounce":
      return n(60, 0, 0.08, 0.2, "sine", 66);
    case "whoosh":
      return noise(t, 0.28, 0.2 * gain, 500, 2600);
    case "power":
      [60, 64, 67, 72, 76].forEach((m, i) => n(m, i * 0.05, 0.3, 0.2, "triangle"));
      return;
    case "wrong":
      n(55, 0, 0.14, 0.22, "sawtooth", 52);
      return n(50, 0.1, 0.2, 0.2, "sawtooth", 46);
    case "angry":
      n(57, 0, 0.09, 0.16, "square");
      return n(57, 0.13, 0.09, 0.16, "square");
    case "hurt":
      n(64, 0, 0.35, 0.32, "triangle", 45);
      return noise(t, 0.2, 0.2 * gain, 500, 150);
    case "win":
      [67, 72, 76, 79, 84].forEach((m, i) => n(m, i * 0.09, 0.42, 0.22, "triangle"));
      return;
    case "over":
      [67, 64, 60, 55].forEach((m, i) => n(m, i * 0.14, 0.36, 0.22, "triangle"));
      return;
  }
}

/** Chords of the tune, in semitones above the root: I, V, vi, IV. */
const CHORDS: readonly (readonly number[])[] = [
  [0, 4, 7, 12],
  [-5, -1, 2, 7],
  [-3, 0, 4, 9],
  [5, 9, 12, 17],
];
/** Which chord note plays on each eighth, -1 for a rest. */
const PATTERN = [0, 2, 3, 2, 1, -1, 3, 2] as const;

let timer: ReturnType<typeof setInterval> | null = null;

function stopTune(): void {
  if (timer) clearInterval(timer);
  timer = null;
  if (musicOut && ctx) musicOut.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
}

/** A soft marimba loop. Notes are planned a little ahead so it stays steady when the game is busy. */
function startTune({ root, bpm }: { root: number; bpm: number }): void {
  stopTune();
  if (!ctx || !out) return;
  const c = ctx;
  const bus = c.createGain();
  bus.gain.value = 0.3;
  bus.connect(out);
  musicOut = bus;
  const eighth = 30 / bpm;
  let next = c.currentTime + 0.1;
  let i = 0;
  const plan = () => {
    // After a background pause, continue from now and do not catch up.
    if (next < c.currentTime) next = c.currentTime + 0.05;
    while (next < c.currentTime + 0.35) {
      const chord = CHORDS[Math.floor(i / 8) % CHORDS.length] ?? [];
      const step = PATTERN[i % 8] ?? -1;
      if (i % 8 === 0) note(bus, root - 24 + (chord[0] ?? 0), next, eighth * 3.4, 0.5, "sine");
      if (i % 8 === 4) note(bus, root - 17 + (chord[0] ?? 0), next, eighth * 2.4, 0.3, "sine");
      if (step >= 0) {
        note(bus, root + (chord[step] ?? 0), next, 0.34, 0.24, "sine");
        note(bus, root + 12 + (chord[step] ?? 0), next, 0.12, 0.07, "sine");
      }
      next += eighth;
      i++;
    }
  };
  plan();
  timer = setInterval(plan, 90);
}

export const sound = {
  isReady(): boolean {
    return Boolean(ctx && (ctx.state as string) === "running");
  },
  /** Must run inside a tap or key press. Handles iOS Safari suspended/interrupted states. */
  unlock(): Promise<void> {
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return Promise.resolve();
    if (ctx && ctx.state === "closed") {
      ctx = null;
      out = null;
      musicOut = null;
      hiss = null;
    }
    if (!ctx) {
      ctx = new AudioCtx();
      out = ctx.createGain();
      out.gain.value = isMuted() ? 0 : 0.5;
      const limit = ctx.createDynamicsCompressor();
      out.connect(limit).connect(ctx.destination);
    }
    if ((ctx.state as string) !== "running") {
      try {
        // Playing a 1-sample silent buffer inside the user gesture unlocks WebKit/iOS Safari hardware audio.
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore if silent prime is unsupported.
      }
      return Promise.resolve(ctx.resume()).catch(() => {});
    }
    return Promise.resolve();
  },
  play,
  startTune,
  stopTune,
  toggle(): void {
    const nextMuted = !isMuted();
    setMuted(nextMuted);
    if (!nextMuted) void sound.unlock();
  },
};

export function useMuted(): boolean {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    isMuted,
    () => false,
  );
}

/** A short buzz on phones that support it. */
export function buzz(ms: number): void {
  if (isMuted() || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  try {
    navigator.vibrate(ms);
  } catch {
    // Ignore when vibration is blocked.
  }
}
