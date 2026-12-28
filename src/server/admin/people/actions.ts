"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { Role } from "@/generated/prisma/client";
import { requireAdmin, type AdminActionResult } from "@/server/admin/guard";
import {
  createMockTeam,
  createMockUser,
  deleteMockTeam,
  deleteMockUser,
  getMockTeam,
  getMockUser,
  listMockTeams,
  listMockUsers,
  setMockUserPasswordHash,
  updateMockTeam,
  updateMockUser,
} from "@/server/admin/mock/people";
import { toFieldErrors } from "@/server/auth/validation";
import {
  createTeamSchema,
  createUserSchema,
  deleteTeamSchema,
  deleteUserSchema,
  setUserPasswordSchema,
  updateTeamSchema,
  updateUserSchema,
  type CreateTeamInput,
  type CreateUserInput,
  type DeleteTeamInput,
  type DeleteUserInput,
  type SetUserPasswordInput,
  type UpdateTeamInput,
  type UpdateUserInput,
} from "./schemas";

const BCRYPT_ROUNDS = 10;

function isEligibleManagerRole(role: Role): boolean {
  return role === Role.MANAGER || role === Role.ADMIN;
}

function isPrismaUniqueError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function revalidatePeoplePaths(): void {
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/teams");
  revalidatePath("/manager", "layout");
  revalidatePath("/manager");
  revalidatePath("/manager/assignments");
  revalidatePath("/");
  revalidatePath("/leaderboard");
  revalidatePath("/profile");
  revalidatePath("/register");
}

export async function createUserAction(
  rawInput: CreateUserInput,
): Promise<AdminActionResult> {
  await requireAdmin();

  try {
    const parsed = createUserSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Validation failed",
        fieldErrors: toFieldErrors(parsed.error),
      };
    }

    const { name, email, password, role, teamId } = parsed.data;
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    if (process.env.DATA_SOURCE !== "real") {
      if (teamId && !getMockTeam(teamId)) {
        return {
          ok: false,
          error: "Selected team does not exist",
          fieldErrors: { teamId: "Selected team does not exist" },
        };
      }
      const existing = listMockUsers().find(
        (u) => u.email.toLowerCase() === email,
      );
      if (existing) {
        return {
          ok: false,
          error: "Email is already in use",
          fieldErrors: { email: "Email is already in use" },
        };
      }
      const created = createMockUser({
        name,
        email,
        role,
        teamId,
        passwordHash,
      });
      revalidatePeoplePaths();
      return { ok: true, id: created.id };
    }

    const { db } = await import("@/server/db");

    if (teamId) {
      const team = await db.team.findUnique({
        where: { id: teamId },
        select: { id: true },
      });
      if (!team) {
        return {
          ok: false,
          error: "Selected team does not exist",
          fieldErrors: { teamId: "Selected team does not exist" },
        };
      }
    }

    const existing = await db.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) {
      return {
        ok: false,
        error: "Email is already in use",
        fieldErrors: { email: "Email is already in use" },
      };
    }

    const created = await db.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        teamId,
        avatarKey: "buddy-1",
      },
      select: { id: true },
    });

    revalidatePeoplePaths();
    return { ok: true, id: created.id };
  } catch (error) {
    if (isPrismaUniqueError(error)) {
      return {
        ok: false,
        error: "Email is already in use",
        fieldErrors: { email: "Email is already in use" },
      };
    }
    console.error("createUserAction failed:", error);
    return { ok: false, error: "Failed to create user" };
  }
}

