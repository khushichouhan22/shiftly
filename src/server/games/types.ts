import type { CompleteMiniGameResult, SkillMiniGameKey } from "@/lib/games";

export type GamesFinishReason = "not-found" | "too-short" | "expired" | "score";

export type GamesFinishOutcome =
  | {
      readonly ok: true;
      readonly result: CompleteMiniGameResult;
      readonly leveledUp?: { readonly newLevel: number };
    }
  | { readonly ok: false; readonly reason: GamesFinishReason };

export interface GamesStats {
  readonly playsToday: number;
  readonly xpToday: number;
  readonly chestClaimedToday: boolean;
}

export interface GamesStore {
  loadStats(userId: string): Promise<GamesStats>;
  /** Opens a timed run and returns its runId. Only one open run per player and mini-game. */
  startRun(userId: string, game: SkillMiniGameKey): Promise<string>;
  /** Closes the player's own open run once and decides XP on the server. */
  finishRun(userId: string, runId: string, score: number): Promise<GamesFinishOutcome>;
  /** Atomically claims today's Streak Chest at most once per user per day. */
  claimChest(userId: string): Promise<GamesFinishOutcome>;
}
