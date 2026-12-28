"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Role } from "@/generated/prisma/client";
import { isValidCalendarDate } from "@/lib/manager";
import { todayISO } from "@/lib/time";
import { requireRole } from "@/server/auth/session";
import { notifyNewAssignment } from "@/server/push";
import { canManageTeam } from "./access";
import {
  addMockAssignment,
  getMockAssignment,
  getMockScenario,
  hasMockActiveAssignment,
  removeMockAssignment,
} from "./mock";

const CreateAssignmentSchema = z.object({
  teamId: z.string().min(1),
  scenarioId: z.string().min(1),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid due date"),
});

const DeleteAssignmentSchema = z.object({
  assignmentId: z.string().min(1),
});

export type ManagerActionResult =
  | { readonly ok: true; readonly id?: string }
  | { readonly ok: false; readonly error: string };

function revalidateManagerPaths() {
  revalidatePath("/manager");
  revalidatePath("/manager/assignments");
  revalidatePath("/");
  revalidatePath("/assignments");
}

export async function createAssignmentAction(
  rawInput: z.infer<typeof CreateAssignmentSchema>,
): Promise<ManagerActionResult> {
  // requireRole throws a Next.js redirect; keep it outside try/catch so redirects propagate.
  const viewer = await requireRole(Role.MANAGER, Role.ADMIN);

  try {
    const parsed = CreateAssignmentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid assignment",
      };
    }

    const { teamId, scenarioId, dueDate } = parsed.data;
    if (!isValidCalendarDate(dueDate)) {
      return { ok: false, error: "Pick a valid due date" };
    }

    const today = todayISO();
    if (dueDate < today) {
      return { ok: false, error: "Due date cannot be in the past" };
    }

    const allowed = await canManageTeam(viewer, teamId);
    if (!allowed) {
      return { ok: false, error: "You cannot assign scenarios to that team" };
    }

    if (process.env.DATA_SOURCE !== "real") {
      if (!getMockScenario(scenarioId)) {
        return { ok: false, error: "Scenario not found" };
      }
      if (hasMockActiveAssignment(teamId, scenarioId, today)) {
        return {
          ok: false,
          error: "This scenario is already assigned to the team",
        };
      }
      const created = addMockAssignment(teamId, scenarioId, dueDate);
      try {
        await notifyNewAssignment({
          assignmentId: created.id,
          teamId,
          scenarioId,
          dueDate,
          excludeUserId: viewer.id,
        });
      } catch (err) {
        console.warn("Assignment push notification failed:", err);
      }
      revalidateManagerPaths();
      return { ok: true, id: created.id };
    }

    const { db } = await import("@/server/db");
    const scenario = await db.scenario.findFirst({
      where: { id: scenarioId, isPublished: true },
      select: { id: true, title: true },
    });
    if (!scenario) {
      return { ok: false, error: "Scenario not found" };
    }

    const todayStartIst = new Date(`${today}T00:00:00+05:30`);
    const existingActive = await db.assignment.findFirst({
      where: {
        teamId,
        scenarioId,
        dueDate: { gte: todayStartIst },
      },
      select: { id: true },
    });
    if (existingActive) {
      return {
        ok: false,
        error: "This scenario is already assigned to the team",
      };
    }

    const created = await db.assignment.create({
      data: {
        teamId,
        scenarioId,
        dueDate: new Date(`${dueDate}T18:29:59.000Z`),
        assignedById: viewer.id,
      },
      select: { id: true },
    });

    try {
      await notifyNewAssignment({
        assignmentId: created.id,
        teamId,
        scenarioId,
        scenarioTitle: scenario.title,
        dueDate,
        excludeUserId: viewer.id,
      });
    } catch (err) {
      console.warn("Assignment push notification failed:", err);
    }

    revalidateManagerPaths();
    return { ok: true, id: created.id };
  } catch (error) {
    console.error("createAssignmentAction failed:", error);
    return {
      ok: false,
      error: "Failed to create assignment",
    };
  }
}

export async function deleteAssignmentAction(
  rawInput: z.infer<typeof DeleteAssignmentSchema>,
): Promise<ManagerActionResult> {
  // requireRole throws a Next.js redirect; keep it outside try/catch so redirects propagate.
  const viewer = await requireRole(Role.MANAGER, Role.ADMIN);

  try {
    const parsed = DeleteAssignmentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Invalid assignment id" };
    }

    const { assignmentId } = parsed.data;

    if (process.env.DATA_SOURCE !== "real") {
      const existing = getMockAssignment(assignmentId);
      if (!existing) {
        return { ok: false, error: "Assignment not found" };
      }
      const allowed = await canManageTeam(viewer, existing.teamId);
      if (!allowed) {
        return { ok: false, error: "You cannot delete that assignment" };
      }
      removeMockAssignment(assignmentId);
      revalidateManagerPaths();
      return { ok: true };
    }

    const { db } = await import("@/server/db");
    const existing = await db.assignment.findUnique({
      where: { id: assignmentId },
      select: { id: true, teamId: true },
    });
    if (!existing) {
      return { ok: false, error: "Assignment not found" };
    }

    const allowed = await canManageTeam(viewer, existing.teamId);
    if (!allowed) {
      return { ok: false, error: "You cannot delete that assignment" };
    }

    await db.assignment.delete({ where: { id: assignmentId } });
    revalidateManagerPaths();
    return { ok: true };
  } catch (error) {
    console.error("deleteAssignmentAction failed:", error);
    return {
      ok: false,
      error: "Failed to remove assignment",
    };
  }
}
