import { z } from "zod";
import type { SaveScenarioStepInput } from "@/features/admin/content/types";

export const updateCategorySchema = z.object({
  id: z.string().trim().min(1, "Category id is required"),
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name must be at most 60 characters"),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters")
    .max(300, "Description must be at most 300 characters"),
});

export const createScenarioDraftSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(120, "Title must be at most 120 characters"),
  categoryId: z.string().trim().min(1, "Category is required"),
  level: z.number().int().min(1, "Level must be 1 to 4").max(4, "Level must be 1 to 4"),
  difficulty: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  xpReward: z
    .number()
    .int()
    .min(5, "XP reward must be at least 5")
    .max(5000, "XP reward must be at most 5000"),
  situation: z
    .string()
    .trim()
    .min(5, "Situation must be at least 5 characters")
    .max(1000, "Situation must be at most 1000 characters"),
});

export const saveScenarioChoiceSchema = z.object({
  id: z.string().trim().min(1).nullable().optional(),
  text: z
    .string()
    .trim()
    .min(1, "Choice text is required")
    .max(1000, "Choice text must be at most 1000 characters"),
  rating: z.enum(["BEST", "OKAY", "POOR"]),
  points: z
    .number()
    .int()
    .min(0, "Points must be 0 or higher")
    .max(1000, "Points must be at most 1000"),
  feedback: z
    .string()
    .trim()
    .min(1, "Feedback is required")
    .max(1000, "Feedback must be at most 1000 characters"),
  nextStepKey: z.string().trim().min(1).nullable(),
});

export const saveScenarioStepSchema = z.object({
  id: z.string().trim().min(1).nullable().optional(),
  clientKey: z.string().trim().min(1, "Step key is required"),
  customerMessage: z
    .string()
    .trim()
    .min(1, "Customer message is required")
    .max(1500, "Customer message must be at most 1500 characters"),
  choices: z.array(saveScenarioChoiceSchema),
});

export const saveScenarioSchema = z.object({
  id: z.string().trim().min(1, "Scenario id is required"),
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(120, "Title must be at most 120 characters"),
  situation: z
    .string()
    .trim()
    .min(5, "Situation must be at least 5 characters")
    .max(1000, "Situation must be at most 1000 characters"),
  categoryId: z.string().trim().min(1, "Category is required"),
  level: z.number().int().min(1, "Level must be 1 to 4").max(4, "Level must be 1 to 4"),
  difficulty: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  xpReward: z
    .number()
    .int()
    .min(5, "XP reward must be at least 5")
    .max(5000, "XP reward must be at most 5000"),
  steps: z.array(saveScenarioStepSchema),
});

export const setScenarioPublishedSchema = z.object({
  id: z.string().trim().min(1, "Scenario id is required"),
  isPublished: z.boolean(),
});

export const deleteScenarioSchema = z.object({
  id: z.string().trim().min(1, "Scenario id is required"),
});

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export type ValidationCheckResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string };

/**
 * Validates step transitions:
 * - all step clientKeys and existing step/choice ids are unique
 * - every non-null nextStepKey resolves to a step in the same submitted list
 * - no self-loops or cycles exist in the step transition graph
 */
