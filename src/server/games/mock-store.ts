import { grantXp, state } from "@/data/mock/state";
import { levelForXp } from "@/lib/gamification";
import {
  checkMiniGameRun,
  chestRewardForDay,
  miniGameXp,
  rawMiniGameXp,
  type SkillMiniGameKey,
} from "@/lib/games";
import { todayISO } from "@/lib/time";
import { getStartOfDayIST } from "@/server/leaderboard/ranking";
import type { GamesFinishOutcome, GamesStats, GamesStore } from "./types";

interface MockMiniGameRun {
  id: string;
  userId: string;
  game: SkillMiniGameKey;
  startedAt: number;
  finishedAt: number | null;
  score: number;
  xp: number;
}

const globalStore = globalThis as {
  __shiftlyMockGames?: {
    runs: Map<string, MockMiniGameRun>;
    chestClaims: Set<string>;
    seq: number;
  };
};

function getStore() {
  return (globalStore.__shiftlyMockGames ??= {
    runs: new Map<string, MockMiniGameRun>(),
    chestClaims: new Set<string>(),
    seq: 0,
  });
}

function finishedRunsToday(userId: string, now: Date = new Date()): MockMiniGameRun[] {
  const from = getStartOfDayIST(now).getTime();
  return [...getStore().runs.values()].filter(
    (r) => r.userId === userId && r.finishedAt !== null && r.finishedAt >= from,
  );
}

function xpEarnedToday(userId: string, now: Date = new Date()): number {
  return finishedRunsToday(userId, now).reduce((sum, r) => sum + r.xp, 0);
}

export function isMockChestClaimed(userId: string, dateIso: string): boolean {
  return getStore().chestClaims.has(`${userId}:${dateIso}`);
}

export function resetMockGamesStore(): void {
  const store = getStore();
  store.runs.clear();
  store.chestClaims.clear();
  store.seq = 0;
}

export const mockGamesStore: GamesStore = {
  async loadStats(userId): Promise<GamesStats> {
    const today = todayISO();
    const runs = finishedRunsToday(userId);
    return {
      playsToday: runs.length,
      xpToday: runs.reduce((sum, r) => sum + r.xp, 0),
      chestClaimedToday: isMockChestClaimed(userId, today),
    };
  },

  async startRun(userId, game): Promise<string> {
    const store = getStore();
    for (const run of store.runs.values()) {
      if (run.userId === userId && run.game === game && run.finishedAt === null) {
        store.runs.delete(run.id);
      }
    }
    const id = `mg-run-${++store.seq}`;
    store.runs.set(id, {
      id,
      userId,
      game,
      startedAt: Date.now(),
      finishedAt: null,
      score: 0,
      xp: 0,
    });
    return id;
  },

  async finishRun(userId, runId, score): Promise<GamesFinishOutcome> {
    const store = getStore();
    const run = store.runs.get(runId);
    if (!run || run.userId !== userId) {
      return { ok: false, reason: "not-found" };
    }

    if (run.finishedAt !== null) {
      if (run.score !== score) {
        return { ok: false, reason: "not-found" };
      }
      return {
        ok: true,
        result: {
          xpEarned: run.xp,
          totalXp: state.user.xp,
          level: levelForXp(state.user.xp),
          capReached: false,
        },
      };
    }

    const now = new Date();
    const check = checkMiniGameRun(run.game, score, (now.getTime() - run.startedAt) / 1000);
    if (!check.ok) {
      return check;
    }

    const todayXp = xpEarnedToday(userId, now);
    const rawXp = rawMiniGameXp(run.game, score);
    const xp = miniGameXp(run.game, score, todayXp);

    run.finishedAt = now.getTime();
    run.score = score;
    run.xp = xp;
    const leveledUp = grantXp(xp);

    return {
      ok: true,
      leveledUp,
      result: {
        xpEarned: xp,
        totalXp: state.user.xp,
        level: levelForXp(state.user.xp),
        capReached: xp < rawXp,
      },
    };
  },

  async claimChest(userId): Promise<GamesFinishOutcome> {
    const store = getStore();
    const today = todayISO();
    const claimKey = `${userId}:${today}`;

    // Check and mark synchronously before any yield so concurrent calls stay atomic.
    if (store.chestClaims.has(claimKey)) {
      return {
        ok: true,
        result: {
          xpEarned: 0,
          totalXp: state.user.xp,
          level: levelForXp(state.user.xp),
          alreadyClaimed: true,
        },
      };
    }

    store.chestClaims.add(claimKey);
    const reward = chestRewardForDay(state.user.currentStreak, today);
    const leveledUp = grantXp(reward.xp);

    return {
      ok: true,
      leveledUp,
      result: {
        xpEarned: reward.xp,
        totalXp: state.user.xp,
        level: levelForXp(state.user.xp),
      },
    };
  },
};
