"use server";

import { revalidatePath } from "next/cache";
import { state as mockEmployeeState } from "@/data/mock/state";
import type {
  AdminContentActionResult,
  CreateScenarioDraftInput,
  DeleteScenarioInput,
  SaveScenarioInput,
  SetScenarioPublishedInput,
  UpdateCategoryInput,
} from "@/features/admin/content/types";
import { todayISO } from "@/lib/time";
import { requireAdmin } from "@/server/admin/guard";
import {
  createMockScenario,
  deleteMockScenario,
  getMockCategory,
  getMockScenario,
  listMockScenarios,
  nextMockContentId,
  updateMockCategory,
  updateMockScenario,
  type MockAdminChoice,
  type MockAdminScenarioStep,
} from "@/server/admin/mock/content";
import { reassignActiveMockAssignments } from "@/server/manager/mock";
import {
  createScenarioDraftSchema,
  deleteScenarioSchema,
  generateOrderedChoiceIds,
  saveScenarioSchema,
  setScenarioPublishedSchema,
  updateCategorySchema,
  validatePublishableSteps,
  validateStepGraph,
  zodFieldErrors,
} from "./validation";

class ContentRuleError extends Error {}

function isRealMode(): boolean {
  return process.env.DATA_SOURCE === "real";
}

function revalidateContentPaths(options: {
  scenarioId?: string;
  categorySlugs?: readonly string[];
  levels?: readonly number[];
}) {
  revalidatePath("/admin");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/scenarios");
  if (options.scenarioId) {
    revalidatePath(`/admin/scenarios/${options.scenarioId}`);
  }
  revalidatePath("/");
  revalidatePath("/training");
  for (const slug of new Set(options.categorySlugs ?? [])) {
    if (!slug) continue;
    revalidatePath(`/training/${slug}`);
    revalidatePath(`/training/${slug}/boss`);
    for (const lvl of new Set(options.levels ?? [1, 2, 3, 4])) {
      revalidatePath(`/training/${slug}/${lvl}`);
    }
  }
  revalidatePath("/manager");
  revalidatePath("/manager/assignments");
  revalidatePath("/assignments");
}

export async function updateCategoryAction(
  rawInput: UpdateCategoryInput,
): Promise<AdminContentActionResult> {
  await requireAdmin();

  const parsed = updateCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error);
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category input.",
      fieldErrors,
    };
  }

  const { id, name, description } = parsed.data;

  try {
    if (!isRealMode()) {
      const updated = updateMockCategory(id, { name, description });
      if (!updated) {
        return { ok: false, error: "Category not found." };
      }
      revalidateContentPaths({ categorySlugs: [updated.slug] });
      return { ok: true, id: updated.id };
    }

    const { db } = await import("@/server/db");
    const existing = await db.category.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) {
      return { ok: false, error: "Category not found." };
    }

    await db.category.update({
      where: { id },
      data: { name, description },
    });

    revalidateContentPaths({ categorySlugs: [existing.slug] });
    return { ok: true, id };
  } catch (err) {
    if (err instanceof ContentRuleError) {
      return { ok: false, error: err.message };
    }
    console.error("updateCategoryAction error:", err);
    return { ok: false, error: "Failed to update category." };
  }
}

