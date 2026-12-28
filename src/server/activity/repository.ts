import "server-only";

import type { ActivityRepository } from "@/data/repositories";
import { ActivityType, type Prisma } from "@/generated/prisma/client";
import { HABIT_HEATMAP_DAYS, habitKeyFor } from "@/lib/habits";
import { todayISO } from "@/lib/time";
import type { ActivityEventInput, ActivityRecordResult, CategoryKey, HabitStageUp } from "@/lib/types";
import { detectHabits, type CategoryInfo, type RawActivityEvent } from "@/server/habits/analyzer";
import { awardStageUpsInTx } from "@/server/habits/stage-awards";
import { progressQuests } from "@/server/progress/award";

async function getDb() {
  const { db } = await import("@/server/db");
  return db;
}

export interface ActivityRecordOptions {
  readonly categoryId?: string;
}

function affectedHabitKeys(event: ActivityEventInput): ReadonlySet<string> {
  switch (event.type) {
    case "training_finished":
      return new Set(["trains", habitKeyFor("plays-category", event.categoryKey)]);
    case "perfect_score":
      return new Set(["perfect-scores"]);
    case "boss_finished":
      return new Set(["boss-fights"]);
    case "quest_completed":
      return new Set(["completes-quests"]);
    case "daily_open":
      return new Set(["clocks-in"]);
  }
}

/**
 * Inserts one ActivityEvent inside an existing Prisma transaction, re-detects affected
 * habits, and pays any newly reached stage-up XP once per (userId, habitKey, stage).
 *
 * Rules:
 * - daily_open is stored at most once per user per Asia/Kolkata day.
 * - An unknown user id throws an error.
 */
export async function recordActivity(
  tx: Prisma.TransactionClient,
  userId: string,
  event: ActivityEventInput & ActivityRecordOptions,
): Promise<ActivityRecordResult> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!user) {
    throw new Error(`User not found: ${userId}`);
  }

  const atDate = event.at ? new Date(event.at) : new Date();

  if (typeof tx.$executeRaw === "function") {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
  }

  if (event.type === "daily_open") {
    const dayStr = todayISO(atDate);
    const dayStart = new Date(`${dayStr}T00:00:00+05:30`);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const existing = await tx.activityEvent.findFirst({
      where: {
        userId,
        type: ActivityType.DAILY_OPEN,
        createdAt: {
          gte: dayStart,
          lt: dayEnd,
        },
      },
    });

    if (existing) {
      return { recorded: false, stageUps: [], xpEarned: 0 };
    }
  }

  let prismaType: ActivityType;
  switch (event.type) {
    case "training_finished":
      prismaType = ActivityType.TRAINING_FINISHED;
      break;
    case "boss_finished":
      prismaType = ActivityType.BOSS_FINISHED;
      break;
    case "daily_open":
      prismaType = ActivityType.DAILY_OPEN;
      break;
    case "quest_completed":
      prismaType = ActivityType.QUEST_COMPLETED;
      break;
    case "perfect_score":
      prismaType = ActivityType.PERFECT_SCORE;
      break;
    default:
      throw new Error(`Unknown activity event type: ${(event as { type: string }).type}`);
  }

  let categoryId: string | null = event.categoryId ?? null;
  if (!categoryId && "categoryKey" in event && event.categoryKey) {
    const cat = await tx.category.findUnique({
      where: { slug: event.categoryKey },
      select: { id: true },
    });
    categoryId = cat?.id ?? null;
  }

  let meta: Prisma.InputJsonValue | undefined = undefined;
  if (event.type === "boss_finished") {
    meta = { won: event.won };
  } else if (event.type === "quest_completed") {
    meta = { questId: event.questId };
  }

  await tx.activityEvent.create({
    data: {
      userId,
      type: prismaType,
      categoryId,
      stars: "stars" in event ? event.stars : (event.type === "perfect_score" ? 3 : null),
      meta: meta ?? undefined,
      createdAt: atDate,
    },
  });

  const stageUps: HabitStageUp[] = [];
  let xpEarned = 0;
  let maxNewLevel = 0;

  if (event.type === "daily_open") {
    await progressQuests(tx, userId, "habit", 1, (bonus) => {
      for (const s of bonus.stageUps) {
        stageUps.push(s);
        xpEarned += s.xpBonus;
      }
      if (bonus.leveledUp && bonus.leveledUp.newLevel > maxNewLevel) {
        maxNewLevel = bonus.leveledUp.newLevel;
      }
    });
  }

  const canAwardStages =
    typeof tx.activityEvent?.findMany === "function" &&
    typeof tx.habitStageAward?.findMany === "function" &&
    typeof tx.habitStageAward?.create === "function";

  if (canAwardStages) {
    const cutoffDate = new Date(atDate.getTime() - (HABIT_HEATMAP_DAYS + 56) * 24 * 60 * 60 * 1000);
    const categories =
      event.type === "training_finished" && typeof tx.category?.findMany === "function"
        ? await tx.category.findMany({
            orderBy: { order: "asc" },
            select: { id: true, slug: true, name: true, objectKey: true },
          })
        : [];

    const events = await tx.activityEvent.findMany({
      where: {
        userId,
        type: prismaType,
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
    });

    const categorySlugById = new Map<string, CategoryKey>(
      categories.map((c) => [c.id, c.slug as CategoryKey]),
    );
    if (categoryId && "categoryKey" in event && event.categoryKey && !categorySlugById.has(categoryId)) {
      categorySlugById.set(categoryId, event.categoryKey);
    }

    const categoryInfos: CategoryInfo[] = categories.map((cat) => ({
      key: cat.slug as CategoryKey,
      name: cat.name,
      objectKey: cat.objectKey,
    }));

    const rawEvents: RawActivityEvent[] = events.map((ev) => ({
      id: ev.id,
      type: ev.type.toLowerCase(),
      categoryKey: ev.categoryId ? categorySlugById.get(ev.categoryId) ?? null : null,
      stars: ev.stars,
      createdAt: ev.createdAt,
      meta: ev.meta,
    }));

    const affectedKeys = affectedHabitKeys(event);
    const affectedHabits = detectHabits(rawEvents, categoryInfos, atDate).filter(
      (h) => affectedKeys.has(h.key) && h.status !== "fading",
    );

    const awardResult = await awardStageUpsInTx(tx, userId, affectedHabits);
    stageUps.push(...awardResult.stageUps);
    xpEarned += awardResult.xpEarned;
    if (awardResult.leveledUp && awardResult.leveledUp.newLevel > maxNewLevel) {
      maxNewLevel = awardResult.leveledUp.newLevel;
    }
  }

  return {
    recorded: true,
    stageUps,
    xpEarned,
    ...(maxNewLevel > 0 ? { leveledUp: { newLevel: maxNewLevel } } : {}),
  };
}

export const realActivityRepo: ActivityRepository = {
  async record(userId: string, event: ActivityEventInput): Promise<ActivityRecordResult> {
    const db = await getDb();
    return await db.$transaction(async (tx) => {
      return await recordActivity(tx, userId, event);
    });
  },
};
