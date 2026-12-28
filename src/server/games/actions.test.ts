import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetMockState, state } from "@/data/mock/state";
import { GAMES_DAILY_XP_CAP } from "@/lib/games";
import { resetMockGamesStore } from "./mock-store";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const mockViewer = vi.hoisted(() => ({
  id: "u-me",
  name: "Aarav Mehta",
  role: "EMPLOYEE" as const,
  teamId: "t-1",
  avatarKey: "buddy-3",
}));

vi.mock("@/server/auth/session", () => ({
  requireViewer: vi.fn(async () => mockViewer),
}));

import {
  claimStreakChestAction,
  finishMiniGameRunAction,
  startMiniGameRunAction,
} from "./actions";

async function playSkillGame(
  gameKey: "ticket-blitz" | "fix-the-reply" | "calm-the-meter" | "tone-match",
  score: number,
  seconds = 30,
) {
  const started = await startMiniGameRunAction(gameKey);
  expect(started.ok).toBe(true);
  if (!started.ok) throw new Error("Failed to start run");
  vi.advanceTimersByTime(seconds * 1000);
  return {
    runId: started.runId,
    out: await finishMiniGameRunAction({ runId: started.runId, score }),
  };
}

describe("mini-game server actions (mock mode)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T06:00:00Z"));
    process.env.DATA_SOURCE = "mock";
    mockViewer.id = "u-me";
    resetMockState();
    resetMockGamesStore();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("decides XP on the server and blocks replay & score tampering", async () => {
    const startXp = state.user.xp;
    const { runId, out } = await playSkillGame("ticket-blitz", 200, 45);
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.result.xpEarned).toBe(35);
      expect(out.result.totalXp).toBe(startXp + 35);
    }

    const xpAfterFirst = state.user.xp;

    // Replaying the same runId with the same score returns saved result without adding XP
    const replay = await finishMiniGameRunAction({ runId, score: 200 });
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.result.xpEarned).toBe(35);
      expect(state.user.xp).toBe(xpAfterFirst);
    }

    // Replaying with a tampered score is refused
    const tampered = await finishMiniGameRunAction({ runId, score: 250 });
    expect(tampered.ok).toBe(false);
    expect(state.user.xp).toBe(xpAfterFirst);

    // Too-short run is refused
    const quick = await playSkillGame("tone-match", 5, 1);
    expect(quick.out.ok).toBe(false);

    // Impossible score is refused
    const impossible = await playSkillGame("tone-match", 99, 30);
    expect(impossible.out.ok).toBe(false);

    // Another user's runId is refused
    const started = await startMiniGameRunAction("tone-match");
    expect(started.ok).toBe(true);
    vi.advanceTimersByTime(30_000);
    mockViewer.id = "u-other";
    if (started.ok) {
      const stolen = await finishMiniGameRunAction({ runId: started.runId, score: 5 });
      expect(stolen.ok).toBe(false);
    }
    expect(state.user.xp).toBe(xpAfterFirst);
  });

  it("enforces the daily XP cap across skill mini-games and resets the next day", async () => {
    const startXp = state.user.xp;

    const first = await playSkillGame("ticket-blitz", 200, 45); // +35 XP
    expect(first.out).toMatchObject({ ok: true, result: { xpEarned: 35, capReached: false } });

    const second = await playSkillGame("calm-the-meter", 100, 20); // 35 raw, capped at 25 left
    expect(second.out).toMatchObject({ ok: true, result: { xpEarned: 25, capReached: true } });

    const third = await playSkillGame("tone-match", 5, 20); // 0 XP left today
    expect(third.out).toMatchObject({ ok: true, result: { xpEarned: 0, capReached: true } });
    expect(state.user.xp).toBe(startXp + GAMES_DAILY_XP_CAP);

    // Next day in IST resets the cap
    vi.setSystemTime(new Date("2026-12-26T06:00:00Z"));
    const nextDay = await playSkillGame("tone-match", 5, 20);
    expect(nextDay.out).toMatchObject({ ok: true, result: { xpEarned: 30, capReached: false } });
    expect(state.user.xp).toBe(startXp + GAMES_DAILY_XP_CAP + 30);
  });

  it("claims Streak Chest atomically in a concurrent race", async () => {
    const startXp = state.user.xp;

    const results = await Promise.all([
      claimStreakChestAction(),
      claimStreakChestAction(),
      claimStreakChestAction(),
    ]);

    const awarded = results.filter((r) => r.ok && !r.result.alreadyClaimed);
    const duplicates = results.filter((r) => r.ok && r.result.alreadyClaimed);

    expect(awarded).toHaveLength(1);
    expect(duplicates).toHaveLength(2);
    if (awarded[0]?.ok) {
      expect(awarded[0].result.xpEarned).toBeGreaterThan(0);
      expect(state.user.xp).toBe(startXp + awarded[0].result.xpEarned);
    }
    for (const dup of duplicates) {
      if (dup.ok) {
        expect(dup.result.xpEarned).toBe(0);
      }
    }
  });
});