export async function createScenarioDraftAction(
  rawInput: CreateScenarioDraftInput,
): Promise<AdminContentActionResult> {
  await requireAdmin();

  const parsed = createScenarioDraftSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid scenario details.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const { title, categoryId, level, difficulty, xpReward, situation } = parsed.data;

  try {
    if (!isRealMode()) {
      const cat = getMockCategory(categoryId);
      if (!cat) {
        return {
          ok: false,
          error: "Selected category was not found.",
          fieldErrors: { categoryId: "Category not found" },
        };
      }
      const created = createMockScenario({
        categoryId,
        level,
        title,
        situation,
        difficulty,
        xpReward,
        isPublished: false,
      });
      revalidateContentPaths({
        scenarioId: created.id,
        categorySlugs: [cat.slug],
        levels: [level],
      });
      return { ok: true, id: created.id };
    }

    const { db } = await import("@/server/db");
    const cat = await db.category.findUnique({
      where: { id: categoryId },
      select: { id: true, slug: true },
    });
    if (!cat) {
      return {
        ok: false,
        error: "Selected category was not found.",
        fieldErrors: { categoryId: "Category not found" },
      };
    }

    const created = await db.scenario.create({
      data: {
        categoryId,
        level,
        title,
        situation,
        difficulty,
        xpReward,
        isPublished: false,
      },
      select: { id: true },
    });

    revalidateContentPaths({
      scenarioId: created.id,
      categorySlugs: [cat.slug],
      levels: [level],
    });
    return { ok: true, id: created.id };
  } catch (err) {
    if (err instanceof ContentRuleError) {
      return { ok: false, error: err.message };
    }
    console.error("createScenarioDraftAction error:", err);
    return { ok: false, error: "Failed to create draft scenario." };
  }
}

