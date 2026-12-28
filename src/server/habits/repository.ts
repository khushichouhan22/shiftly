import "server-only";

import type { HabitRepository } from "@/data/repositories";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { HABIT_HEATMAP_DAYS } from "@/lib/habits";
import type {
  CategoryKey,
  CoachNote,
  HabitDetail,
  HabitsOverview,
} from "@/lib/types";
import {
  analyzeHabits,
  buildHabitDetail,
  detectHabits,
  type CategoryInfo,
  type RawActivityEvent,
} from "./analyzer";
import { awardStageUpsInTx, STAGE_NAME_MAP, stagesReachedFor } from "./stage-awards";

async function ensureEnvLoaded(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    try {
      const dotenv = await import("dotenv");
      dotenv.config();
    } catch {
      // Ignore if dotenv cannot be loaded
    }
  }
}

async function getDb() {
  await ensureEnvLoaded();
  const { db } = await import("@/server/db");
  return db;
}

async function verifyUserExists(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }
}

/**
 * Loads activity events and categories for the user to pass to the pure analyzer.
 */
async function loadUserData(
  db: PrismaClient,
  userId: string,
) {
  // 140 days covers the 84-day heatmap plus 56-day retention window
  const cutoffDate = new Date(Date.now() - (HABIT_HEATMAP_DAYS + 56) * 24 * 60 * 60 * 1000);

  const [categories, events, attempts] = await Promise.all([
    db.category.findMany({
      orderBy: { order: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        objectKey: true,
      },
    }),
    db.activityEvent.findMany({
      where: {
        userId,
        createdAt: { gte: cutoffDate },
      },
      select: {
        id: true,
        type: true,
        categoryId: true,
        stars: true,
        meta: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.attempt.findMany({
      where: {
        userId,
        completedAt: { gte: cutoffDate },
      },
      select: {
        stars: true,
        scenario: { select: { categoryId: true } },
      },
    }),
  ]);

  const categorySlugById = new Map<string, CategoryKey>(
    categories.map((c) => [c.id, c.slug as CategoryKey]),
  );

  const categoryStarsMap = new Map<string, number>();
  for (const a of attempts) {
    const catId = a.scenario.categoryId;
    categoryStarsMap.set(catId, (categoryStarsMap.get(catId) ?? 0) + a.stars);
  }

  const categoryInfos: CategoryInfo[] = categories.map((cat) => {
    const stars = categoryStarsMap.get(cat.id) ?? 0;
    return {
      key: cat.slug as CategoryKey,
      name: cat.name,
      stars,
      mastery: Math.min(1, stars / 15),
      objectKey: cat.objectKey,
    };
  });

  const rawEvents: RawActivityEvent[] = events.map((ev) => ({
    id: ev.id,
    type: ev.type.toLowerCase(),
    categoryKey: ev.categoryId ? categorySlugById.get(ev.categoryId) ?? null : null,
    stars: ev.stars,
    createdAt: ev.createdAt,
    meta: ev.meta,
  }));

  return { categoryInfos, rawEvents };
}

/**
 * Checks and awards stage-up XP for newly reached habit stages.
 * Guaranteed idempotent by HabitStageAward unique constraint (userId, habitKey, stage).
 */
async function awardNewStageXp(
  db: PrismaClient,
  userId: string,
  overview: HabitsOverview,
): Promise<void> {
  const existingAwards = await db.habitStageAward.findMany({
    where: { userId },
    select: { habitKey: true, stage: true },
  });

  const awardedSet = new Set(existingAwards.map((a) => `${a.habitKey}:${a.stage}`));
  const needsAward = overview.habits.some((h) =>
    stagesReachedFor(h.stage).some((st) => !awardedSet.has(`${h.key}:${STAGE_NAME_MAP[st]}`)),
  );
  if (!needsAward) return;

  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
      await awardStageUpsInTx(tx, userId, overview.habits);
    });
  } catch (error: unknown) {
    if (
      (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") ||
      (error as { code?: string })?.code === "P2002"
    ) {
      return;
    }
    throw error;
  }
}

export const realHabitRepo: HabitRepository = {
  async getOverview(userId: string): Promise<HabitsOverview> {
    const db = await getDb();
    await verifyUserExists(db, userId);

    const now = new Date();
    const coachNote = await realHabitRepo.getCoachNote(userId);
    const { categoryInfos, rawEvents } = await loadUserData(db, userId);

    const overview = analyzeHabits(rawEvents, categoryInfos, now, coachNote);

    // Award stage-up XP if any new stage was reached
    await awardNewStageXp(db, userId, overview);

    return overview;
  },

  async getDetail(userId: string, habitKey: string): Promise<HabitDetail> {
    const db = await getDb();
    await verifyUserExists(db, userId);

    const now = new Date();
    const { categoryInfos, rawEvents } = await loadUserData(db, userId);

    const detected = detectHabits(rawEvents, categoryInfos, now);
    const habit = detected.find((h) => h.key === habitKey);

    if (!habit) {
      throw new Error(`Habit not found: ${habitKey}`);
    }

    return buildHabitDetail(habit, rawEvents);
  },

  async getCoachNote(userId: string): Promise<CoachNote> {
    await ensureEnvLoaded();
    const { getCoachNote } = await import("@/server/coach");
    return getCoachNote(userId);
  },
};
