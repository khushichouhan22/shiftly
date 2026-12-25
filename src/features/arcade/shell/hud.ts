import { useState, useSyncExternalStore } from "react";
import type { HudState } from "../types";

export interface HudStore {
  get(): HudState;
  set(change: Partial<HudState>): void;
  reset(): void;
  subscribe(notify: () => void): () => void;
}

const EMPTY: HudState = { score: 0, combo: 1 };

/** Lets the game update the top bar without re-rendering the game or the shell. */
export function createHudStore(): HudStore {
  let state = EMPTY;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  return {
    get: () => state,
    set(change) {
      const keys = Object.keys(change) as (keyof HudState)[];
      if (keys.every((k) => state[k] === change[k])) return;
      state = { ...state, ...change };
      emit();
    },
    reset() {
      state = EMPTY;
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

export function useHud(store: HudStore): HudState {
  return useSyncExternalStore(store.subscribe, store.get, () => EMPTY);
}