export async function saveScenarioAction(
  rawInput: SaveScenarioInput,
): Promise<AdminContentActionResult> {
  await requireAdmin();

  const parsed = saveScenarioSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid scenario payload.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const data = parsed.data;
  const graphCheck = validateStepGraph(data.steps);
  if (!graphCheck.ok) {
    return { ok: false, error: graphCheck.error };
  }

  try {
    if (!isRealMode()) {
      const existing = getMockScenario(data.id);
      if (!existing) {
        return { ok: false, error: "Scenario not found." };
      }

      const targetCategory = getMockCategory(data.categoryId);
      if (!targetCategory) {
        return {
          ok: false,
          error: "Selected category was not found.",
          fieldErrors: { categoryId: "Category not found" },
        };
      }

      const existingCategory = getMockCategory(existing.categoryId);

      if (
        existing.isPublished &&
        (data.categoryId !== existing.categoryId || data.level !== existing.level)
      ) {
        const otherPublished = listMockScenarios().some(
          (s) =>
            s.id !== existing.id &&
            s.categoryId === existing.categoryId &&
            s.level === existing.level &&
            s.isPublished,
        );
        if (!otherPublished) {
          return {
            ok: false,
            error:
              "Cannot move the only published scenario to another category or level. Publish a replacement in this slot first.",
          };
        }
      }

      const existingStepMap = new Map(existing.steps.map((s) => [s.id, s]));
      const existingChoiceStepMap = new Map<string, string>();
      for (const st of existing.steps) {
        for (const ch of st.choices) {
          existingChoiceStepMap.set(ch.id, st.id);
        }
      }

      for (const step of data.steps) {
        if (step.id && !existingStepMap.has(step.id)) {
          return { ok: false, error: "Submitted step does not belong to this scenario." };
        }
        for (const ch of step.choices) {
          if (ch.id) {
            const ownerStepId = existingChoiceStepMap.get(ch.id);
            if (!ownerStepId || ownerStepId !== step.id) {
              return { ok: false, error: "Submitted choice does not belong to this step." };
            }
          }
        }
      }

      const retainedStepIds = new Set(
        data.steps.map((s) => s.id).filter((id): id is string => Boolean(id)),
      );
      const retainedChoiceIds = new Set(
        data.steps.flatMap((s) =>
          s.choices.map((c) => c.id).filter((id): id is string => Boolean(id)),
        ),
      );

      const removedStepIds = existing.steps
        .map((s) => s.id)
        .filter((id) => !retainedStepIds.has(id));
      const removedChoiceIds = existing.steps
        .flatMap((s) => s.choices.map((c) => c.id))
        .filter((id) => !retainedChoiceIds.has(id));

      const attempts = Array.from(mockEmployeeState.attempts.values()).filter(
        (a) => a.scenarioId === existing.id,
      );
      const removedStepIdSet = new Set(removedStepIds);
      const removedChoiceIdSet = new Set(removedChoiceIds);
      for (const att of attempts) {
        if (att.answers.some((a) => removedStepIdSet.has(a.stepId))) {
          return {
            ok: false,
            error: "Cannot remove a step that already has employee answers.",
          };
        }
        if (att.answers.some((a) => removedChoiceIdSet.has(a.choiceId))) {
          return {
            ok: false,
            error: "Cannot remove a choice that already has employee answers.",
          };
        }
      }

      if (existing.isPublished) {
        const pubCheck = validatePublishableSteps(data.steps);
        if (!pubCheck.ok) {
          return { ok: false, error: pubCheck.error };
        }
      }

      const resolvedStepIdByKey = new Map<string, string>();
      const stepRealIds = data.steps.map((s) => {
        const realId = s.id ?? nextMockContentId(`${existing.id}-s`);
        resolvedStepIdByKey.set(s.clientKey, realId);
        if (s.id) resolvedStepIdByKey.set(s.id, realId);
        return realId;
      });

      const nextSteps: MockAdminScenarioStep[] = data.steps.map((step, idx) => {
        const realStepId = stepRealIds[idx]!;
        const prevStep = step.id ? existingStepMap.get(step.id) : undefined;
        const existingChoiceIds = prevStep ? prevStep.choices.map((c) => c.id) : [];
        const newChoicesCount = step.choices.filter((c) => !c.id).length;
        const generatedIds = generateOrderedChoiceIds(
          existingChoiceIds,
          realStepId,
          newChoicesCount,
        );
        let genIdx = 0;

        const nextChoices: MockAdminChoice[] = step.choices.map((choice) => {
          const realChoiceId = choice.id ?? generatedIds[genIdx++]!;
          const resolvedNextStepId =
            choice.nextStepKey === null
              ? null
              : (resolvedStepIdByKey.get(choice.nextStepKey) ?? null);
          return {
            id: realChoiceId,
            stepId: realStepId,
            text: choice.text,
            rating: choice.rating,
            points: choice.points,
            feedback: choice.feedback,
            nextStepId: resolvedNextStepId,
          };
        });

        return {
          id: realStepId,
          scenarioId: existing.id,
          order: idx + 1,
          customerMessage: step.customerMessage,
          choices: nextChoices,
        };
      });

      updateMockScenario(existing.id, {
        title: data.title,
        situation: data.situation,
        categoryId: data.categoryId,
        level: data.level,
        difficulty: data.difficulty,
        xpReward: data.xpReward,
        steps: nextSteps,
      });

      revalidateContentPaths({
        scenarioId: existing.id,
        categorySlugs: [existingCategory?.slug ?? "", targetCategory.slug],
        levels: [existing.level, data.level],
      });
      return { ok: true, id: existing.id };
    }

    const { db } = await import("@/server/db");

    const result = await db.$transaction(async (tx) => {
      const existing = await tx.scenario.findUnique({
        where: { id: data.id },
        include: {
          category: { select: { id: true, slug: true } },
          steps: {
            orderBy: { order: "asc" },
            include: {
              choices: { orderBy: { id: "asc" } },
            },
          },
        },
      });

      if (!existing) {
        throw new ContentRuleError("Scenario not found.");
      }

      const targetCategory = await tx.category.findUnique({
        where: { id: data.categoryId },
        select: { id: true, slug: true },
      });
      if (!targetCategory) {
        throw new ContentRuleError("Selected category was not found.");
      }

      if (
        existing.isPublished &&
        (data.categoryId !== existing.categoryId || data.level !== existing.level)
      ) {
        const otherPublishedCount = await tx.scenario.count({
          where: {
            id: { not: existing.id },
            categoryId: existing.categoryId,
            level: existing.level,
            isPublished: true,
          },
        });
        if (otherPublishedCount === 0) {
          throw new ContentRuleError(
            "Cannot move the only published scenario to another category or level. Publish a replacement in this slot first.",
          );
        }
      }

      const existingStepMap = new Map(existing.steps.map((s) => [s.id, s]));
      const existingChoiceStepMap = new Map<string, string>();
      for (const st of existing.steps) {
        for (const ch of st.choices) {
          existingChoiceStepMap.set(ch.id, st.id);
        }
      }

      for (const step of data.steps) {
        if (step.id && !existingStepMap.has(step.id)) {
          throw new ContentRuleError("Submitted step does not belong to this scenario.");
        }
        for (const ch of step.choices) {
          if (ch.id) {
            const ownerStepId = existingChoiceStepMap.get(ch.id);
            if (!ownerStepId || ownerStepId !== step.id) {
              throw new ContentRuleError("Submitted choice does not belong to this step.");
            }
          }
        }
      }

      const retainedStepIds = new Set(
        data.steps.map((s) => s.id).filter((id): id is string => Boolean(id)),
      );
      const retainedChoiceIds = new Set(
        data.steps.flatMap((s) =>
          s.choices.map((c) => c.id).filter((id): id is string => Boolean(id)),
        ),
      );

      const removedStepIds = existing.steps
        .map((s) => s.id)
        .filter((id) => !retainedStepIds.has(id));
      const removedChoiceIds = existing.steps
        .flatMap((s) => s.choices.map((c) => c.id))
        .filter((id) => !retainedChoiceIds.has(id));

      if (removedStepIds.length > 0) {
        const stepAnswerCount = await tx.attemptAnswer.count({
          where: { stepId: { in: removedStepIds } },
        });
        if (stepAnswerCount > 0) {
          throw new ContentRuleError(
            "Cannot remove a step that already has employee answers.",
          );
        }
      }

      if (removedChoiceIds.length > 0) {
        const choiceAnswerCount = await tx.attemptAnswer.count({
          where: { choiceId: { in: removedChoiceIds } },
        });
        if (choiceAnswerCount > 0) {
          throw new ContentRuleError(
            "Cannot remove a choice that already has employee answers.",
          );
        }
      }

      if (existing.isPublished) {
        const pubCheck = validatePublishableSteps(data.steps);
        if (!pubCheck.ok) {
          throw new ContentRuleError(pubCheck.error);
        }
      }

      await tx.scenario.update({
        where: { id: existing.id },
        data: {
          title: data.title,
          situation: data.situation,
          categoryId: data.categoryId,
          level: data.level,
          difficulty: data.difficulty,
          xpReward: data.xpReward,
        },
      });

      const resolvedStepIdByKey = new Map<string, string>();
      const stepRealIds: string[] = [];

      for (let idx = 0; idx < data.steps.length; idx++) {
        const step = data.steps[idx]!;
        if (step.id) {
          await tx.scenarioStep.update({
            where: { id: step.id },
            data: {
              order: idx + 1,
              customerMessage: step.customerMessage,
            },
          });
          resolvedStepIdByKey.set(step.clientKey, step.id);
          resolvedStepIdByKey.set(step.id, step.id);
          stepRealIds.push(step.id);
        } else {
          const createdStep = await tx.scenarioStep.create({
            data: {
              scenarioId: existing.id,
              order: idx + 1,
              customerMessage: step.customerMessage,
            },
            select: { id: true },
          });
          resolvedStepIdByKey.set(step.clientKey, createdStep.id);
          stepRealIds.push(createdStep.id);
        }
      }

      for (let idx = 0; idx < data.steps.length; idx++) {
        const step = data.steps[idx]!;
        const realStepId = stepRealIds[idx]!;
        const prevStep = step.id ? existingStepMap.get(step.id) : undefined;
        const existingChoiceIds = prevStep ? prevStep.choices.map((c) => c.id) : [];
        const newChoicesCount = step.choices.filter((c) => !c.id).length;
        const generatedIds = generateOrderedChoiceIds(
          existingChoiceIds,
          realStepId,
          newChoicesCount,
        );
        let genIdx = 0;

        for (const choice of step.choices) {
          const resolvedNextStepId =
            choice.nextStepKey === null
              ? null
              : (resolvedStepIdByKey.get(choice.nextStepKey) ?? null);

          if (choice.id) {
            await tx.choice.update({
              where: { id: choice.id },
              data: {
                text: choice.text,
                rating: choice.rating,
                points: choice.points,
                feedback: choice.feedback,
                nextStepId: resolvedNextStepId,
              },
            });
          } else {
            const newChoiceId = generatedIds[genIdx++]!;
            await tx.choice.create({
              data: {
                id: newChoiceId,
                stepId: realStepId,
                text: choice.text,
                rating: choice.rating,
                points: choice.points,
                feedback: choice.feedback,
                nextStepId: resolvedNextStepId,
              },
            });
          }
        }
      }

      if (removedChoiceIds.length > 0) {
        await tx.choice.deleteMany({
          where: { id: { in: removedChoiceIds } },
        });
      }
      if (removedStepIds.length > 0) {
        await tx.scenarioStep.deleteMany({
          where: { id: { in: removedStepIds } },
        });
      }

      return {
        id: existing.id,
        oldSlug: existing.category.slug,
        newSlug: targetCategory.slug,
        oldLevel: existing.level,
        newLevel: data.level,
      };
    });

    revalidateContentPaths({
      scenarioId: result.id,
      categorySlugs: [result.oldSlug, result.newSlug],
      levels: [result.oldLevel, result.newLevel],
    });
    return { ok: true, id: result.id };
  } catch (err) {
    if (err instanceof ContentRuleError) {
      return { ok: false, error: err.message };
    }
    console.error("saveScenarioAction error:", err);
    return { ok: false, error: "Failed to save scenario." };
  }
}

