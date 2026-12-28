import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  state: AudioContextState | "interrupted" = "suspended";
  currentTime = 0;
  sampleRate = 44100;
  destination = {} as AudioDestinationNode;

  resume = vi.fn(async () => {
    this.state = "running";
  });

  createGain = vi.fn(() => ({
    gain: { value: 0, setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn().mockReturnThis(),
  }));

  createDynamicsCompressor = vi.fn(() => ({
    connect: vi.fn().mockReturnThis(),
  }));

  createOscillator = vi.fn(() => ({
    type: "sine",
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn().mockReturnThis(),
    start: vi.fn(),
    stop: vi.fn(),
  }));

  createBuffer = vi.fn(() => ({
    getChannelData: () => new Float32Array(1),
  }));

  createBufferSource = vi.fn(() => ({
    buffer: null as AudioBuffer | null,
    connect: vi.fn().mockReturnThis(),
    start: vi.fn(),
    stop: vi.fn(),
  }));

  createBiquadFilter = vi.fn(() => ({
    type: "bandpass",
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn().mockReturnThis(),
  }));

  constructor() {
    FakeAudioContext.instances.push(this);
  }
}

describe("arcade sound iOS Safari unlock", () => {
  beforeEach(() => {
    vi.resetModules();
    FakeAudioContext.instances = [];
    window.localStorage.clear();
    vi.stubGlobal("AudioContext", FakeAudioContext);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("primes a silent buffer and resumes suspended and iOS interrupted contexts", async () => {
    const { sound } = await import("./sound");
    expect(sound.isReady()).toBe(false);

    await sound.unlock();
    const ctx = FakeAudioContext.instances[0]!;
    expect(ctx.createBuffer).toHaveBeenCalledWith(1, 1, 22050);
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(1);
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    expect(sound.isReady()).toBe(true);

    // Simulate iOS Safari moving the context into "interrupted" after backgrounding.
    ctx.state = "interrupted";
    expect(sound.isReady()).toBe(false);
    await sound.unlock();
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    expect(sound.isReady()).toBe(true);
  });

  it("recreates a closed AudioContext and unlocks when unmuting", async () => {
    window.localStorage.setItem("shiftly-arcade-sound", "off");
    const { sound } = await import("./sound");

    await sound.unlock();
    const first = FakeAudioContext.instances[0]!;
    expect(first).toBeDefined();

    // Toggling sound back on unlocks and resumes.
    first.state = "interrupted";
    sound.toggle();
    await Promise.resolve();
    expect(first.resume).toHaveBeenCalledTimes(2);

    // If Safari closed the AudioContext, unlock creates a fresh one.
    first.state = "closed";
    await sound.unlock();
    expect(FakeAudioContext.instances).toHaveLength(2);
    expect(sound.isReady()).toBe(true);
  });

  it("falls back to webkitAudioContext when AudioContext is absent", async () => {
    vi.stubGlobal("AudioContext", undefined);
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext =
      FakeAudioContext as unknown as typeof AudioContext;

    const { sound } = await import("./sound");
    await sound.unlock();
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(sound.isReady()).toBe(true);

    delete (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  });
});
