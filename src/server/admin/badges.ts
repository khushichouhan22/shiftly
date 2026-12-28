"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { GAME_OBJECT_NAMES } from "@/assets/objects";
import type {
  AdminBadgeRow,
  AdminBadgesData,
  CreateBadgeInput,
  DeleteBadgeInput,
  UpdateBadgeInput,
} from "@/features/admin/badges/types";
import { requireAdmin, type AdminActionResult } from "./guard";
import {
  createMockBadge,
  deleteMockBadge,
  listMockBadges,
  updateMockBadge,
  type MockAdminBadge,
} from "./mock/badges";

const BADGE_RULE_VALUES = [
  "scenarios_completed",
  "perfect_scores",
  "streak_days",
  "category_stars",
  "boss_wins",
  "team_assignments",
] as const;

const BADGE_KEY_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const BadgeKeySchema = z
  .string()
  .trim()
  .min(2, "Key must be at least 2 characters")
  .max(64, "Key must be 64 characters or fewer")
  .regex(
    BADGE_KEY_REGEX,
    "Use lowercase letters, numbers, and hyphens only (e.g. fast-learner)",
  );

const BadgeFieldsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be 80 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(4, "Description must be at least 4 characters")
    .max(240, "Description must be 240 characters or fewer"),
  objectKey: z.enum(GAME_OBJECT_NAMES, {
    message: "Select a valid badge image",
  }),
  ruleType: z.enum(BADGE_RULE_VALUES, {
    message: "Select a valid badge rule",
  }),
  ruleValue: z
    .number({ message: "Rule value must be a positive whole number" })
    .int("Rule value must be a whole number")
    .min(1, "Rule value must be at least 1")
    .max(100_000, "Rule value must be 100,000 or fewer"),
});

const CreateBadgeSchema = BadgeFieldsSchema.extend({
  key: BadgeKeySchema,
});

const UpdateBadgeSchema = BadgeFieldsSchema.extend({
  id: z.string().trim().min(1, "Badge ID is required"),
});

const DeleteBadgeSchema = z.object({
  id: z.string().trim().min(1, "Badge ID is required"),
});

function mapZodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

function mapMockBadge(badge: MockAdminBadge): AdminBadgeRow {
  return {
    id: badge.id,
    key: badge.key,
    name: badge.name,
    description: badge.description,
    objectKey: badge.objectKey,
    ruleType: badge.ruleType,
    ruleValue: badge.ruleValue,
    earnedCount: badge.earnedCount,
    createdAt: badge.createdAt,
  };
}

