"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ARCADE_KEYS, type ArcadeGameKey, type ArcadeRunResult } from "@/lib/arcade";
import { buildCelebrations, type CelebrationEvent } from "@/lib/celebrations";
import { requireViewer } from "@/server/auth/session";
import { arcadeStore } from "./store";
import type { FinishReason } from "./types";

const StartSchema = z.enum(ARCADE_KEYS);
const FinishSchema = z.object({
  runId: z.string().min(1).max(64),
  score: z.number().int().min(0).max(10_000_000),
});

export type StartRunResult = { readonly ok: true; readonly runId: string } | { readonly ok: false; readonly error: string };

export type FinishRunResult =
  | { readonly ok: true; readonly result: ArcadeRunResult; readonly celebrations: readonly CelebrationEvent[] }
  | { readonly ok: false; readonly error: string; readonly canRetry: boolean };

const REFUSED: Record<FinishReason, string> = {
  "not-found": "This run was already closed, so it was not saved.",
  "too-short": "That run was too short to count.",
  expired: "This run was open for too long, so it was not saved.",
  score: "That score could not be checked, so it was not saved.",
};

export async function startRunAction(rawGame: ArcadeGameKey): Promise<StartRunResult> {
  const viewer = await requireViewer();
  const game = StartSchema.safeParse(rawGame);
  if (!game.success) return { ok: false, error: "Unknown game" };
  try {
    return { ok: true, runId: await arcadeStore.start(viewer.id, game.data) };
  } catch (error) {
    console.error("Arcade run could not be started", error);
    return { ok: false, error: "Scores cannot be saved right now." };
  }
}

export async function finishRunAction(rawInput: { runId: string; score: number }): Promise<FinishRunResult> {
  const viewer = await requireViewer();
  const input = FinishSchema.safeParse(rawInput);
  if (!input.success) return { ok: false, error: REFUSED.score, canRetry: false };
  try {
    const out = await arcadeStore.finish(viewer.id, input.data.runId, input.data.score);
    if (!out.ok) return { ok: false, error: REFUSED[out.reason], canRetry: false };
    for (const path of ["/", "/arcade", "/leaderboard", "/profile"]) revalidatePath(path);
    revalidatePath("/arcade/[game]", "page");
    return { ok: true, result: out.result, celebrations: buildCelebrations({ leveledUp: out.leveledUp }) };
  } catch (error) {
    console.error("Arcade run could not be saved", error);
    return { ok: false, error: "Your score could not be saved.", canRetry: true };
  }
}