export async function updateUserAction(
  rawInput: UpdateUserInput,
): Promise<AdminActionResult> {
  const viewer = await requireAdmin();

  try {
    const parsed = updateUserSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Validation failed",
        fieldErrors: toFieldErrors(parsed.error),
      };
    }

    const { userId, name, email, role, teamId } = parsed.data;

    if (userId === viewer.id && role !== Role.ADMIN) {
      return {
        ok: false,
        error: "You cannot demote your own admin role",
        fieldErrors: { role: "You cannot change your own admin role" },
      };
    }

    if (process.env.DATA_SOURCE !== "real") {
      const users = listMockUsers();
      const existing = getMockUser(userId);
      if (!existing) {
        return { ok: false, error: "User not found" };
      }

      if (existing.role === Role.ADMIN && role !== Role.ADMIN) {
        const adminCount = users.filter((u) => u.role === Role.ADMIN).length;
        if (adminCount <= 1) {
          return {
            ok: false,
            error: "Cannot demote the last remaining admin",
            fieldErrors: { role: "At least one admin must remain" },
          };
        }
      }

      if (teamId && !getMockTeam(teamId)) {
        return {
          ok: false,
          error: "Selected team does not exist",
          fieldErrors: { teamId: "Selected team does not exist" },
        };
      }

      const duplicate = users.find(
        (u) => u.id !== userId && u.email.toLowerCase() === email,
      );
      if (duplicate) {
        return {
          ok: false,
          error: "Email is already in use",
          fieldErrors: { email: "Email is already in use" },
        };
      }

      updateMockUser(userId, { name, email, role, teamId });
      revalidatePeoplePaths();
      return { ok: true, id: userId };
    }

    const { db } = await import("@/server/db");
    const result = await db.$transaction(async (tx): Promise<AdminActionResult> => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true },
      });
      if (!existing) {
        return { ok: false, error: "User not found" };
      }

      if (existing.role === Role.ADMIN && role !== Role.ADMIN) {
        const adminCount = await tx.user.count({
          where: { role: Role.ADMIN },
        });
        if (adminCount <= 1) {
          return {
            ok: false,
            error: "Cannot demote the last remaining admin",
            fieldErrors: { role: "At least one admin must remain" },
          };
        }
      }

      if (teamId) {
        const team = await tx.team.findUnique({
          where: { id: teamId },
          select: { id: true },
        });
        if (!team) {
          return {
            ok: false,
            error: "Selected team does not exist",
            fieldErrors: { teamId: "Selected team does not exist" },
          };
        }
      }

      const duplicate = await tx.user.findFirst({
        where: {
          email: { equals: email, mode: "insensitive" },
          id: { not: userId },
        },
        select: { id: true },
      });
      if (duplicate) {
        return {
          ok: false,
          error: "Email is already in use",
          fieldErrors: { email: "Email is already in use" },
        };
      }

      if (role === Role.EMPLOYEE) {
        await tx.team.updateMany({
          where: { managerId: userId },
          data: { managerId: null },
        });
      }

      await tx.user.update({
        where: { id: userId },
        data: { name, email, role, teamId },
        select: { id: true },
      });

      return { ok: true, id: userId };
    });

    if (result.ok) {
      revalidatePeoplePaths();
    }
    return result;
  } catch (error) {
    if (isPrismaUniqueError(error)) {
      return {
        ok: false,
        error: "Email is already in use",
        fieldErrors: { email: "Email is already in use" },
      };
    }
    console.error("updateUserAction failed:", error);
    return { ok: false, error: "Failed to update user" };
  }
}

export async function setUserPasswordAction(
  rawInput: SetUserPasswordInput,
): Promise<AdminActionResult> {
  await requireAdmin();

  try {
    const parsed = setUserPasswordSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Validation failed",
        fieldErrors: toFieldErrors(parsed.error),
      };
    }

    const { userId, password } = parsed.data;
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    if (process.env.DATA_SOURCE !== "real") {
      if (!getMockUser(userId)) {
        return { ok: false, error: "User not found" };
      }
      setMockUserPasswordHash(userId, passwordHash);
      revalidatePeoplePaths();
      return { ok: true, id: userId };
    }

    const { db } = await import("@/server/db");
    const existing = await db.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, error: "User not found" };
    }

    await db.user.update({
      where: { id: userId },
      data: { passwordHash },
      select: { id: true },
    });

    revalidatePeoplePaths();
    return { ok: true, id: userId };
  } catch (error) {
    console.error("setUserPasswordAction failed:", error);
    return { ok: false, error: "Failed to update password" };
  }
}

