"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { buildCelebrations, type CelebrationEvent } from "@/lib/celebrations";
import {
  MINI_GAME_SKILL_KEYS,
  type CompleteMiniGameResult,
  type SkillMiniGameKey,
} from "@/lib/games";
import { requireViewer } from "@/server/auth/session";
import { gamesStore } from "./store";
import type { GamesFinishReason } from "./types";

const StartSchema = z.enum(MINI_GAME_SKILL_KEYS);
const FinishSchema = z.object({
  runId: z.string().min(1).max(64),
  score: z.number().int().min(0).max(1_000_000),
});

export type StartMiniGameRunResult =
  | { readonly ok: true; readonly runId: string }
  | { readonly ok: false; readonly error: string };

export type FinishMiniGameRunResult =
  | {
      readonly ok: true;
      readonly result: CompleteMiniGameResult;
      readonly celebrations: readonly CelebrationEvent[];
    }
  | {
      readonly ok: false;
      readonly error: string;
      readonly canRetry: boolean;
    };

export type ClaimStreakChestResult =
  | {
      readonly ok: true;
      readonly result: CompleteMiniGameResult;
      readonly celebrations: readonly CelebrationEvent[];
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

const REFUSED: Record<GamesFinishReason, string> = {
  "not-found": "This run was already closed, so it was not saved.",
  "too-short": "That run was too short to count.",
  expired: "This run was open for too long, so it was not saved.",
  score: "That score could not be checked, so it was not saved.",
};

function revalidateGamePaths(): void {
  for (const path of ["/", "/games", "/leaderboard", "/profile"]) {
    revalidatePath(path);
  }
  revalidatePath("/games/[game]", "page");
}

export async function startMiniGameRunAction(
  rawGame: SkillMiniGameKey,
): Promise<StartMiniGameRunResult> {
  const viewer = await requireViewer();
  const game = StartSchema.safeParse(rawGame);
  if (!game.success) {
    return { ok: false, error: "Unknown mini-game" };
  }
  try {
    return { ok: true, runId: await gamesStore.startRun(viewer.id, game.data) };
  } catch (error) {
    console.error("Mini-game run could not be started", error);
    return { ok: false, error: "Scores cannot be saved right now." };
  }
}

export async function finishMiniGameRunAction(rawInput: {
  runId: string;
  score: number;
}): Promise<FinishMiniGameRunResult> {
  const viewer = await requireViewer();
  const input = FinishSchema.safeParse(rawInput);
  if (!input.success) {
    return { ok: false, error: REFUSED.score, canRetry: false };
  }
  try {
    const out = await gamesStore.finishRun(viewer.id, input.data.runId, input.data.score);
    if (!out.ok) {
      return { ok: false, error: REFUSED[out.reason], canRetry: false };
    }
    revalidateGamePaths();
    return {
      ok: true,
      result: out.result,
      celebrations: buildCelebrations({ leveledUp: out.leveledUp }),
    };
  } catch (error) {
    console.error("Mini-game run could not be saved", error);
    return { ok: false, error: "Your score could not be saved.", canRetry: true };
  }
}

export async function claimStreakChestAction(): Promise<ClaimStreakChestResult> {
  const viewer = await requireViewer();
  try {
    const out = await gamesStore.claimChest(viewer.id);
    if (!out.ok) {
      return { ok: false, error: REFUSED[out.reason] };
    }
    revalidateGamePaths();
    return {
      ok: true,
      result: out.result,
      celebrations: buildCelebrations({ leveledUp: out.leveledUp }),
    };
  } catch (error) {
    console.error("Streak Chest could not be claimed", error);
    return { ok: false, error: "Failed to claim Streak Chest" };
  }
}
