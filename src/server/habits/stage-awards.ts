import "server-only";

import { HabitStageName, XpSource, type Prisma } from "@/generated/prisma/client";
import { HABIT_STAGE_XP } from "@/lib/habits";
import type { DetectedHabit, HabitStage, HabitStageUp } from "@/lib/types";
import { awardXp } from "@/server/progress/award";

export const STAGE_NAME_MAP: Record<HabitStage, HabitStageName> = {
  forming: HabitStageName.FORMING,
  building: HabitStageName.BUILDING,
  solid: HabitStageName.SOLID,
};

export function stagesReachedFor(stage: HabitStage): readonly HabitStage[] {
  if (stage === "solid") return ["forming", "building", "solid"];
  if (stage === "building") return ["forming", "building"];
  return ["forming"];
}

export interface StageAwardResult {
  readonly stageUps: HabitStageUp[];
  readonly xpEarned: number;
  readonly leveledUp?: { readonly newLevel: number };
}

/**
 * Awards stage-up XP inside an existing Prisma transaction for every newly reached
 * habit stage. Idempotent via HabitStageAward (userId, habitKey, stage).
 */
export async function awardStageUpsInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  habits: readonly DetectedHabit[],
): Promise<StageAwardResult> {
  if (habits.length === 0) {
    return { stageUps: [], xpEarned: 0 };
  }

  const existingAwards = await tx.habitStageAward.findMany({
    where: { userId },
    select: { habitKey: true, stage: true },
  });

  const awardedSet = new Set(existingAwards.map((a) => `${a.habitKey}:${a.stage}`));
  const stageUps: HabitStageUp[] = [];
  let xpEarned = 0;
  let maxNewLevel = 0;

  for (const h of habits) {
    for (const st of stagesReachedFor(h.stage)) {
      const stageName = STAGE_NAME_MAP[st];
      const awardKey = `${h.key}:${stageName}`;
      if (awardedSet.has(awardKey)) continue;

      awardedSet.add(awardKey);
      const xpBonus = HABIT_STAGE_XP[st];

      await tx.habitStageAward.create({
        data: {
          userId,
          habitKey: h.key,
          stage: stageName,
          xp: xpBonus,
        },
      });

      const award = await awardXp(tx, userId, {
        source: XpSource.HABIT,
        amount: xpBonus,
        refId: `${h.key}:${st}`,
      });

      stageUps.push({
        habitKey: h.key,
        title: h.title,
        stage: st,
        xpBonus,
      });
      xpEarned += xpBonus;
      if (award.leveledUp && award.leveledUp.newLevel > maxNewLevel) {
        maxNewLevel = award.leveledUp.newLevel;
      }
    }
  }

  return {
    stageUps,
    xpEarned,
    ...(maxNewLevel > 0 ? { leveledUp: { newLevel: maxNewLevel } } : {}),
  };
}