export async function deleteUserAction(
  rawInput: DeleteUserInput,
): Promise<AdminActionResult> {
  const viewer = await requireAdmin();

  try {
    const parsed = deleteUserSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Invalid user id" };
    }

    const { userId } = parsed.data;

    if (userId === viewer.id) {
      return { ok: false, error: "You cannot delete your own account" };
    }

    if (process.env.DATA_SOURCE !== "real") {
      const users = listMockUsers();
      const existing = getMockUser(userId);
      if (!existing) {
        return { ok: false, error: "User not found" };
      }
      if (existing.role === Role.ADMIN) {
        const adminCount = users.filter((u) => u.role === Role.ADMIN).length;
        if (adminCount <= 1) {
          return { ok: false, error: "Cannot delete the last remaining admin" };
        }
      }
      deleteMockUser(userId, viewer.id);
      revalidatePeoplePaths();
      return { ok: true, id: userId };
    }

    const { db } = await import("@/server/db");
    const result = await db.$transaction(async (tx): Promise<AdminActionResult> => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true },
      });
      if (!existing) {
        return { ok: false, error: "User not found" };
      }

      if (existing.role === Role.ADMIN) {
        const adminCount = await tx.user.count({
          where: { role: Role.ADMIN },
        });
        if (adminCount <= 1) {
          return { ok: false, error: "Cannot delete the last remaining admin" };
        }
      }

      // Reassign created assignments to the acting admin before deleting so
      // Assignment.assignedById (onDelete: Cascade) does not drop team work.
      await tx.assignment.updateMany({
        where: { assignedById: userId },
        data: { assignedById: viewer.id },
      });

      await tx.team.updateMany({
        where: { managerId: userId },
        data: { managerId: null },
      });

      await tx.user.delete({
        where: { id: userId },
      });

      return { ok: true, id: userId };
    });

    if (result.ok) {
      revalidatePeoplePaths();
    }
    return result;
  } catch (error) {
    console.error("deleteUserAction failed:", error);
    return { ok: false, error: "Failed to delete user" };
  }
}

export async function createTeamAction(
  rawInput: CreateTeamInput,
): Promise<AdminActionResult> {
  await requireAdmin();

  try {
    const parsed = createTeamSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Validation failed",
        fieldErrors: toFieldErrors(parsed.error),
      };
    }

    const { name, managerId } = parsed.data;
    const normalizedName = name.toLowerCase();

    if (process.env.DATA_SOURCE !== "real") {
      const duplicate = listMockTeams().find(
        (t) => t.name.toLowerCase() === normalizedName,
      );
      if (duplicate) {
        return {
          ok: false,
          error: "A team with this name already exists",
          fieldErrors: { name: "A team with this name already exists" },
        };
      }

      if (managerId) {
        const manager = getMockUser(managerId);
        if (!manager) {
          return {
            ok: false,
            error: "Selected manager does not exist",
            fieldErrors: { managerId: "Selected manager does not exist" },
          };
        }
        if (!isEligibleManagerRole(manager.role)) {
          return {
            ok: false,
            error: "Only managers or admins can be chosen as a team manager",
            fieldErrors: {
              managerId: "Only managers or admins can lead a team",
            },
          };
        }
      }

      const created = createMockTeam({ name, managerId });
      revalidatePeoplePaths();
      return { ok: true, id: created.id };
    }

    const { db } = await import("@/server/db");

    const duplicate = await db.team.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });
    if (duplicate) {
      return {
        ok: false,
        error: "A team with this name already exists",
        fieldErrors: { name: "A team with this name already exists" },
      };
    }

    if (managerId) {
      const manager = await db.user.findUnique({
        where: { id: managerId },
        select: { id: true, role: true },
      });
      if (!manager) {
        return {
          ok: false,
          error: "Selected manager does not exist",
          fieldErrors: { managerId: "Selected manager does not exist" },
        };
      }
      if (!isEligibleManagerRole(manager.role)) {
        return {
          ok: false,
          error: "Only managers or admins can be chosen as a team manager",
          fieldErrors: {
            managerId: "Only managers or admins can lead a team",
          },
        };
      }
    }

    const created = await db.team.create({
      data: { name, managerId },
      select: { id: true },
    });

    revalidatePeoplePaths();
    return { ok: true, id: created.id };
  } catch (error) {
    console.error("createTeamAction failed:", error);
    return { ok: false, error: "Failed to create team" };
  }
}

