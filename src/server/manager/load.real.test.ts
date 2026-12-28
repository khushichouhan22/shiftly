import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role, RoleplayStatus } from "@/generated/prisma/client";
import type { Viewer } from "@/server/auth/session";

vi.mock("server-only", () => ({}));

const mockRevalidatePath = vi.fn();
const mockRequireRole = vi.fn<(...roles: Role[]) => Promise<Viewer>>();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("@/server/auth/session", () => ({
  requireRole: (...roles: Role[]) => mockRequireRole(...roles),
}));

const mockDb = {
  team: {
    findMany: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  category: {
    findMany: vi.fn(),
  },
  scenario: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
  attempt: {
    findMany: vi.fn(),
  },
  roleplaySession: {
    count: vi.fn(),
    groupBy: vi.fn(),
    findMany: vi.fn(),
  },
  xpEvent: {
    aggregate: vi.fn(),
    findMany: vi.fn(),
  },
  activityEvent: {
    findMany: vi.fn(),
  },
  assignment: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
};

vi.mock("@/server/db", () => ({
  db: mockDb,
}));

import { addDays } from "@/lib/gamification";
import { todayISO } from "@/lib/time";
import { createAssignmentAction, deleteAssignmentAction } from "./actions";
import {
  loadManagerAssignments,
  loadManagerDashboard,
  loadManagerMemberDetail,
} from "./load";

const managerA: Viewer = {
  id: "user-mgr-a",
  name: "Aarav Sharma",
  role: Role.MANAGER,
  teamId: "team-a",
  avatarKey: "buddy-2",
};

const adminViewer: Viewer = {
  id: "user-admin",
  name: "Aditya Rao",
  role: Role.ADMIN,
  teamId: null,
  avatarKey: "buddy-1",
};

describe("manager loaders (real mode with mocked @/server/db)", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    process.env.DATA_SOURCE = "real";
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  function setupMemberDetailQueries() {
    mockDb.user.findUnique.mockResolvedValue({
      id: "emp-b1",
      name: "Karan Malhotra",
      email: "karan@shiftly.demo",
      role: Role.EMPLOYEE,
      avatarKey: "buddy-2",
      teamId: "team-b",
      team: { id: "team-b", name: "Support Team B" },
      xp: 1200,
      level: 4,
      currentStreak: 5,
      bestStreak: 9,
      lastActiveDate: new Date("2026-12-23T10:00:00.000Z"),
    });

    mockDb.category.findMany.mockResolvedValue([
      {
        id: "cat-1",
        slug: "handling-complaints",
        name: "Handling Complaints",
        colorToken: "peach",
        objectKey: "megaphone",
        scenarios: [{ id: "sc-1" }, { id: "sc-2" }, { id: "sc-3" }],
      },
    ]);

    mockDb.attempt.findMany.mockResolvedValue([
      {
        id: "att-1",
        scenarioId: "sc-1",
        score: 18,
        stars: 3,
        xpEarned: 40,
        completedAt: new Date("2026-12-22T10:00:00+05:30"),
        finishedAt: new Date("2026-12-22T10:00:00+05:30"),
        scenario: {
          id: "sc-1",
          title: "Late Delivery",
          category: { slug: "handling-complaints", name: "Handling Complaints" },
          steps: [{ choices: [{ points: 10 }, { points: 5 }] }, { choices: [{ points: 10 }] }],
        },
      },
      {
        id: "att-unpublished",
        scenarioId: "sc-draft",
        score: 10,
        stars: 2,
        xpEarned: 20,
        completedAt: new Date("2026-12-21T10:00:00+05:30"),
        finishedAt: new Date("2026-12-21T10:00:00+05:30"),
        scenario: {
          id: "sc-draft",
          title: "Draft Scenario",
          category: { slug: "handling-complaints", name: "Handling Complaints" },
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
    ]);

    mockDb.roleplaySession.count.mockResolvedValue(1);
    mockDb.xpEvent.aggregate.mockResolvedValue({ _sum: { amount: 150 } });
    mockDb.activityEvent.findMany.mockResolvedValue([]);
    mockDb.assignment.findMany.mockResolvedValue([
      {
        id: "assign-1",
        scenarioId: "sc-1",
        dueDate: new Date("2026-12-30T18:29:59.000Z"),
        createdAt: new Date("2026-12-20T09:00:00+05:30"),
        scenario: {
          id: "sc-1",
          title: "Late Delivery",
          category: { name: "Handling Complaints" },
        },
      },
    ]);

    mockDb.roleplaySession.findMany.mockResolvedValue([
      {
        id: "rs-1",
        status: RoleplayStatus.WON,
        stars: 3,
        xpEarned: 50,
        startedAt: new Date("2026-12-23T14:00:00+05:30"),
        persona: {
          name: "Rhea Kapoor",
          category: { name: "Handling Complaints" },
        },
        turns: [
          {
            id: "t-1",
            userMessage: "Sorry about the delay.",
            customerReply: "Thanks for checking.",
            moodAfter: 82,
            feedback: "Strong empathy.",
            empathy: 9,
            ownership: 9,
            clarity: 8,
            solution: 8,
            tone: 9,
          },
        ],
      },
      {
        id: "rs-2",
        status: RoleplayStatus.FALLBACK,
        stars: null,
        xpEarned: null,
        startedAt: new Date("2026-12-21T11:00:00+05:30"),
        persona: {
          name: "Vikramaditya",
          category: { name: "Difficult Customers" },
        },
        turns: [
          {
            id: "t-2",
            userMessage: "Let me look into this.",
            customerReply: "Okay.",
            moodAfter: 50,
            feedback: "Fallback ended.",
            empathy: 6,
            ownership: 6,
            clarity: 7,
            solution: 6,
            tone: 7,
          },
        ],
      },
    ]);
  }

  it("returns null when a manager requests a member on another team", async () => {
    mockDb.team.findMany.mockResolvedValue([
      { id: "team-a", name: "Support Team A", _count: { members: 4 } },
    ]);
    setupMemberDetailQueries();

    const detail = await loadManagerMemberDetail(managerA, "emp-b1");
    expect(detail).toBeNull();
    // Should not even query attempts/chats once access check fails
    expect(mockDb.roleplaySession.findMany).not.toHaveBeenCalled();
  });

  it("allows an ADMIN to view a member on any team and maps bossChats & published levels", async () => {
    mockDb.team.findMany.mockResolvedValue([
      { id: "team-a", name: "Support Team A", _count: { members: 4 } },
      { id: "team-b", name: "Support Team B", _count: { members: 3 } },
    ]);
    setupMemberDetailQueries();

    const detail = await loadManagerMemberDetail(adminViewer, "emp-b1");
    expect(detail).not.toBeNull();
    expect(detail?.teamId).toBe("team-b");
    expect(detail?.member.name).toBe("Karan Malhotra");

    // Uses real published scenario count (3), ignoring unpublished sc-draft attempt
    expect(detail?.categoryScores[0]).toMatchObject({
      categoryKey: "handling-complaints",
      completedLevels: 1,
      totalLevels: 3,
    });

    // Maps WON -> won and FALLBACK -> ended without exposing systemPrompt/hiddenGoal
    expect(detail?.bossChats).toHaveLength(2);
    expect(detail?.bossChats[0]?.status).toBe("won");
    expect(detail?.bossChats[1]?.status).toBe("ended");
    expect(detail?.bossChats[0]?.turns[0]?.employeeMessage).toBe(
      "Sorry about the delay.",
    );

    // Query explicitly avoids selecting systemPrompt or hiddenGoal
    const bossCall = mockDb.roleplaySession.findMany.mock.calls[0]?.[0];
    expect(bossCall?.where?.turns).toEqual({ some: {} });
    expect(bossCall?.take).toBe(10);
    expect(bossCall?.select?.persona?.select).toEqual({
      name: true,
      category: { select: { name: true } },
    });
  });

  it("loads 14-day IST activityTrend in loadManagerDashboard", async () => {
    mockDb.team.findMany.mockResolvedValue([
      { id: "team-a", name: "Support Team A", _count: { members: 1 } },
    ]);
    mockDb.user.findMany.mockResolvedValue([
      {
        id: "emp-1",
        name: "Aarohi",
        email: "aarohi@shiftly.demo",
        avatarKey: "buddy-1",
        xp: 500,
        level: 2,
        currentStreak: 3,
        bestStreak: 5,
        lastActiveDate: new Date(),
      },
    ]);
    mockDb.category.findMany.mockResolvedValue([]);
    mockDb.scenario.findMany.mockResolvedValue([]);
    mockDb.assignment.findMany.mockResolvedValue([]);
    mockDb.attempt.findMany.mockResolvedValue([]);
    mockDb.roleplaySession.groupBy.mockResolvedValue([]);
    mockDb.xpEvent.findMany.mockResolvedValue([
      { userId: "emp-1", amount: 50, createdAt: new Date() },
    ]);
    mockDb.activityEvent.findMany.mockResolvedValue([]);

    const dash = await loadManagerDashboard(managerA);
    expect(dash.activityTrend).toHaveLength(14);
    expect(dash.activityTrend[13]?.xp).toBe(50);
    expect(dash.activityTrend[13]?.activeMembers).toBe(1);

    // Cutoff covers the full first IST day (+05:30 offset, not UTC midnight)
    const xpQuery = mockDb.xpEvent.findMany.mock.calls[0]?.[0];
    const cutoff: Date = xpQuery.where.createdAt.gte;
    expect(cutoff.getUTCHours()).toBe(18);
    expect(cutoff.getUTCMinutes()).toBe(30);
  });

  it("loads focused assignment member rows sorted overdue -> pending -> done -> name", async () => {
    mockDb.team.findMany.mockResolvedValue([
      { id: "team-a", name: "Support Team A", _count: { members: 2 } },
    ]);
    mockDb.user.findMany.mockResolvedValue([
      { id: "emp-1", name: "Aarohi", avatarKey: "buddy-1" },
      { id: "emp-2", name: "Vikram", avatarKey: "buddy-2" },
    ]);
    mockDb.assignment.findMany.mockResolvedValue([
      {
        id: "a-done",
        scenarioId: "sc-1",
        dueDate: new Date("2026-12-20T18:29:59.000Z"),
        createdAt: new Date("2026-12-15T09:00:00+05:30"),
        scenario: {
          id: "sc-1",
          title: "Done Scenario",
          level: 1,
          category: { slug: "handling-complaints", name: "Handling Complaints" },
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
      {
        id: "a-open",
        scenarioId: "sc-2",
        dueDate: new Date("2026-12-21T18:29:59.000Z"),
        createdAt: new Date("2026-12-15T09:00:00+05:30"),
        scenario: {
          id: "sc-2",
          title: "Open Scenario",
          level: 2,
          category: { slug: "customer-queries", name: "Customer Queries" },
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
    ]);
    mockDb.scenario.findMany.mockResolvedValue([]);
    mockDb.attempt.findMany.mockResolvedValue([
      {
        userId: "emp-1",
        scenarioId: "sc-1",
        score: 9,
        finishedAt: new Date("2026-12-16T10:00:00+05:30"),
      },
      {
        userId: "emp-2",
        scenarioId: "sc-1",
        score: 10,
        finishedAt: new Date("2026-12-17T10:00:00+05:30"),
      },
      // Finished BEFORE a-open was created -> should not count
      {
        userId: "emp-1",
        scenarioId: "sc-2",
        score: 10,
        finishedAt: new Date("2026-12-14T10:00:00+05:30"),
      },
    ]);

    const res = await loadManagerAssignments(managerA);
    expect(res.assignments.map((a) => a.id)).toEqual(["a-open", "a-done"]);
    expect(res.assignments[0]?.members.map((m) => m.status)).toEqual([
      "overdue",
      "overdue",
    ]);
    expect(res.assignments[1]?.completedCount).toBe(2);
    expect(res.assignments[1]?.level).toBe(1);
    expect(res.assignments[1]?.assignedAt).toBe("2026-12-15");
  });

  it("validates published scenario, duplicate active assignment, and hides raw DB errors in createAssignmentAction", async () => {
    mockRequireRole.mockResolvedValue(managerA);
    mockDb.team.findMany.mockResolvedValue([
      { id: "team-a", name: "Support Team A", _count: { members: 2 } },
    ]);
    const futureDate = addDays(todayISO(), 3);

    // Unpublished/unknown scenario
    mockDb.scenario.findFirst.mockResolvedValueOnce(null);
    const unpub = await createAssignmentAction({
      teamId: "team-a",
      scenarioId: "sc-unpublished",
      dueDate: futureDate,
    });
    expect(unpub).toEqual({ ok: false, error: "Scenario not found" });

    // Duplicate active assignment
    mockDb.scenario.findFirst.mockResolvedValueOnce({ id: "sc-1" });
    mockDb.assignment.findFirst.mockResolvedValueOnce({ id: "existing-1" });
    const dup = await createAssignmentAction({
      teamId: "team-a",
      scenarioId: "sc-1",
      dueDate: futureDate,
    });
    expect(dup).toEqual({
      ok: false,
      error: "This scenario is already assigned to the team",
    });

    // Raw DB error is logged, not leaked
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockDb.scenario.findFirst.mockRejectedValueOnce(
      new Error("FATAL: relation \"Assignment\" secret connection string"),
    );
    const dbErr = await createAssignmentAction({
      teamId: "team-a",
      scenarioId: "sc-1",
      dueDate: futureDate,
    });
    expect(dbErr).toEqual({ ok: false, error: "Failed to create assignment" });
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it("revalidates manager, home, and /assignments when creating and deleting assignments in real mode", async () => {
    mockRequireRole.mockResolvedValue(managerA);
    mockDb.team.findMany.mockResolvedValue([
      { id: "team-a", name: "Support Team A", _count: { members: 2 } },
    ]);
    const futureDate = addDays(todayISO(), 4);

    mockDb.scenario.findFirst.mockResolvedValueOnce({ id: "sc-1" });
    mockDb.assignment.findFirst.mockResolvedValueOnce(null);
    mockDb.assignment.create.mockResolvedValueOnce({ id: "assign-new-1" });

    const created = await createAssignmentAction({
      teamId: "team-a",
      scenarioId: "sc-1",
      dueDate: futureDate,
    });
    expect(created).toEqual({ ok: true, id: "assign-new-1" });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/manager");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/manager/assignments");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/assignments");

    mockRevalidatePath.mockClear();
    mockDb.assignment.findUnique.mockResolvedValueOnce({
      id: "assign-new-1",
      teamId: "team-a",
    });
    mockDb.assignment.delete.mockResolvedValueOnce({});

    const deleted = await deleteAssignmentAction({ assignmentId: "assign-new-1" });
    expect(deleted).toEqual({ ok: true });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/manager");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/manager/assignments");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/assignments");
  });
});
