import "server-only";

import { habitRepo, gamificationRepo } from "@/data";
import type { HomeRepository } from "@/data/repositories";
import { levelForXp, progressToNextLevel } from "@/lib/gamification";
import { toHomeHabits } from "@/lib/habits";
import { todayISO } from "@/lib/time";
import type { CategoryKey, GuidedScenario, HomeData, LevelNode, ScenarioSummary, UserSummary } from "@/lib/types";
import {
  CHALLENGE_BONUS_XP,
  CHALLENGE_SCENARIO_ID,
  realTrainingRepo,
} from "@/server/training/repository";

async function getDb() {
  const { db } = await import("@/server/db");
  return db;
}

export const realHomeRepo: HomeRepository = {
  async getHome(userId: string): Promise<HomeData> {
    const db = await getDb();
    const user = await db.user.findUnique({
      where: { id: userId },
      include: { team: true },
    });

    if (!user) {
      throw new Error(`User not found: ${userId}`);
    }

    const userSummary: UserSummary = {
      id: user.id,
      name: user.name,
      avatarKey: user.avatarKey,
      teamName: user.team?.name ?? "General",
      level: levelForXp(user.xp),
      xp: user.xp,
    };

    const progress = progressToNextLevel(user.xp);
    const categories = await realTrainingRepo.listCategories(userId);

    const categoryPaths = new Map<CategoryKey, readonly LevelNode[]>();
    let continueTraining: HomeData["continueTraining"] = null;
    for (const cat of categories) {
      const nodes = await realTrainingRepo.getLevelPath(userId, cat.key);
      categoryPaths.set(cat.key, nodes);
      if (!continueTraining) {
        const node = nodes.find((n) => !n.locked && n.stars === 0);
        if (node) {
          continueTraining = { categoryKey: cat.key, categoryName: cat.name, node };
        }
      }
    }

    let challengeScenario: GuidedScenario;
    try {
      challengeScenario = await realTrainingRepo.getGuidedScenario(CHALLENGE_SCENARIO_ID);
    } catch {
      const hcNodes = categoryPaths.get("handling-complaints") ?? [];
      const fallbackId =
        hcNodes.find((n) => n.level === 3 && n.scenarioId)?.scenarioId ??
        Array.from(categoryPaths.values())
          .flat()
          .find((n) => n.kind === "guided" && n.scenarioId)?.scenarioId ??
        null;
      if (!fallbackId) {
        throw new Error("No published scenarios available for Today's challenge");
      }
      challengeScenario = await realTrainingRepo.getGuidedScenario(fallbackId);
    }

    const challengeSummary: ScenarioSummary = {
      id: challengeScenario.id,
      title: challengeScenario.title,
      categoryKey: challengeScenario.categoryKey,
      difficulty: challengeScenario.difficulty,
      stepCount: challengeScenario.stepCount,
      xpReward: challengeScenario.xpReward,
    };

    const todayStart = new Date(`${todayISO()}T00:00:00.000Z`);
    const challengeDone = await db.attempt.findFirst({
      where: {
        userId,
        scenarioId: challengeScenario.id,
        finishedAt: { gte: todayStart },
      },
    });

    const [overview, quests] = await Promise.all([
      habitRepo.getOverview(userId),
      gamificationRepo.listQuests(userId),
    ]);

    return {
      user: userSummary,
      streak: user.currentStreak,
      xpToNext: progress.xpToNext,
      xpProgress: progress.fraction,
      challenge: {
        scenario: challengeSummary,
        categoryKey: challengeSummary.categoryKey,
        bonusXp: CHALLENGE_BONUS_XP,
        completedToday: Boolean(challengeDone),
      },
      continueTraining,
      categories,
      habits: toHomeHabits(overview),
      quests,
    };
  },
};
