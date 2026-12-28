import { levelForXp, replayXp, starsForScore } from "@/lib/gamification";
import type {
  AnswerResult,
  AttemptStart,
  Category,
  CategoryKey,
  Difficulty,
  GuidedScenario,
  LevelNode,
  Rating,
  ScenarioResult,
  ScenarioSummary,
  StepFeedback,
} from "@/lib/types";
import {
  getMockScenario,
  listMockBossPersonas,
  listMockCategories,
  listMockScenarios,
} from "@/server/admin/mock/content";
import type { TrainingRepository } from "../repositories";
import { GUIDED_SCENARIOS, type ScenarioDef } from "./data";
import { delay } from "./delay";
import {
  CHALLENGE_BONUS_XP,
  CHALLENGE_SCENARIO_ID,
  SCENARIOS,
  awardBadges,
  bestStars,
  bumpQuests,
  grantXp,
  nextId,
  starKey,
  state,
  today,
  touchActivity,
  resolveUser,
} from "./state";

const COMPAT_ALIAS_IDS = new Set(["sc-late-delivery", "sc-double-charge"]);

function compareChoiceIds(a: { id: string }, b: { id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function resolveScenarioDef(
  scenarioId: string,
  requirePublished = true,
): ScenarioDef | null {
  const adminScenario = getMockScenario(scenarioId);
  if (adminScenario) {
    if (requirePublished && !adminScenario.isPublished) {
      return null;
    }
    const category = listMockCategories().find((c) => c.id === adminScenario.categoryId);
    const categoryKey = (category?.slug ?? "handling-complaints") as CategoryKey;
    const seedMatch = GUIDED_SCENARIOS.find((g) => g.id === adminScenario.id);
    const customer = seedMatch?.customer ?? { name: "Customer", avatarKey: "buddy-1" };

    return {
      id: adminScenario.id,
      title: adminScenario.title,
      categoryKey,
      level: adminScenario.level as 1 | 2 | 3 | 4,
      difficulty: adminScenario.difficulty.toLowerCase() as Difficulty,
      xpReward: adminScenario.xpReward,
      situation: adminScenario.situation,
      customer,
      steps: [...adminScenario.steps]
        .sort((a, b) => a.order - b.order)
        .map((step) => ({
          id: step.id,
          customerMessage: step.customerMessage,
          choices: [...step.choices].sort(compareChoiceIds).map((c) => ({
            id: c.id,
            text: c.text,
            rating: c.rating.toLowerCase() as Rating,
            points: c.points,
            feedback: c.feedback,
            nextStepId: c.nextStepId,
          })),
        })),
    };
  }

  if (COMPAT_ALIAS_IDS.has(scenarioId)) {
    return SCENARIOS[scenarioId] ?? null;
  }

  return null;
}

export function resolveMockChallengeScenario(): ScenarioDef {
  const published = listMockScenarios().filter((s) => s.isPublished);
  const direct = published.find((s) => s.id === CHALLENGE_SCENARIO_ID);
  if (direct) {
    const resolved = resolveScenarioDef(direct.id, true);
    if (resolved) return resolved;
  }

  const hcCat = listMockCategories().find((c) => c.slug === "handling-complaints");
  const hcLevel3 = hcCat
    ? published.find((s) => s.categoryId === hcCat.id && s.level === 3)
    : undefined;
  if (hcLevel3) {
    const resolved = resolveScenarioDef(hcLevel3.id, true);
    if (resolved) return resolved;
  }

  const firstAny = published[0];
  if (firstAny) {
    const resolved = resolveScenarioDef(firstAny.id, true);
    if (resolved) return resolved;
  }

  const fallback = SCENARIOS[CHALLENGE_SCENARIO_ID];
  if (!fallback) throw new Error("No challenge scenario available");
  return fallback;
}

export function summaryOf(id: string): ScenarioSummary {
  const s = resolveScenarioDef(id, true);
  if (!s) throw new Error(`Unknown scenario ${id}`);
  return {
    id: s.id,
    title: s.title,
    categoryKey: s.categoryKey,
    difficulty: s.difficulty,
    stepCount: s.steps.length,
    xpReward: s.xpReward,
  };
}

export function buildLevelPath(categoryKey: CategoryKey): LevelNode[] {
  const categories = listMockCategories();
  const cat = categories.find((c) => c.slug === categoryKey);
  if (!cat) throw new Error(`Unknown category ${categoryKey}`);
  const boss = listMockBossPersonas().find((p) => p.categoryId === cat.id);
  const publishedScenarios = listMockScenarios().filter(
    (s) => s.categoryId === cat.id && s.isPublished,
  );

  const nodes: LevelNode[] = [];
  for (let l = 1; l <= 5; l++) {
    const level = l as LevelNode["level"];
    const locked = l > 1 && bestStars(categoryKey, l - 1) === 0;
    const stars = bestStars(categoryKey, l);
    if (l === 5) {
      nodes.push({
        level,
        kind: "boss",
        title: `Live call: ${boss?.name ?? "Boss"}`,
        stars,
        locked,
        scenarioId: null,
      });
    } else {
      const scenario = publishedScenarios.find((s) => s.level === l);
      nodes.push({
        level,
        kind: "guided",
        title: scenario?.title ?? `Level ${l}`,
        stars,
        locked,
        scenarioId: scenario?.id ?? null,
      });
    }
  }
  return nodes;
}

export function buildCategories(): Category[] {
  return listMockCategories().map((cat) => {
    const key = cat.slug as CategoryKey;
    const nodes = buildLevelPath(key);
    const stars = nodes.reduce((sum, n) => sum + n.stars, 0);
    return {
      key,
      name: cat.name,
      colorToken: cat.colorToken,
      objectKey: cat.objectKey,
      description: cat.description,
      progress: {
        completedLevels: nodes.filter((n) => n.stars > 0).length,
        totalLevels: 5,
        stars,
        maxStars: 15,
        mastery: stars / 15,
      },
    };
  });
}

export function challengeCompletedToday(): boolean {
  return state.challengeDoneOn === today();
}

function getAttempt(userId: string, attemptId: string) {
  const attempt = state.attempts.get(attemptId);
  if (!attempt || attempt.userId !== resolveUser(userId)) throw new Error(`Attempt not found: ${attemptId}`);
  return attempt;
}

export const mockTrainingRepo: TrainingRepository = {
  async listCategories() {
    await delay();
    return buildCategories();
  },

  async getLevelPath(_userId, categoryKey) {
    await delay();
    return buildLevelPath(categoryKey);
  },

  async getGuidedScenario(scenarioId): Promise<GuidedScenario> {
    await delay();
    const s = resolveScenarioDef(scenarioId, true);
    if (!s) throw new Error(`Unknown scenario ${scenarioId}`);
    return {
      id: s.id,
      title: s.title,
      categoryKey: s.categoryKey,
      difficulty: s.difficulty,
      stepCount: s.steps.length,
      xpReward: s.xpReward,
      situation: s.situation,
      customer: s.customer,
      steps: s.steps.map((step) => ({
        id: step.id,
        customerMessage: step.customerMessage,
        choices: step.choices.map((c) => ({ id: c.id, text: c.text })),
      })),
    };
  },

  async startAttempt(userId, scenarioId): Promise<AttemptStart> {
    await delay();
    const s = resolveScenarioDef(scenarioId, true);
    const first = s?.steps[0];
    if (!s || !first) throw new Error(`Unknown scenario ${scenarioId}`);
    const id = nextId("attempt");
    state.attempts.set(id, { id, userId: resolveUser(userId), scenarioId, answers: [], result: null });
    return { attemptId: id, scenarioId, firstStepId: first.id };
  },

  async answerStep(userId, attemptId, stepId, choiceId): Promise<AnswerResult> {
    await delay();
    const attempt = getAttempt(userId, attemptId);
    const scenario = resolveScenarioDef(attempt.scenarioId, false);
    if (!scenario) throw new Error("Scenario missing");
    const last = attempt.answers[attempt.answers.length - 1];
    const expectedStepId = last ? last.nextStepId : scenario.steps[0]?.id;
    if (!expectedStepId) throw new Error("Attempt already complete");
    if (stepId !== expectedStepId) throw new Error(`Expected step ${expectedStepId}, got ${stepId}`);
    const step = scenario.steps.find((st) => st.id === stepId);
    const choice = step?.choices.find((c) => c.id === choiceId);
    if (!step || !choice) throw new Error("Unknown step or choice");
    attempt.answers.push({ stepId, choiceId, nextStepId: choice.nextStepId });
    return {
      rating: choice.rating,
      points: choice.points,
      maxPoints: Math.max(...step.choices.map((c) => c.points)),
      feedback: choice.feedback,
      nextStepId: choice.nextStepId,
    };
  },

  async finishAttempt(userId, attemptId): Promise<ScenarioResult> {
    await delay();
    const attempt = getAttempt(userId, attemptId);
    if (attempt.result) return attempt.result;
    const scenario = resolveScenarioDef(attempt.scenarioId, false);
    if (!scenario) throw new Error("Scenario missing");
    const last = attempt.answers[attempt.answers.length - 1];
    if (!last || last.nextStepId !== null) throw new Error("Attempt is not finished: answer every step first");

    const perStep: StepFeedback[] = attempt.answers.map((a) => {
      const step = scenario.steps.find((st) => st.id === a.stepId)!;
      const choice = step.choices.find((c) => c.id === a.choiceId)!;
      return {
        stepId: step.id,
        customerMessage: step.customerMessage,
        choiceText: choice.text,
        rating: choice.rating,
        points: choice.points,
        feedback: choice.feedback,
      };
    });
    const score = perStep.reduce((sum, p) => sum + p.points, 0);
    const maxScore = attempt.answers.reduce((sum, a) => {
      const step = scenario.steps.find((st) => st.id === a.stepId)!;
      return sum + Math.max(...step.choices.map((c) => c.points));
    }, 0);
    const stars = starsForScore(score, maxScore);
    const key = starKey(scenario.categoryKey, scenario.level);
    const previous = bestStars(scenario.categoryKey, scenario.level);
    let xpEarned = replayXp(previous, stars, scenario.xpReward);

    const activeChallenge = resolveMockChallengeScenario();
    const isChallenge = scenario.id === activeChallenge.id && !challengeCompletedToday();
    if (isChallenge) {
      xpEarned += CHALLENGE_BONUS_XP;
      state.challengeDoneOn = today();
    }

    state.stars[key] = Math.max(previous, stars) as typeof stars;
    state.counters.scenariosCompleted += 1;
    if (stars === 3) state.counters.perfectScores += 1;
    state.scoreHistory.push({ date: today(), score: Math.round((score / maxScore) * 100) });
    touchActivity();

    const before = levelForXp(state.user.xp);
    grantXp(xpEarned);
    const questsCompleted = [...bumpQuests("scenario"), ...(stars >= 2 ? bumpQuests("stars") : [])];
    const after = levelForXp(state.user.xp);

    const badgeKeys = ["first-steps"];
    if (stars === 3) badgeKeys.push("perfect-score");
    const hcCleared = [1, 2, 3, 4].every((l) => bestStars("handling-complaints", l) > 0);
    if (hcCleared) badgeKeys.push("complaint-crusher");
    const newBadges = awardBadges(badgeKeys);

    const nextCat = listMockCategories().find((c) => c.slug === scenario.categoryKey);
    const next = nextCat
      ? listMockScenarios().find(
          (s) => s.categoryId === nextCat.id && s.level === scenario.level + 1 && s.isPublished,
        )
      : undefined;

    const result: ScenarioResult = {
      attemptId,
      scenarioId: scenario.id,
      categoryKey: scenario.categoryKey,
      score,
      maxScore,
      stars,
      bestStars: bestStars(scenario.categoryKey, scenario.level),
      xpEarned,
      perStep,
      ...(after > before ? { leveledUp: { newLevel: after } } : {}),
      newBadges,
      questsCompleted,
      nextScenarioId: next?.id ?? null,
    };
    attempt.result = result;
    attempt.finishedAt = new Date().toISOString();
    return result;
  },
};