export async function setScenarioPublishedAction(
  rawInput: SetScenarioPublishedInput,
): Promise<AdminContentActionResult> {
  await requireAdmin();

  const parsed = setScenarioPublishedSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid publish request.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const { id, isPublished } = parsed.data;

  try {
    if (!isRealMode()) {
      const scenario = getMockScenario(id);
      if (!scenario) {
        return { ok: false, error: "Scenario not found." };
      }

      const cat = getMockCategory(scenario.categoryId);

      if (!isPublished) {
        if (!scenario.isPublished) {
          return { ok: true, id };
        }
        const otherPublished = listMockScenarios().some(
          (s) =>
            s.id !== scenario.id &&
            s.categoryId === scenario.categoryId &&
            s.level === scenario.level &&
            s.isPublished,
        );
        if (!otherPublished) {
          return {
            ok: false,
            error:
              "Cannot unpublish the only published scenario for this category and level. Publish another scenario here to replace it.",
          };
        }
        updateMockScenario(scenario.id, { isPublished: false });
        revalidateContentPaths({
          scenarioId: scenario.id,
          categorySlugs: [cat?.slug ?? ""],
          levels: [scenario.level],
        });
        return { ok: true, id: scenario.id };
      }

      const graphCheck = validateStepGraph(
        scenario.steps.map((st) => ({
          id: st.id,
          clientKey: st.id,
          customerMessage: st.customerMessage,
          choices: st.choices.map((c) => ({
            id: c.id,
            text: c.text,
            rating: c.rating,
            points: c.points,
            feedback: c.feedback,
            nextStepKey: c.nextStepId,
          })),
        })),
      );
      if (!graphCheck.ok) {
        return { ok: false, error: graphCheck.error };
      }

      const pubCheck = validatePublishableSteps(scenario.steps);
      if (!pubCheck.ok) {
        return { ok: false, error: pubCheck.error };
      }

      const replacedIds = listMockScenarios()
        .filter(
          (other) =>
            other.id !== scenario.id &&
            other.categoryId === scenario.categoryId &&
            other.level === scenario.level &&
            other.isPublished,
        )
        .map((other) => other.id);

      for (const oldId of replacedIds) {
        updateMockScenario(oldId, { isPublished: false });
      }
      updateMockScenario(scenario.id, { isPublished: true });
      reassignActiveMockAssignments(replacedIds, scenario.id, todayISO());

      revalidateContentPaths({
        scenarioId: scenario.id,
        categorySlugs: [cat?.slug ?? ""],
        levels: [scenario.level],
      });
      return { ok: true, id: scenario.id };
    }

    const { db } = await import("@/server/db");

    const info = await db.$transaction(async (tx) => {
      const scenario = await tx.scenario.findUnique({
        where: { id },
        include: {
          category: { select: { slug: true } },
          steps: {
            orderBy: { order: "asc" },
            include: { choices: { orderBy: { id: "asc" } } },
          },
        },
      });

      if (!scenario) {
        throw new ContentRuleError("Scenario not found.");
      }

      if (!isPublished) {
        if (!scenario.isPublished) {
          return {
            id: scenario.id,
            slug: scenario.category.slug,
            level: scenario.level,
          };
        }

        const otherPublishedCount = await tx.scenario.count({
          where: {
            id: { not: scenario.id },
            categoryId: scenario.categoryId,
            level: scenario.level,
            isPublished: true,
          },
        });
        if (otherPublishedCount === 0) {
          throw new ContentRuleError(
            "Cannot unpublish the only published scenario for this category and level. Publish another scenario here to replace it.",
          );
        }

        await tx.scenario.update({
          where: { id: scenario.id },
          data: { isPublished: false },
        });

        return {
          id: scenario.id,
          slug: scenario.category.slug,
          level: scenario.level,
        };
      }

      const graphCheck = validateStepGraph(
        scenario.steps.map((st) => ({
          id: st.id,
          clientKey: st.id,
          customerMessage: st.customerMessage,
          choices: st.choices.map((c) => ({
            id: c.id,
            text: c.text,
            rating: c.rating,
            points: c.points,
            feedback: c.feedback,
            nextStepKey: c.nextStepId,
          })),
        })),
      );
      if (!graphCheck.ok) {
        throw new ContentRuleError(graphCheck.error);
      }

      const pubCheck = validatePublishableSteps(scenario.steps);
      if (!pubCheck.ok) {
        throw new ContentRuleError(pubCheck.error);
      }

      const replaced = await tx.scenario.findMany({
        where: {
          id: { not: scenario.id },
          categoryId: scenario.categoryId,
          level: scenario.level,
          isPublished: true,
        },
        select: { id: true },
      });
      const replacedIds = replaced.map((r) => r.id);

      await tx.scenario.updateMany({
        where: {
          id: { not: scenario.id },
          categoryId: scenario.categoryId,
          level: scenario.level,
          isPublished: true,
        },
        data: { isPublished: false },
      });

      await tx.scenario.update({
        where: { id: scenario.id },
        data: { isPublished: true },
      });

      if (replacedIds.length > 0) {
        const todayStartIst = new Date(`${todayISO()}T00:00:00+05:30`);
        const activeAssignments = await tx.assignment.findMany({
          where: {
            scenarioId: { in: [...replacedIds, scenario.id] },
            dueDate: { gte: todayStartIst },
          },
          orderBy: [{ dueDate: "desc" }, { createdAt: "asc" }],
          select: {
            id: true,
            teamId: true,
            scenarioId: true,
            dueDate: true,
          },
        });

        const byTeam = new Map<string, typeof activeAssignments>();
        for (const row of activeAssignments) {
          const list = byTeam.get(row.teamId) ?? [];
          list.push(row);
          byTeam.set(row.teamId, list);
        }

        const deleteIds: string[] = [];
        const moveIds: string[] = [];
        for (const teamRows of byTeam.values()) {
          const keep =
            teamRows.find((r) => r.scenarioId === scenario.id) ?? teamRows[0]!;
          if (keep.scenarioId !== scenario.id) {
            moveIds.push(keep.id);
          }
          for (const row of teamRows) {
            if (row.id !== keep.id) {
              deleteIds.push(row.id);
            }
          }
        }

        if (deleteIds.length > 0) {
          await tx.assignment.deleteMany({
            where: { id: { in: deleteIds } },
          });
        }
        if (moveIds.length > 0) {
          await tx.assignment.updateMany({
            where: { id: { in: moveIds } },
            data: { scenarioId: scenario.id },
          });
        }
      }

      return {
        id: scenario.id,
        slug: scenario.category.slug,
        level: scenario.level,
      };
    });

    revalidateContentPaths({
      scenarioId: info.id,
      categorySlugs: [info.slug],
      levels: [info.level],
    });
    return { ok: true, id: info.id };
  } catch (err) {
    if (err instanceof ContentRuleError) {
      return { ok: false, error: err.message };
    }
    console.error("setScenarioPublishedAction error:", err);
    return { ok: false, error: "Failed to update publish status." };
  }
}

