import { beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import { addDays } from "@/lib/gamification";
import { todayISO } from "@/lib/time";
import type { Viewer } from "@/server/auth/session";
import { resetMockAssignments } from "./mock";

const { mockRevalidatePath, mockRequireRole, mockNotifyNewAssignment } =
  vi.hoisted(() => ({
    mockRevalidatePath: vi.fn(),
    mockRequireRole: vi.fn<(...roles: Role[]) => Promise<Viewer>>(),
    mockNotifyNewAssignment: vi.fn().mockResolvedValue({
      sent: 0,
      failed: 0,
      removed: 0,
      skipped: true,
    }),
  }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));
vi.mock("@/server/push", () => ({
  notifyNewAssignment: mockNotifyNewAssignment,
}));

const mockManagerViewer: Viewer = {
  id: "user-mgr-support-a",
  name: "Aarav Sharma",
  role: Role.MANAGER,
  teamId: "team-support-a",
  avatarKey: "buddy-2",
};

const mockAdminViewer: Viewer = {
  id: "user-admin",
  name: "Aditya Rao",
  role: Role.ADMIN,
  teamId: null,
  avatarKey: "buddy-1",
};

vi.mock("@/server/auth/session", () => ({
  requireRole: (...roles: Role[]) => mockRequireRole(...roles),
}));

import { createAssignmentAction, deleteAssignmentAction } from "./actions";
import {
  loadManagerAssignments,
  loadManagerDashboard,
  loadManagerMemberDetail,
} from "./load";

describe("manager dashboard, assignments & actions (mock mode)", () => {
  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    resetMockAssignments();
    mockRevalidatePath.mockClear();
    mockNotifyNewAssignment.mockClear();
    mockNotifyNewAssignment.mockResolvedValue({
      sent: 0,
      failed: 0,
      removed: 0,
      skipped: true,
    });
    mockRequireRole.mockReset();
    mockRequireRole.mockResolvedValue(mockManagerViewer);
  });

  it("loads team KPIs, categories, 14-day trend, members, and assignments for a manager", async () => {
    const data = await loadManagerDashboard(mockManagerViewer);
    expect(data.activeTeam.name).toBe("Support Team A");
    expect(data.teams).toHaveLength(1);
    expect(data.members.length).toBe(4);
    expect(data.kpis.inactiveCount).toBe(1);
    expect(data.categoryMetrics.length).toBe(4);
    expect(data.weakestCategory?.categoryKey).toBe("difficult-customers");
    expect(data.activityTrend).toHaveLength(14);
    expect(data.activityTrend[13]?.date).toBe(todayISO());
  });

  it("falls back to first accessible team on unknown ?team= and hides other teams from managers", async () => {
    const fallback = await loadManagerDashboard(mockManagerViewer, "unknown-team");
    expect(fallback.activeTeam.id).toBe("team-support-a");

    const blockedTeam = await loadManagerDashboard(
      mockManagerViewer,
      "team-support-b",
    );
    expect(blockedTeam.activeTeam.id).toBe("team-support-a");
    expect(blockedTeam.members.every((m) => m.id !== "u-karan")).toBe(true);

    const adminTeamB = await loadManagerDashboard(
      mockAdminViewer,
      "team-support-b",
    );
    expect(adminTeamB.teams).toHaveLength(2);
    expect(adminTeamB.activeTeam.id).toBe("team-support-b");
    expect(adminTeamB.members).toHaveLength(3);
    expect(adminTeamB.members.some((m) => m.id === "u-karan")).toBe(true);
  });

  it("keeps assignment counts and member statuses consistent across dashboard, assignments, and member detail", async () => {
    const dash = await loadManagerDashboard(mockManagerViewer);
    const assignData = await loadManagerAssignments(mockManagerViewer);

    expect(assignData.assignments.length).toBe(dash.assignments.length);
    for (const detail of assignData.assignments) {
      const summary = dash.assignments.find((a) => a.id === detail.id);
      expect(summary).toBeDefined();
      const doneMembers = detail.members.filter((m) => m.status === "done");
      expect(detail.completedCount).toBe(doneMembers.length);
      expect(summary?.completedCount).toBe(detail.completedCount);
      expect(summary?.isOverdue).toBe(detail.isOverdue);

      // Verify overdue -> pending -> done -> name ordering
      const statuses = detail.members.map((m) => m.status);
      const order = { overdue: 0, pending: 1, done: 2 } as const;
      for (let i = 1; i < statuses.length; i += 1) {
        expect(order[statuses[i - 1]!]).toBeLessThanOrEqual(order[statuses[i]!]);
      }
    }

    // Open assignments appear before fully completed ones
    const firstFullyDoneIdx = assignData.assignments.findIndex(
      (a) => a.totalMembers > 0 && a.completedCount === a.totalMembers,
    );
    expect(firstFullyDoneIdx).toBeGreaterThan(0);
    for (let i = firstFullyDoneIdx; i < assignData.assignments.length; i += 1) {
      const a = assignData.assignments[i]!;
      expect(a.completedCount).toBe(a.totalMembers);
    }

    // Check Aarohi's detail assignments agree
    const aarohiDetail = await loadManagerMemberDetail(
      mockManagerViewer,
      "u-aarohi",
    );
    expect(aarohiDetail).not.toBeNull();
    expect(aarohiDetail?.assignments).toHaveLength(assignData.assignments.length);
  });

  it("loads member detail with realistic boss chats and enforces team access in mock mode", async () => {
    const detail = await loadManagerMemberDetail(mockManagerViewer, "u-aarohi");
    expect(detail).not.toBeNull();
    expect(detail?.member.name).toBe("Aarohi Deshmukh");
    expect(detail?.habits.length).toBeGreaterThan(0);
    expect(detail?.bossChats.length).toBeGreaterThanOrEqual(2);
    expect(detail?.bossChats.some((c) => c.status === "won")).toBe(true);
    expect(detail?.bossChats.some((c) => c.status === "lost")).toBe(true);
    for (const chat of detail?.bossChats ?? []) {
      expect(chat.turns.length).toBeGreaterThanOrEqual(4);
      expect(chat.turns.length).toBeLessThanOrEqual(6);
      expect(chat).not.toHaveProperty("systemPrompt");
      expect(chat).not.toHaveProperty("hiddenGoal");
    }

    // Manager of Team A cannot view Team B member
    const otherTeamMember = await loadManagerMemberDetail(
      mockManagerViewer,
      "u-karan",
    );
    expect(otherTeamMember).toBeNull();

    // Admin can view Team B member
    const adminView = await loadManagerMemberDetail(mockAdminViewer, "u-karan");
    expect(adminView).not.toBeNull();
    expect(adminView?.teamId).toBe("team-support-b");
  });

  it("creates and deletes team assignments cleanly and revalidates manager paths", async () => {
    const dueDate = addDays(todayISO(), 5);
    const created = await createAssignmentAction({
      teamId: "team-support-a",
      scenarioId: "sc-ps-1",
      dueDate,
    });
    expect(created.ok).toBe(true);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/manager");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/manager/assignments");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/assignments");

    const afterCreate = await loadManagerDashboard(mockManagerViewer);
    expect(
      afterCreate.assignments.some((a) => a.scenarioId === "sc-ps-1"),
    ).toBe(true);

    if (created.ok && created.id) {
      mockRevalidatePath.mockClear();
      const deleted = await deleteAssignmentAction({ assignmentId: created.id });
      expect(deleted.ok).toBe(true);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/manager");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/manager/assignments");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/assignments");
    }
  });

  it("lets redirect from requireRole propagate when an employee calls an action", async () => {
    const redirectErr = new Error("NEXT_REDIRECT");
    mockRequireRole.mockRejectedValueOnce(redirectErr);

    await expect(
      createAssignmentAction({
        teamId: "team-support-a",
        scenarioId: "sc-ps-1",
        dueDate: addDays(todayISO(), 3),
      }),
    ).rejects.toThrow("NEXT_REDIRECT");

    mockRequireRole.mockRejectedValueOnce(redirectErr);
    await expect(
      deleteAssignmentAction({ assignmentId: "assign-mock-1" }),
    ).rejects.toThrow("NEXT_REDIRECT");
  });

  it("blocks a manager from assigning to or deleting from another team", async () => {
    const res = await createAssignmentAction({
      teamId: "team-support-b",
      scenarioId: "sc-hc-1",
      dueDate: addDays(todayISO(), 5),
    });
    expect(res.ok).toBe(false);

    const delRes = await deleteAssignmentAction({
      assignmentId: "assign-mock-b1",
    });
    expect(delRes.ok).toBe(false);
  });

  it("rejects past due dates, non-calendar dates, unknown scenarios, and active duplicates", async () => {
    const today = todayISO();
    const pastRes = await createAssignmentAction({
      teamId: "team-support-a",
      scenarioId: "sc-ps-1",
      dueDate: addDays(today, -1),
    });
    expect(pastRes).toEqual({
      ok: false,
      error: "Due date cannot be in the past",
    });

    const badDateRes = await createAssignmentAction({
      teamId: "team-support-a",
      scenarioId: "sc-ps-1",
      dueDate: "2026-02-30",
    });
    expect(badDateRes).toEqual({
      ok: false,
      error: "Pick a valid due date",
    });

    const unknownScenarioRes = await createAssignmentAction({
      teamId: "team-support-a",
      scenarioId: "sc-does-not-exist",
      dueDate: addDays(today, 2),
    });
    expect(unknownScenarioRes.ok).toBe(false);

    // sc-hc-1 is already assigned to team-support-a with dueDate > today
    const dupRes = await createAssignmentAction({
      teamId: "team-support-a",
      scenarioId: "sc-hc-1",
      dueDate: addDays(today, 7),
    });
    expect(dupRes).toEqual({
      ok: false,
      error: "This scenario is already assigned to the team",
    });

    // sc-dc-1 has an expired assignment (due yesterday), so re-assigning it today is allowed
    const reassignExpired = await createAssignmentAction({
      teamId: "team-support-a",
      scenarioId: "sc-dc-1",
      dueDate: today,
    });
    expect(reassignExpired.ok).toBe(true);
  });

  it("triggers push notification on assignment creation and never fails if push throws", async () => {
    mockNotifyNewAssignment.mockRejectedValueOnce(new Error("Push network down"));

    const res = await createAssignmentAction({
      teamId: "team-support-a",
      scenarioId: "sc-ps-1",
      dueDate: addDays(todayISO(), 4),
    });

    expect(res.ok).toBe(true);
    expect(mockNotifyNewAssignment).toHaveBeenCalledWith(
      expect.objectContaining({
        teamId: "team-support-a",
        scenarioId: "sc-ps-1",
        excludeUserId: "user-mgr-support-a",
      }),
    );
  });
});
