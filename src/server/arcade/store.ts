import "server-only";

import { Role, XpSource } from "@/generated/prisma/client";
import {
  ARCADE_KEYS,
  arcadeXp,
  buildBoard,
  checkRun,
  isArcadeGameKey,
  starsForScore,
  type ArcadeBoardRow,
  type ArcadeGameKey,
} from "@/lib/arcade";
import { getStartOfDayIST, getStartOfWeekIST } from "@/server/leaderboard/ranking";
import { awardXp } from "@/server/progress/award";
import { mockArcadeStore } from "./mock-store";
import type { ArcadeStore } from "./types";

const getDb = async () => (await import("@/server/db")).db;

/** This week's best score per employee of the viewer's team (only the viewer without a team). */
async function loadBoard(userId: string, teamId: string | null, game: ArcadeGameKey): Promise<ArcadeBoardRow[]> {
  const db = await getDb();
  const best = await db.gameRun.groupBy({
    by: ["userId"],
    where: {
      game,
      finishedAt: { gte: getStartOfWeekIST() },
      score: { gt: 0 },
      user: teamId ? { OR: [{ id: userId }, { teamId, role: Role.EMPLOYEE }] } : { id: userId },
    },
    _max: { score: true },
  });
  if (best.length === 0) return [];
  const users = await db.user.findMany({
    where: { id: { in: best.map((b) => b.userId) } },
    select: { id: true, name: true, avatarKey: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  return buildBoard(
    best.flatMap((b) => {
      const user = byId.get(b.userId);
      return user ? [{ userId: user.id, name: user.name, avatarKey: user.avatarKey, score: b._max.score ?? 0 }] : [];
    }),
    userId,
  );
}

const realArcadeStore: ArcadeStore = {
  async load(userId) {
    const db = await getDb();
    const viewer = await db.user.findUnique({ where: { id: userId }, select: { teamId: true } });
    const [mine, today, boards] = await Promise.all([
      db.gameRun.groupBy({
        by: ["game"],
        where: { userId, finishedAt: { not: null } },
        _max: { score: true },
        _count: { _all: true },
      }),
      db.gameRun.aggregate({
        where: { userId, game: { in: [...ARCADE_KEYS] }, finishedAt: { gte: getStartOfDayIST() } },
        _sum: { xp: true },
      }),
      Promise.all(ARCADE_KEYS.map((key) => loadBoard(userId, viewer?.teamId ?? null, key))),
    ]);
    return {
      xpToday: today._sum.xp ?? 0,
      games: ARCADE_KEYS.map((key, i) => {
        const row = mine.find((m) => m.game === key);
        return { key, best: row?._max.score ?? 0, plays: row?._count._all ?? 0, board: boards[i] ?? [] };
      }),
    };
  },

  async start(userId, game) {
    const db = await getDb();
    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      await tx.gameRun.deleteMany({ where: { userId, game, finishedAt: null } });
      const run = await tx.gameRun.create({ data: { userId, game }, select: { id: true } });
      return run.id;
    });
  },

  async finish(userId, runId, score) {
    const db = await getDb();
    const out = await db.$transaction(async (tx) => {
      // Lock the player first: two runs finishing together must not both pass the daily limit.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const [run, player] = await Promise.all([
        tx.gameRun.findFirst({ where: { id: runId, userId } }),
        tx.user.findUnique({ where: { id: userId }, select: { teamId: true } }),
      ]);
      if (!run || !player || !isArcadeGameKey(run.game)) return { ok: false, reason: "not-found" } as const;
      const game = run.game;
      const others = await tx.gameRun.aggregate({
        where: { userId, game, finishedAt: { not: null }, id: { not: runId } },
        _max: { score: true },
      });
      const before = others._max.score ?? 0;
      const done = { ok: true, game, before, teamId: player.teamId } as const;

      if (run.finishedAt) {
        // A retry after a lost answer: give back what was saved.
        if (run.score !== score) return { ok: false, reason: "not-found" } as const;
        return { ...done, xp: run.xp, capReached: run.xp < arcadeXp(game, score, 0), leveledUp: undefined };
      }

      const now = new Date();
      const check = checkRun(game, score, (now.getTime() - run.startedAt.getTime()) / 1000);
      if (!check.ok) return check;

      const today = await tx.gameRun.aggregate({
        where: { userId, game: { in: [...ARCADE_KEYS] }, finishedAt: { gte: getStartOfDayIST(now) } },
        _sum: { xp: true },
      });
      const xp = arcadeXp(game, score, today._sum.xp ?? 0);
      await tx.gameRun.update({ where: { id: runId }, data: { finishedAt: now, score, xp } });
      const award = await awardXp(tx, userId, { source: XpSource.CHALLENGE, amount: xp, refId: `arcade:${game}:${runId}` });
      return { ...done, xp, capReached: xp < arcadeXp(game, score, 0), leveledUp: award.leveledUp };
    });

    if (!out.ok) return out;
    return {
      ok: true,
      leveledUp: out.leveledUp,
      result: {
        score,
        stars: starsForScore(out.game, score),
        xpEarned: out.xp,
        capReached: out.capReached,
        best: Math.max(out.before, score),
        isNewBest: score > out.before,
        board: await loadBoard(userId, out.teamId, out.game),
      },
    };
  },
};

export const arcadeStore: ArcadeStore = process.env.DATA_SOURCE === "real" ? realArcadeStore : mockArcadeStore;
