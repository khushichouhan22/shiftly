import type { ComponentType } from "react";
import type { ArtDef } from "@/assets/arcade/art";
import type { BuddyKey } from "@/components/ui";
import type { ArcadeGameKey } from "@/lib/arcade";

/** What the bar at the top shows. Send only what changed; missing parts are not shown. */
export interface HudState {
  score: number;
  /** Score multiplier. Shown from 2 up. */
  combo: number;
  hearts?: number;
  maxHearts?: number;
  /** 1 to 0: time or danger left, drawn as a thin bar. */
  progress?: number;
}

export interface GameEnd {
  score: number;
  /** Two or three facts for the result screen, e.g. { label: "Best streak", value: "14" }. */
  stats: readonly { readonly label: string; readonly value: string }[];
}

/** Props of every arcade game. A replay mounts the game again with a new seed. */
export interface ArcadeGameProps {
  /** Feed it to `createRng`; the same seed must give the same game. */
  readonly seed: number;
  /** False on the start screen, in the countdown and while paused: the world must stand still. */
  readonly running: boolean;
  /** No shaking, no flashing, fewer particles. */
  readonly reducedMotion: boolean;
  /** The player's own buddy. */
  readonly buddy: BuddyKey;
  readonly onHud: (change: Partial<HudState>) => void;
  /** Call once, after the closing animation. */
  readonly onEnd: (end: GameEnd) => void;
}

export interface HowToStep {
  readonly art: ArtDef;
  readonly text: string;
}

export interface ArcadeGameEntry {
  readonly key: ArcadeGameKey;
  readonly Game: ComponentType<ArcadeGameProps>;
  /** Exactly three short steps for the start screen. */
  readonly howTo: readonly [HowToStep, HowToStep, HowToStep];
  /** One line for keyboard players, shown on desktop only. */
  readonly keys: string;
  /** Pitch and speed of the background tune. */
  readonly tune: { readonly root: number; readonly bpm: number };
}
