import "server-only";

import type {
  AdminCategoryItem,
  AdminColorToken,
  AdminPublishedSlotRef,
  AdminScenarioEditorData,
  AdminScenarioListItem,
  AdminScenariosDirectoryData,
} from "@/features/admin/content/types";
import { state as mockEmployeeState } from "@/data/mock/state";
import { requireAdmin } from "@/server/admin/guard";
import {
  getMockScenario,
  listMockBossPersonas,
  listMockCategories,
  listMockScenarios,
} from "@/server/admin/mock/content";

function isRealMode(): boolean {
  return process.env.DATA_SOURCE === "real";
}

function compareChoiceIds(a: { id: string }, b: { id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export async function loadAdminCategories(): Promise<AdminCategoryItem[]> {
  await requireAdmin();

  if (!isRealMode()) {
    const categories = listMockCategories();
    const scenarios = listMockScenarios();
    const bosses = listMockBossPersonas();

    return categories.map((cat) => {
      const inCat = scenarios.filter((s) => s.categoryId === cat.id);
      const boss = bosses.find((b) => b.categoryId === cat.id);
      return {
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        colorToken: cat.colorToken,
        objectKey: cat.objectKey,
        order: cat.order,
        bossName: boss?.name ?? null,
        scenarioCount: inCat.length,
        publishedCount: inCat.filter((s) => s.isPublished).length,
      };
    });
  }

  const { db } = await import("@/server/db");
  const categories = await db.category.findMany({
    orderBy: { order: "asc" },
    include: {
      bossPersona: { select: { name: true } },
      scenarios: { select: { id: true, isPublished: true } },
    },
  });

  return categories.map((cat) => ({
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    description: cat.description,
    colorToken: cat.colorToken as AdminColorToken,
    objectKey: cat.objectKey,
    order: cat.order,
    bossName: cat.bossPersona?.name ?? null,
    scenarioCount: cat.scenarios.length,
    publishedCount: cat.scenarios.filter((s) => s.isPublished).length,
  }));
}

export async function loadAdminScenariosDirectory(): Promise<AdminScenariosDirectoryData> {
  await requireAdmin();

  if (!isRealMode()) {
    const categories = await loadAdminCategories();
    const categoryById = new Map(categories.map((c) => [c.id, c]));
    const attempts = Array.from(mockEmployeeState.attempts.values());

    const scenarios: AdminScenarioListItem[] = listMockScenarios()
      .map((s) => {
        const cat = categoryById.get(s.categoryId);
        return {
          id: s.id,
          categoryId: s.categoryId,
          categorySlug: cat?.slug ?? "",
          categoryName: cat?.name ?? "Unknown",
          categoryColorToken: cat?.colorToken ?? "peach",
          level: s.level,
          title: s.title,
          situation: s.situation,
          difficulty: s.difficulty,
          xpReward: s.xpReward,
          isPublished: s.isPublished,
          stepCount: s.steps.length,
          attemptCount: attempts.filter((a) => a.scenarioId === s.id).length,
          createdAt: s.createdAt,
        };
      })
      .sort((a, b) => {
        const catOrderA = categoryById.get(a.categoryId)?.order ?? 99;
        const catOrderB = categoryById.get(b.categoryId)?.order ?? 99;
        if (catOrderA !== catOrderB) return catOrderA - catOrderB;
        if (a.level !== b.level) return a.level - b.level;
        if (a.isPublished !== b.isPublished) return a.isPublished ? -1 : 1;
        return a.title.localeCompare(b.title);
      });

    return { categories, scenarios };
  }

  const { db } = await import("@/server/db");
  const [categories, dbScenarios] = await Promise.all([
    loadAdminCategories(),
    db.scenario.findMany({
      orderBy: [{ category: { order: "asc" } }, { level: "asc" }, { isPublished: "desc" }, { title: "asc" }],
      include: {
        category: {
          select: { id: true, slug: true, name: true, colorToken: true },
        },
        _count: {
          select: { steps: true, attempts: true },
        },
      },
    }),
  ]);

  const scenarios: AdminScenarioListItem[] = dbScenarios.map((s) => ({
    id: s.id,
    categoryId: s.categoryId,
    categorySlug: s.category.slug,
    categoryName: s.category.name,
    categoryColorToken: s.category.colorToken as AdminColorToken,
    level: s.level,
    title: s.title,
    situation: s.situation,
    difficulty: s.difficulty,
    xpReward: s.xpReward,
    isPublished: s.isPublished,
    stepCount: s._count.steps,
    attemptCount: s._count.attempts,
    createdAt: s.createdAt.toISOString(),
  }));

  return { categories, scenarios };
}

export async function loadAdminScenarioEditor(
  id: string,
): Promise<AdminScenarioEditorData | null> {
  await requireAdmin();

  if (!isRealMode()) {
    const scenario = getMockScenario(id);
    if (!scenario) return null;

    const categories = await loadAdminCategories();
    const attempts = Array.from(mockEmployeeState.attempts.values());
    const attemptCount = attempts.filter((a) => a.scenarioId === scenario.id).length;

    const stepAnswerCounts = new Map<string, number>();
    const choiceAnswerCounts = new Map<string, number>();
    for (const att of attempts) {
      if (att.scenarioId !== scenario.id) continue;
      for (const ans of att.answers) {
        stepAnswerCounts.set(ans.stepId, (stepAnswerCounts.get(ans.stepId) ?? 0) + 1);
        choiceAnswerCounts.set(ans.choiceId, (choiceAnswerCounts.get(ans.choiceId) ?? 0) + 1);
      }
    }

    const publishedBySlot: Record<string, AdminPublishedSlotRef> = {};
    for (const sc of listMockScenarios()) {
      if (sc.isPublished) {
        publishedBySlot[`${sc.categoryId}:${sc.level}`] = {
          id: sc.id,
          title: sc.title,
        };
      }
    }

    return {
      scenario: {
        id: scenario.id,
        categoryId: scenario.categoryId,
        level: scenario.level,
        title: scenario.title,
        situation: scenario.situation,
        difficulty: scenario.difficulty,
        xpReward: scenario.xpReward,
        isPublished: scenario.isPublished,
        attemptCount,
        createdAt: scenario.createdAt,
        steps: [...scenario.steps]
          .sort((a, b) => a.order - b.order)
          .map((st) => ({
            id: st.id,
            scenarioId: st.scenarioId,
            order: st.order,
            customerMessage: st.customerMessage,
            answerCount: stepAnswerCounts.get(st.id) ?? 0,
            choices: [...st.choices].sort(compareChoiceIds).map((c) => ({
              id: c.id,
              stepId: c.stepId,
              text: c.text,
              rating: c.rating,
              points: c.points,
              feedback: c.feedback,
              nextStepId: c.nextStepId,
              answerCount: choiceAnswerCounts.get(c.id) ?? 0,
            })),
          })),
      },
      categories,
      publishedBySlot,
    };
  }

  const { db } = await import("@/server/db");
  const [categories, dbScenario, publishedScenarios] = await Promise.all([
    loadAdminCategories(),
    db.scenario.findUnique({
      where: { id },
      include: {
        _count: { select: { attempts: true } },
        steps: {
          orderBy: { order: "asc" },
          include: {
            _count: { select: { attemptAnswers: true } },
            choices: {
              orderBy: { id: "asc" },
              include: {
                _count: { select: { attemptAnswers: true } },
              },
            },
          },
        },
      },
    }),
    db.scenario.findMany({
      where: { isPublished: true },
      select: { id: true, categoryId: true, level: true, title: true },
    }),
  ]);

  if (!dbScenario) return null;

  const publishedBySlot: Record<string, AdminPublishedSlotRef> = {};
  for (const sc of publishedScenarios) {
    publishedBySlot[`${sc.categoryId}:${sc.level}`] = {
      id: sc.id,
      title: sc.title,
    };
  }

  return {
    scenario: {
      id: dbScenario.id,
      categoryId: dbScenario.categoryId,
      level: dbScenario.level,
      title: dbScenario.title,
      situation: dbScenario.situation,
      difficulty: dbScenario.difficulty,
      xpReward: dbScenario.xpReward,
      isPublished: dbScenario.isPublished,
      attemptCount: dbScenario._count.attempts,
      createdAt: dbScenario.createdAt.toISOString(),
      steps: dbScenario.steps.map((st) => ({
        id: st.id,
        scenarioId: st.scenarioId,
        order: st.order,
        customerMessage: st.customerMessage,
        answerCount: st._count.attemptAnswers,
        choices: st.choices.map((c) => ({
          id: c.id,
          stepId: c.stepId,
          text: c.text,
          rating: c.rating,
          points: c.points,
          feedback: c.feedback,
          nextStepId: c.nextStepId,
          answerCount: c._count.attemptAnswers,
        })),
      })),
    },
    categories,
    publishedBySlot,
  };
}
