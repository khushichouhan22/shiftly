import { describe, expect, it, vi } from "vitest";
import { createHudStore } from "./hud";

describe("top bar store", () => {
  it("keeps the counters untouched while only the time bar moves", () => {
    const store = createHudStore();
    store.set({ score: 10, hearts: 3, progress: 1 });
    const counters = store.getCounters();
    store.set({ score: 10, hearts: 3, progress: 0.5 });
    expect(store.getCounters()).toBe(counters);
    expect(store.get().progress).toBe(0.5);
    store.set({ score: 20 });
    expect(store.getCounters()).toMatchObject({ score: 20, hearts: 3, progress: 0.5 });
  });

  it("notices the time bar appearing, and starts clean after a reset", () => {
    const store = createHudStore();
    const notify = vi.fn();
    store.subscribe(notify);
    store.set({ progress: 1 });
    expect(store.getCounters().progress).toBe(1);
    store.set({ progress: 1 });
    expect(notify).toHaveBeenCalledTimes(1);
    store.reset();
    expect(store.getCounters()).toEqual({ score: 0, combo: 1 });
  });
});
