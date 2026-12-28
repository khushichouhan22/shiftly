import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import { addDays } from "@/lib/gamification";
import { todayISO } from "@/lib/time";
import type { Viewer } from "@/server/auth/session";

const { mockRevalidatePath, mockRequireRole } = vi.hoisted(() => ({
  mockRevalidatePath: vi.fn(),
  mockRequireRole: vi.fn<(...roles: Role[]) => Promise<Viewer>>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));
vi.mock("@/server/auth/session", () => ({
  requireRole: (...roles: Role[]) => mockRequireRole(...roles),
}));

import { mockTrainingRepo, resetMockState } from "@/data/mock";
import {
  createScenarioDraftAction,
  saveScenarioAction,
  setScenarioPublishedAction,
} from "@/server/admin/content/actions";
import { resetMockContentStore } from "@/server/admin/mock/content";
import {
  createMockUser,
  resetMockPeopleStore,
  updateMockUser,
} from "@/server/admin/mock/people";
import {
  createAssignmentAction,
  deleteAssignmentAction,
} from "@/server/manager/actions";
import {
  loadManagerAssignments,
  loadManagerMemberDetail,
} from "@/server/manager/load";
import {
  addMockAssignment,
  resetMockAssignments,
} from "@/server/manager/mock";
import { loadMyAssignments } from "./load";

const managerA: Viewer = {
  id: "user-mgr-support-a",
  name: "Aarav Sharma",
  role: Role.MANAGER,
  teamId: "team-support-a",
  avatarKey: "buddy-2",
};

const managerB: Viewer = {
  id: "user-mgr-support-b",
  name: "Priya Patel",
  role: Role.MANAGER,
  teamId: "team-support-b",
  avatarKey: "buddy-3",
};

const adminViewer: Viewer = {
  id: "user-admin",
  name: "Aditya Rao",
  role: Role.ADMIN,
  teamId: null,
  avatarKey: "buddy-1",
};

describe("loadMyAssignments (mock mode)", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    process.env.DATA_SOURCE = "mock";
    process.env.MOCK_DELAY_SCALE = "0";
    vi.clearAllMocks();
    resetMockState();
    resetMockContentStore();
    resetMockPeopleStore();
    resetMockAssignments();
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("returns null teamName and empty items when user has no team or does not exist", async () => {
    const adminView = await loadMyAssignments("user-admin");
    expect(adminView).toEqual({ teamName: null, items: [] });

    const noTeamUser = createMockUser({
      name: "Unassigned Employee",
      email: "unassigned@shiftly.demo",
      role: Role.EMPLOYEE,
      teamId: null,
    });
    expect(await loadMyAssignments(noTeamUser.id)).toEqual({
      teamName: null,
      items: [],
    });

    expect(await loadMyAssignments("non-existent-user")).toEqual({
      teamName: null,
      items: [],
    });
  });

  it("matches both team-support-team-* (people store) and team-support-* (manager store) and isolates teams", async () => {
    const vikram = await loadMyAssignments("u-vikram");
    expect(vikram.teamName).toBe("Support Team A");
    expect(vikram.items.map((i) => i.scenarioId).sort()).toEqual([
      "sc-cq-1",
      "sc-dc-1",
      "sc-hc-1",
    ]);

    const karan = await loadMyAssignments("u-karan");
    expect(karan.teamName).toBe("Support Team B");
    expect(karan.items.map((i) => i.scenarioId).sort()).toEqual([
      "sc-hc-2",
      "sc-ps-1",
    ]);

    const demoMe = await loadMyAssignments("u-me");
    expect(demoMe.teamName).toBe("Support Team A");
    expect(demoMe.items).toHaveLength(3);

    // Moving Vikram to Team B updates what he sees immediately
    updateMockUser("u-vikram", { teamId: "team-support-team-b" });
    const vikramMoved = await loadMyAssignments("u-vikram");
    expect(vikramMoved.teamName).toBe("Support Team B");
    expect(vikramMoved.items.map((i) => i.scenarioId).sort()).toEqual([
      "sc-hc-2",
      "sc-ps-1",
    ]);
  });

  it("sorts overdue first, then todo (earliest due first), then done (latest due first)", async () => {
    const today = todayISO();
    const extraDone = addMockAssignment("team-support-a", "sc-ps-1", addDays(today, 9));
    // Complete sc-ps-1 for u-ananya via training repo
    const start = await mockTrainingRepo.startAttempt("u-ananya", "sc-ps-1");
    const sc = await mockTrainingRepo.getGuidedScenario("sc-ps-1");
    let stepId: string | null = start.firstStepId;
    while (stepId) {
      const step = sc.steps.find((s) => s.id === stepId)!;
      const ans = await mockTrainingRepo.answerStep(
        "u-ananya",
        start.attemptId,
        stepId,
        step.choices[0]!.id,
      );
      stepId = ans.nextStepId;
    }
    await mockTrainingRepo.finishAttempt("u-ananya", start.attemptId);

    const view = await loadMyAssignments("u-ananya");
    // Expected for u-ananya:
    // overdue: sc-dc-1 (due -1)
    // todo: sc-hc-1 (due +4)
    // done: sc-ps-1 (due +9, latest) then sc-cq-1 (due today)
    expect(view.items.map((i) => ({ id: i.id, status: i.status }))).toEqual([
      { id: "assign-mock-2", status: "overdue" },
      { id: "assign-mock-1", status: "todo" },
      { id: extraDone.id, status: "done" },
      { id: "assign-mock-3", status: "done" },
    ]);
    expect(view.items[0]!.scorePct).toBeNull();
    expect(view.items[1]!.scorePct).toBeNull();
    expect(view.items[2]!.scorePct).not.toBeNull();
    expect(view.items[3]!.scorePct).toBe(70);
  });

  it("matches level-path lock rules and unlocks after earning a star on the previous level", async () => {
    const today = todayISO();
    // difficult-customers level 1 has 0 stars initially -> level 2 is locked
    addMockAssignment("team-support-a", "sc-dc-2", addDays(today, 6));
    // handling-complaints level 1 has 2 stars initially -> level 2 is unlocked
    addMockAssignment("team-support-a", "sc-hc-2", addDays(today, 5));

    const beforePath = await mockTrainingRepo.getLevelPath("u-vikram", "difficult-customers");
    const beforeView = await loadMyAssignments("u-vikram");
    const dc2Before = beforeView.items.find((i) => i.scenarioId === "sc-dc-2")!;
    const hc2Before = beforeView.items.find((i) => i.scenarioId === "sc-hc-2")!;

    expect(dc2Before.locked).toBe(beforePath.find((n) => n.level === 2)!.locked);
    expect(dc2Before.locked).toBe(true);
    expect(hc2Before.locked).toBe(false);

    // Complete difficult-customers level 1 (sc-dc-1)
    const start = await mockTrainingRepo.startAttempt("u-vikram", "sc-dc-1");
    const sc = await mockTrainingRepo.getGuidedScenario("sc-dc-1");
    let stepId: string | null = start.firstStepId;
    while (stepId) {
      const step = sc.steps.find((s) => s.id === stepId)!;
      const ans = await mockTrainingRepo.answerStep(
        "u-vikram",
        start.attemptId,
        stepId,
        step.choices[0]!.id,
      );
      stepId = ans.nextStepId;
    }
    await mockTrainingRepo.finishAttempt("u-vikram", start.attemptId);

    const afterPath = await mockTrainingRepo.getLevelPath("u-vikram", "difficult-customers");
    const afterView = await loadMyAssignments("u-vikram");
    const dc2After = afterView.items.find((i) => i.scenarioId === "sc-dc-2")!;
    expect(dc2After.locked).toBe(afterPath.find((n) => n.level === 2)!.locked);
    expect(dc2After.locked).toBe(false);
  });

  it("shows the exact same assignment status and score to manager and employee before and after finishing", async () => {
    const checkAgreement = async (
      managerViewer: Viewer,
      employeeId: string,
    ) => {
      const mgrAssignments = await loadManagerAssignments(managerViewer);
      const mgrDetail = await loadManagerMemberDetail(managerViewer, employeeId);
      const empView = await loadMyAssignments(employeeId);

      expect(empView.items).toHaveLength(mgrAssignments.assignments.length);
      for (const empItem of empView.items) {
        const mgrItem = mgrAssignments.assignments.find(
          (a) => a.id === empItem.id,
        )!;
        const mgrMemberRow = mgrItem.members.find((m) => m.id === employeeId)!;
        const expectedStatus =
          mgrMemberRow.status === "pending" ? "todo" : mgrMemberRow.status;

        expect(empItem.status).toBe(expectedStatus);
        expect(empItem.scorePct).toBe(mgrMemberRow.bestScore);

        const detailRow = mgrDetail!.assignments.find(
          (a) => a.id === empItem.id,
        )!;
        expect(empItem.status === "done").toBe(detailRow.completed);
        expect(empItem.status === "overdue").toBe(detailRow.isOverdue);
      }
    };

    await checkAgreement(managerA, "u-aarohi");
    await checkAgreement(managerA, "u-vikram");
    await checkAgreement(managerA, "u-ananya");
    await checkAgreement(managerB, "u-karan");
    await checkAgreement(managerB, "u-arjun");

    // Manager creates a new assignment for Team A; employee finishes it; both agree
    mockRequireRole.mockResolvedValue(managerA);
    const created = await createAssignmentAction({
      teamId: "team-support-a",
      scenarioId: "sc-ps-1",
      dueDate: addDays(todayISO(), 3),
    });
    expect(created.ok).toBe(true);

    await checkAgreement(managerA, "u-vikram");

    // Vikram finishes sc-ps-1
    const start = await mockTrainingRepo.startAttempt("u-vikram", "sc-ps-1");
    const sc = await mockTrainingRepo.getGuidedScenario("sc-ps-1");
    let stepId: string | null = start.firstStepId;
    while (stepId) {
      const step = sc.steps.find((s) => s.id === stepId)!;
      const ans = await mockTrainingRepo.answerStep(
        "u-vikram",
        start.attemptId,
        stepId,
        step.choices[0]!.id,
      );
      stepId = ans.nextStepId;
    }
    await mockTrainingRepo.finishAttempt("u-vikram", start.attemptId);

    await checkAgreement(managerA, "u-vikram");
    const vikramItem = (await loadMyAssignments("u-vikram")).items.find(
      (i) => i.scenarioId === "sc-ps-1",
    )!;
    expect(vikramItem.status).toBe("done");

    // Manager deletes it; employee no longer sees it
    if (created.ok && created.id) {
      await deleteAssignmentAction({ assignmentId: created.id });
    }
    const afterDelete = await loadMyAssignments("u-vikram");
    expect(afterDelete.items.some((i) => i.scenarioId === "sc-ps-1")).toBe(
      false,
    );
  });

  it("reflects replacement scenario publish on active employee and manager assignments", async () => {
    mockRequireRole.mockResolvedValue(adminViewer);
    const draft = await createScenarioDraftAction({
      title: "Updated [late] delivery",
      categoryId: "cat-handling-complaints",
      level: 1,
      difficulty: "BEGINNER",
      xpReward: 50,
      situation: "Replacement for sc-hc-1.",
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok || !draft.id) return;

    await saveScenarioAction({
      id: draft.id,
      title: "Updated [late] delivery",
      situation: "Replacement for sc-hc-1.",
      categoryId: "cat-handling-complaints",
      level: 1,
      difficulty: "BEGINNER",
      xpReward: 50,
      steps: [
        {
          clientKey: "s1",
          customerMessage: "Where is my parcel?",
          choices: [
            {
              text: "Checking the tracking right now.",
              rating: "BEST",
              points: 10,
              feedback: "Great.",
              nextStepKey: null,
            },
            {
              text: "Wait a few days.",
              rating: "POOR",
              points: 0,
              feedback: "Poor.",
              nextStepKey: null,
            },
          ],
        },
      ],
    });

    await setScenarioPublishedAction({ id: draft.id, isPublished: true });

    const empView = await loadMyAssignments("u-vikram");
    const movedEmp = empView.items.find((i) => i.id === "assign-mock-1");
    expect(movedEmp?.scenarioId).toBe(draft.id);
    expect(movedEmp?.title).toBe("Updated late delivery");

    const mgrView = await loadManagerAssignments(managerA);
    const movedMgr = mgrView.assignments.find((a) => a.id === "assign-mock-1");
    expect(movedMgr?.scenarioId).toBe(draft.id);
    expect(movedMgr?.scenarioTitle).toBe("Updated late delivery");
  });
});