export function validateStepGraph(
  steps: readonly SaveScenarioStepInput[],
): ValidationCheckResult {
  const stepIndexByKey = new Map<string, number>();
  const seenStepIds = new Set<string>();
  const seenChoiceIds = new Set<string>();

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    if (stepIndexByKey.has(step.clientKey)) {
      return { ok: false, error: "Duplicate step key in submission." };
    }
    stepIndexByKey.set(step.clientKey, i);

    if (step.id) {
      if (seenStepIds.has(step.id)) {
        return { ok: false, error: "Duplicate step id in submission." };
      }
      seenStepIds.add(step.id);
      if (!stepIndexByKey.has(step.id)) {
        stepIndexByKey.set(step.id, i);
      }
    }

    for (const choice of step.choices) {
      if (choice.id) {
        if (seenChoiceIds.has(choice.id)) {
          return { ok: false, error: "Duplicate choice id in submission." };
        }
        seenChoiceIds.add(choice.id);
      }
    }
  }

  const adj: number[][] = Array.from({ length: steps.length }, () => []);

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    for (const choice of step.choices) {
      if (choice.nextStepKey === null) continue;
      const targetIdx = stepIndexByKey.get(choice.nextStepKey);
      if (targetIdx === undefined) {
        return {
          ok: false,
          error:
            "A choice points to a step that does not exist in this scenario or was removed.",
        };
      }
      if (targetIdx === i) {
        return {
          ok: false,
          error: "A choice cannot point back to the same step (cycle detected).",
        };
      }
      adj[i]!.push(targetIdx);
    }
  }

  // 3-color DFS cycle detection: 0 = unvisited, 1 = visiting, 2 = visited
  const color = new Uint8Array(steps.length);
  function hasCycle(node: number): boolean {
    color[node] = 1;
    for (const next of adj[node]!) {
      if (color[next] === 1) return true;
      if (color[next] === 0 && hasCycle(next)) return true;
    }
    color[node] = 2;
    return false;
  }

  for (let i = 0; i < steps.length; i++) {
    if (color[i] === 0 && hasCycle(i)) {
      return {
        ok: false,
        error: "Step transitions cannot contain a cycle or loop back to an earlier step.",
      };
    }
  }

  return { ok: true };
}

/**
 * Validates that a scenario is ready to be published:
 * - at least 1 step
 * - every step has 2+ choices
 * - every step has at least one BEST choice with the highest points in that step
 */
export function validatePublishableSteps(
  steps: readonly {
    readonly choices: readonly {
      readonly rating: "BEST" | "OKAY" | "POOR";
      readonly points: number;
    }[];
  }[],
): ValidationCheckResult {
  if (steps.length < 1) {
    return {
      ok: false,
      error: "A publishable scenario must have at least 1 step.",
    };
  }

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    if (step.choices.length < 2) {
      return {
        ok: false,
        error: `Step ${i + 1} must have at least 2 choices before publishing.`,
      };
    }

    const bestChoices = step.choices.filter((c) => c.rating === "BEST");
    if (bestChoices.length === 0) {
      return {
        ok: false,
        error: `Step ${i + 1} must have at least one BEST choice before publishing.`,
      };
    }

    const maxPoints = Math.max(...step.choices.map((c) => c.points));
    if (!bestChoices.some((c) => c.points === maxPoints)) {
      return {
        ok: false,
        error: `Step ${i + 1}: at least one BEST choice must have the highest points (${maxPoints}).`,
      };
    }
  }

  return { ok: true };
}

function randomHex6(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 6);
}

/**
 * Generates `count` new choice IDs that sort strictly after all `existingIds`
 * (and in exact ascending order matching the admin's list order), because employee
 * choice lists are displayed ordered by `id ASC`.
 */
export function generateOrderedChoiceIds(
  existingIds: readonly string[],
  stepId: string,
  count: number,
): string[] {
  if (count <= 0) return [];

  let maxId = "";
  for (const id of existingIds) {
    if (id > maxId) {
      maxId = id;
    }
  }

  const incrementedMatch = maxId.match(/^(.*)z(\d{4})[0-9a-f]{6}$/);
  if (incrementedMatch) {
    const prefix = incrementedMatch[1]!;
    const startNum = Number(incrementedMatch[2]!) + 1;
    if (startNum + count <= 9999) {
      return Array.from(
        { length: count },
        (_, i) => `${prefix}z${String(startNum + i).padStart(4, "0")}${randomHex6()}`,
      );
    }
  }

  const safeStep = stepId.toLowerCase().replace(/[^a-z0-9]/g, "") || "step";
  const base = maxId ? `${maxId}z` : `ch${safeStep}z`;

  return Array.from(
    { length: count },
    (_, i) => `${base}${String(i + 1).padStart(4, "0")}${randomHex6()}`,
  );
}