function revalidateBadgePaths() {
  revalidatePath("/admin");
  revalidatePath("/admin/badges");
  revalidatePath("/profile");
  revalidatePath("/profile/badges");
  revalidatePath("/manager");
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/** Lists all badges with earned counts for the /admin/badges directory. */
export async function loadAdminBadges(): Promise<AdminBadgesData> {
  await requireAdmin();

  if (process.env.DATA_SOURCE !== "real") {
    return {
      badges: listMockBadges().map(mapMockBadge),
    };
  }

  const { db } = await import("@/server/db");
  const rows = await db.badge.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      _count: {
        select: { userBadges: true },
      },
    },
  });

  return {
    badges: rows.map((row) => ({
      id: row.id,
      key: row.key,
      name: row.name,
      description: row.description,
      objectKey: row.objectKey,
      ruleType: row.ruleType,
      ruleValue: row.ruleValue,
      earnedCount: row._count.userBadges,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/** Creates a new achievement badge with a unique immutable key. */
export async function createBadgeAction(
  rawInput: CreateBadgeInput,
): Promise<AdminActionResult<AdminBadgeRow>> {
  await requireAdmin();

  try {
    const parsed = CreateBadgeSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Please check the badge fields",
        fieldErrors: mapZodFieldErrors(parsed.error),
      };
    }

    const data = parsed.data;

    if (process.env.DATA_SOURCE !== "real") {
      const duplicate = listMockBadges().some(
        (b) => b.key.toLowerCase() === data.key.toLowerCase(),
      );
      if (duplicate) {
        return {
          ok: false,
          error: "A badge with this key already exists",
          fieldErrors: { key: "Key must be unique" },
        };
      }

      const created = createMockBadge(data);
      revalidateBadgePaths();
      return { ok: true, data: mapMockBadge(created) };
    }

    const { db } = await import("@/server/db");
    const existing = await db.badge.findUnique({
      where: { key: data.key },
      select: { id: true },
    });
    if (existing) {
      return {
        ok: false,
        error: "A badge with this key already exists",
        fieldErrors: { key: "Key must be unique" },
      };
    }

    const created = await db.badge.create({
      data: {
        key: data.key,
        name: data.name,
        description: data.description,
        objectKey: data.objectKey,
        ruleType: data.ruleType,
        ruleValue: data.ruleValue,
      },
    });

    revalidateBadgePaths();
    return {
      ok: true,
      data: {
        id: created.id,
        key: created.key,
        name: created.name,
        description: created.description,
        objectKey: created.objectKey,
        ruleType: created.ruleType,
        ruleValue: created.ruleValue,
        earnedCount: 0,
        createdAt: created.createdAt.toISOString(),
      },
    };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return {
        ok: false,
        error: "A badge with this key already exists",
        fieldErrors: { key: "Key must be unique" },
      };
    }
    console.error("createBadgeAction failed:", error);
    return { ok: false, error: "Failed to create badge" };
  }
}

/** Updates badge name, description, image, rule type, and rule value (key is immutable). */
export async function updateBadgeAction(
  rawInput: UpdateBadgeInput,
): Promise<AdminActionResult<AdminBadgeRow>> {
  await requireAdmin();

  try {
    const parsed = UpdateBadgeSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Please check the badge fields",
        fieldErrors: mapZodFieldErrors(parsed.error),
      };
    }

    const { id, name, description, objectKey, ruleType, ruleValue } = parsed.data;

    if (process.env.DATA_SOURCE !== "real") {
      const updated = updateMockBadge(id, {
        name,
        description,
        objectKey,
        ruleType,
        ruleValue,
      });
      if (!updated) {
        return { ok: false, error: "Badge not found" };
      }
      revalidateBadgePaths();
      return { ok: true, data: mapMockBadge(updated) };
    }

    const { db } = await import("@/server/db");
    const existing = await db.badge.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, error: "Badge not found" };
    }

    const updated = await db.badge.update({
      where: { id },
      data: {
        name,
        description,
        objectKey,
        ruleType,
        ruleValue,
      },
      include: {
        _count: {
          select: { userBadges: true },
        },
      },
    });

    revalidateBadgePaths();
    return {
      ok: true,
      data: {
        id: updated.id,
        key: updated.key,
        name: updated.name,
        description: updated.description,
        objectKey: updated.objectKey,
        ruleType: updated.ruleType,
        ruleValue: updated.ruleValue,
        earnedCount: updated._count.userBadges,
        createdAt: updated.createdAt.toISOString(),
      },
    };
  } catch (error) {
    console.error("updateBadgeAction failed:", error);
    return { ok: false, error: "Failed to update badge" };
  }
}

/** Deletes a badge and cascades removal from everyone who earned it. */
export async function deleteBadgeAction(
  rawInput: DeleteBadgeInput,
): Promise<AdminActionResult> {
  await requireAdmin();

  try {
    const parsed = DeleteBadgeSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid badge id",
      };
    }

    const { id } = parsed.data;

    if (process.env.DATA_SOURCE !== "real") {
      const deleted = deleteMockBadge(id);
      if (!deleted) {
        return { ok: false, error: "Badge not found" };
      }
      revalidateBadgePaths();
      return { ok: true, id };
    }

    const { db } = await import("@/server/db");
    const existing = await db.badge.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, error: "Badge not found" };
    }

    await db.badge.delete({ where: { id } });
    revalidateBadgePaths();
    return { ok: true, id };
  } catch (error) {
    console.error("deleteBadgeAction failed:", error);
    return { ok: false, error: "Failed to delete badge" };
  }
}