export async function updateTeamAction(
  rawInput: UpdateTeamInput,
): Promise<AdminActionResult> {
  await requireAdmin();

  try {
    const parsed = updateTeamSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Validation failed",
        fieldErrors: toFieldErrors(parsed.error),
      };
    }

    const { teamId, name, managerId } = parsed.data;
    const normalizedName = name.toLowerCase();

    if (process.env.DATA_SOURCE !== "real") {
      if (!getMockTeam(teamId)) {
        return { ok: false, error: "Team not found" };
      }

      const duplicate = listMockTeams().find(
        (t) => t.id !== teamId && t.name.toLowerCase() === normalizedName,
      );
      if (duplicate) {
        return {
          ok: false,
          error: "A team with this name already exists",
          fieldErrors: { name: "A team with this name already exists" },
        };
      }

      if (managerId) {
        const manager = getMockUser(managerId);
        if (!manager) {
          return {
            ok: false,
            error: "Selected manager does not exist",
            fieldErrors: { managerId: "Selected manager does not exist" },
          };
        }
        if (!isEligibleManagerRole(manager.role)) {
          return {
            ok: false,
            error: "Only managers or admins can be chosen as a team manager",
            fieldErrors: {
              managerId: "Only managers or admins can lead a team",
            },
          };
        }
      }

      updateMockTeam(teamId, { name, managerId });
      revalidatePeoplePaths();
      return { ok: true, id: teamId };
    }

    const { db } = await import("@/server/db");
    const existing = await db.team.findUnique({
      where: { id: teamId },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, error: "Team not found" };
    }

    const duplicate = await db.team.findFirst({
      where: {
        name: { equals: name, mode: "insensitive" },
        id: { not: teamId },
      },
      select: { id: true },
    });
    if (duplicate) {
      return {
        ok: false,
        error: "A team with this name already exists",
        fieldErrors: { name: "A team with this name already exists" },
      };
    }

    if (managerId) {
      const manager = await db.user.findUnique({
        where: { id: managerId },
        select: { id: true, role: true },
      });
      if (!manager) {
        return {
          ok: false,
          error: "Selected manager does not exist",
          fieldErrors: { managerId: "Selected manager does not exist" },
        };
      }
      if (!isEligibleManagerRole(manager.role)) {
        return {
          ok: false,
          error: "Only managers or admins can be chosen as a team manager",
          fieldErrors: {
            managerId: "Only managers or admins can lead a team",
          },
        };
      }
    }

    await db.team.update({
      where: { id: teamId },
      data: { name, managerId },
      select: { id: true },
    });

    revalidatePeoplePaths();
    return { ok: true, id: teamId };
  } catch (error) {
    console.error("updateTeamAction failed:", error);
    return { ok: false, error: "Failed to update team" };
  }
}

export async function deleteTeamAction(
  rawInput: DeleteTeamInput,
): Promise<AdminActionResult> {
  await requireAdmin();

  try {
    const parsed = deleteTeamSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Invalid team id" };
    }

    const { teamId } = parsed.data;

    if (process.env.DATA_SOURCE !== "real") {
      if (!getMockTeam(teamId)) {
        return { ok: false, error: "Team not found" };
      }
      deleteMockTeam(teamId);
      revalidatePeoplePaths();
      return { ok: true, id: teamId };
    }

    const { db } = await import("@/server/db");
    const result = await db.$transaction(async (tx): Promise<AdminActionResult> => {
      const existing = await tx.team.findUnique({
        where: { id: teamId },
        select: { id: true },
      });
      if (!existing) {
        return { ok: false, error: "Team not found" };
      }

      await tx.user.updateMany({
        where: { teamId },
        data: { teamId: null },
      });

      await tx.assignment.deleteMany({
        where: { teamId },
      });

      await tx.team.delete({
        where: { id: teamId },
      });

      return { ok: true, id: teamId };
    });

    if (result.ok) {
      revalidatePeoplePaths();
    }
    return result;
  } catch (error) {
    console.error("deleteTeamAction failed:", error);
    return { ok: false, error: "Failed to delete team" };
  }
}