export async function deleteScenarioAction(
  rawInput: DeleteScenarioInput,
): Promise<AdminContentActionResult> {
  await requireAdmin();

  const parsed = deleteScenarioSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid delete request.",
      fieldErrors: zodFieldErrors(parsed.error),
    };
  }

  const { id } = parsed.data;

  try {
    if (!isRealMode()) {
      const scenario = getMockScenario(id);
      if (!scenario) {
        return { ok: false, error: "Scenario not found." };
      }

      if (scenario.isPublished) {
        const otherPublished = listMockScenarios().some(
          (s) =>
            s.id !== scenario.id &&
            s.categoryId === scenario.categoryId &&
            s.level === scenario.level &&
            s.isPublished,
        );
        if (!otherPublished) {
          return {
            ok: false,
            error:
              "Cannot delete the only published scenario for this category and level. Publish a replacement first.",
          };
        }
      }

      const hasAttempts = Array.from(mockEmployeeState.attempts.values()).some(
        (a) => a.scenarioId === scenario.id,
      );
      if (hasAttempts) {
        return {
          ok: false,
          error: "Cannot delete a scenario that has employee attempts.",
        };
      }

      const cat = getMockCategory(scenario.categoryId);
      deleteMockScenario(scenario.id);
      revalidateContentPaths({
        categorySlugs: [cat?.slug ?? ""],
        levels: [scenario.level],
      });
      return { ok: true, id: scenario.id };
    }

    const { db } = await import("@/server/db");

    const info = await db.$transaction(async (tx) => {
      const scenario = await tx.scenario.findUnique({
        where: { id },
        include: {
          category: { select: { slug: true } },
        },
      });
      if (!scenario) {
        throw new ContentRuleError("Scenario not found.");
      }

      if (scenario.isPublished) {
        const otherPublishedCount = await tx.scenario.count({
          where: {
            id: { not: scenario.id },
            categoryId: scenario.categoryId,
            level: scenario.level,
            isPublished: true,
          },
        });
        if (otherPublishedCount === 0) {
          throw new ContentRuleError(
            "Cannot delete the only published scenario for this category and level. Publish a replacement first.",
          );
        }
      }

      const attemptCount = await tx.attempt.count({
        where: { scenarioId: scenario.id },
      });
      if (attemptCount > 0) {
        throw new ContentRuleError(
          "Cannot delete a scenario that has employee attempts.",
        );
      }

      await tx.scenario.delete({
        where: { id: scenario.id },
      });

      return {
        id: scenario.id,
        slug: scenario.category.slug,
        level: scenario.level,
      };
    });

    revalidateContentPaths({
      categorySlugs: [info.slug],
      levels: [info.level],
    });
    return { ok: true, id: info.id };
  } catch (err) {
    if (err instanceof ContentRuleError) {
      return { ok: false, error: err.message };
    }
    console.error("deleteScenarioAction error:", err);
    return { ok: false, error: "Failed to delete scenario." };
  }
}
