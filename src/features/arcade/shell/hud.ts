import { useState, useSyncExternalStore } from "react";
import type { HudState } from "../types";

export interface HudStore {
  get(): HudState;
  /** The same, but it only changes with the score, combo or hearts. `progress` in it may be old. */
  getCounters(): HudState;
  set(change: Partial<HudState>): void;
  reset(): void;
  subscribe(notify: () => void): () => void;
}

const EMPTY: HudState = { score: 0, combo: 1 };

/** Lets the game update the top bar without re-rendering the game or the shell. */
export function createHudStore(): HudStore {
  let state = EMPTY;
  let counters = EMPTY;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  return {
    get: () => state,
    getCounters: () => counters,
    set(change) {
      const keys = Object.keys(change) as (keyof HudState)[];
      if (keys.every((k) => state[k] === change[k])) return;
      const hadBar = state.progress !== undefined;
      state = { ...state, ...change };
      const moved = keys.some((k) => k !== "progress" && counters[k] !== state[k]);
      if (moved || hadBar !== (state.progress !== undefined)) counters = state;
      emit();
    },
    reset() {
      state = EMPTY;
      counters = EMPTY;
      emit();
    },
    subscribe(notify) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
  };
}

export function useHudStore(): HudStore {
  return useState(createHudStore)[0];
}

/** Score, combo and hearts. The time bar moves on every frame, so it reads the store itself, without React. */
export function useHudCounters(store: HudStore): HudState {
  return useSyncExternalStore(store.subscribe, store.getCounters, () => EMPTY);
}
