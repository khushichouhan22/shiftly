import "server-only";

import { XpSource } from "@/generated/prisma/client";
import {
  MINI_GAME_SKILL_KEYS,
  checkMiniGameRun,
  chestRewardForDay,
  isSkillMiniGameKey,
  miniGameXp,
  rawMiniGameXp,
} from "@/lib/games";
import { todayISO } from "@/lib/time";
import { getStartOfDayIST } from "@/server/leaderboard/ranking";
import { awardXp } from "@/server/progress/award";
import { mockGamesStore } from "./mock-store";
import type { GamesFinishOutcome, GamesStats, GamesStore } from "./types";

const getDb = async () => (await import("@/server/db")).db;

export const realGamesStore: GamesStore = {
  async loadStats(userId): Promise<GamesStats> {
    const db = await getDb();
    const now = new Date();
    const today = todayISO(now);
    const startOfToday = getStartOfDayIST(now);
    const chestRef = `streak-chest:${today}`;

    const [chestHit, todayStats] = await Promise.all([
      db.xpEvent.findFirst({
        where: { userId, source: XpSource.CHALLENGE, refId: chestRef },
        select: { id: true },
      }),
      db.gameRun.aggregate({
        where: {
          userId,
          game: { in: [...MINI_GAME_SKILL_KEYS] },
          finishedAt: { gte: startOfToday },
        },
        _sum: { xp: true },
        _count: { _all: true },
      }),
    ]);

    return {
      playsToday: todayStats._count._all,
      xpToday: todayStats._sum.xp ?? 0,
      chestClaimedToday: Boolean(chestHit),
    };
  },

  async startRun(userId, game): Promise<string> {
    const db = await getDb();
    await db.gameRun.deleteMany({ where: { userId, game, finishedAt: null } });
    const run = await db.gameRun.create({ data: { userId, game }, select: { id: true } });
    return run.id;
  },

  async finishRun(userId, runId, score): Promise<GamesFinishOutcome> {
    const db = await getDb();
    return db.$transaction(async (tx) => {
      // Lock the player row first so concurrent finishes cannot bypass the daily cap or replay a run.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const [run, player] = await Promise.all([
        tx.gameRun.findFirst({ where: { id: runId, userId } }),
        tx.user.findUnique({ where: { id: userId }, select: { xp: true, level: true } }),
      ]);
      if (!run || !player || !isSkillMiniGameKey(run.game)) {
        return { ok: false, reason: "not-found" } as const;
      }

      if (run.finishedAt) {
        if (run.score !== score) {
          return { ok: false, reason: "not-found" } as const;
        }
        return {
          ok: true,
          result: {
            xpEarned: run.xp,
            totalXp: player.xp,
            level: player.level,
            capReached: false,
          },
        } as const;
      }

      const now = new Date();
      const check = checkMiniGameRun(
        run.game,
        score,
        (now.getTime() - run.startedAt.getTime()) / 1000,
      );
      if (!check.ok) {
        return check;
      }

      const today = await tx.gameRun.aggregate({
        where: {
          userId,
          game: { in: [...MINI_GAME_SKILL_KEYS] },
          finishedAt: { gte: getStartOfDayIST(now) },
        },
        _sum: { xp: true },
      });
      const rawXp = rawMiniGameXp(run.game, score);
      const xp = miniGameXp(run.game, score, today._sum.xp ?? 0);

      await tx.gameRun.update({ where: { id: runId }, data: { finishedAt: now, score, xp } });
      const award = await awardXp(tx, userId, {
        source: XpSource.CHALLENGE,
        amount: xp,
        refId: `mini-game:${todayISO(now)}:${run.game}:${runId}`,
      });

      return {
        ok: true,
        leveledUp: award.leveledUp,
        result: {
          xpEarned: xp,
          totalXp: award.xp,
          level: award.level,
          capReached: xp < rawXp,
        },
      } as const;
    });
  },

  async claimChest(userId): Promise<GamesFinishOutcome> {
    const db = await getDb();
    return db.$transaction(async (tx) => {
      // Lock the player row first so two concurrent chest claims cannot both succeed.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { xp: true, level: true, currentStreak: true },
      });
      if (!user) {
        return { ok: false, reason: "not-found" } as const;
      }

      const today = todayISO();
      const chestRef = `streak-chest:${today}`;
      const existing = await tx.xpEvent.findFirst({
        where: { userId, source: XpSource.CHALLENGE, refId: chestRef },
        select: { id: true },
      });
      if (existing) {
        return {
          ok: true,
          result: {
            xpEarned: 0,
            totalXp: user.xp,
            level: user.level,
            alreadyClaimed: true,
          },
        } as const;
      }

      const reward = chestRewardForDay(user.currentStreak, today);
      const award = await awardXp(tx, userId, {
        source: XpSource.CHALLENGE,
        amount: reward.xp,
        refId: chestRef,
      });

      return {
        ok: true,
        leveledUp: award.leveledUp,
        result: {
          xpEarned: reward.xp,
          totalXp: award.xp,
          level: award.level,
        },
      } as const;
    });
  },
};

function activeStore(): GamesStore {
  return process.env.DATA_SOURCE === "real" ? realGamesStore : mockGamesStore;
}

export const gamesStore: GamesStore = {
  loadStats: (userId) => activeStore().loadStats(userId),
  startRun: (userId, game) => activeStore().startRun(userId, game),
  finishRun: (userId, runId, score) => activeStore().finishRun(userId, runId, score),
  claimChest: (userId) => activeStore().claimChest(userId),
};
