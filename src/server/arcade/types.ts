import type { ArcadeGameKey, ArcadeGameSummary, ArcadeRunResult } from "@/lib/arcade";

export type FinishReason = "not-found" | "too-short" | "expired" | "score";

export type FinishOutcome =
  | { readonly ok: true; readonly result: ArcadeRunResult; readonly leveledUp?: { readonly newLevel: number } }
  | { readonly ok: false; readonly reason: FinishReason };

export interface ArcadeStore {
  load(userId: string): Promise<{ xpToday: number; games: ArcadeGameSummary[] }>;
  /** Opens a run and returns its id. One open run per player and game. */
  start(userId: string, game: ArcadeGameKey): Promise<string>;
  /** Closes the player's own open run once. Repeating the same call returns the saved result. */
  finish(userId: string, runId: string, score: number): Promise<FinishOutcome>;
}
