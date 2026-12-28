import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import { addDays } from "@/lib/gamification";
import { todayISO } from "@/lib/time";
import type { Viewer } from "@/server/auth/session";

vi.mock("server-only", () => ({}));

const mockDb = {
  team: {
    findMany: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  category: {
    findUnique: vi.fn(),
  },
  scenario: {
    findMany: vi.fn(),
  },
  attempt: {
    findMany: vi.fn(),
  },
  roleplaySession: {
    findMany: vi.fn(),
  },
  assignment: {
    findMany: vi.fn(),
  },
};

vi.mock("@/server/db", () => ({
  db: mockDb,
}));

import { loadManagerAssignments } from "@/server/manager/load";
import { realTrainingRepo } from "@/server/training/repository";
import { loadMyAssignments } from "./load";

const managerA: Viewer = {
  id: "user-mgr-a",
  name: "Aarav Sharma",
  role: Role.MANAGER,
  teamId: "team-a",
  avatarKey: "buddy-2",
};

describe("loadMyAssignments (real mode with mocked @/server/db)", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    process.env.DATA_SOURCE = "real";
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("returns null teamName and empty items when user is missing or has no teamId", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce(null);
    expect(await loadMyAssignments("missing")).toEqual({
      teamName: null,
      items: [],
    });
    expect(mockDb.assignment.findMany).not.toHaveBeenCalled();

    mockDb.user.findUnique.mockResolvedValueOnce({
      id: "u-no-team",
      teamId: null,
      team: null,
    });
    expect(await loadMyAssignments("u-no-team")).toEqual({
      teamName: null,
      items: [],
    });
    expect(mockDb.assignment.findMany).not.toHaveBeenCalled();
  });

  it("evaluates statuses, best scores, IST dates, sorting, lock rules, and agrees with manager view", async () => {
    const today = todayISO();
    const assignedAt = new Date(`${addDays(today, -5)}T09:00:00+05:30`);
    const dueOverdue = new Date(`${addDays(today, -1)}T18:29:59.000Z`);
    const dueTodoEarly = new Date(`${addDays(today, 2)}T18:29:59.000Z`);
    const dueTodoLate = new Date(`${addDays(today, 6)}T18:29:59.000Z`);
    const dueDoneEarly = new Date(`${addDays(today, 1)}T18:29:59.000Z`);
    const dueDoneLate = new Date(`${addDays(today, 8)}T18:29:59.000Z`);

    mockDb.user.findUnique.mockResolvedValue({
      id: "emp-1",
      teamId: "team-a",
      team: { id: "team-a", name: "Support Team A" },
    });

    const assignmentRows = [
      {
        id: "a-done-early",
        scenarioId: "sc-hc-1",
        dueDate: dueDoneEarly,
        createdAt: assignedAt,
        scenario: {
          id: "sc-hc-1",
          title: "The [delayed] parcel",
          level: 1,
          categoryId: "cat-hc",
          category: { slug: "handling-complaints", name: "Handling Complaints" },
          steps: [{ choices: [{ points: 10 }, { points: 5 }] }],
        },
      },
      {
        id: "a-todo-late",
        scenarioId: "sc-hc-3",
        dueDate: dueTodoLate,
        createdAt: assignedAt,
        scenario: {
          id: "sc-hc-3",
          title: "Double charge",
          level: 3,
          categoryId: "cat-hc",
          category: { slug: "handling-complaints", name: "Handling Complaints" },
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
      {
        id: "a-overdue",
        scenarioId: "sc-dc-1",
        dueDate: dueOverdue,
        createdAt: assignedAt,
        scenario: {
          id: "sc-dc-1",
          title: "Raised voice",
          level: 1,
          categoryId: "cat-dc",
          category: { slug: "difficult-customers", name: "Difficult Customers" },
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
      {
        id: "a-todo-early",
        scenarioId: "sc-hc-2",
        dueDate: dueTodoEarly,
        createdAt: assignedAt,
        scenario: {
          id: "sc-hc-2",
          title: "Wrong item",
          level: 2,
          categoryId: "cat-hc",
          category: { slug: "handling-complaints", name: "Handling Complaints" },
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
      {
        id: "a-done-late",
        scenarioId: "sc-cq-1",
        dueDate: dueDoneLate,
        createdAt: assignedAt,
        scenario: {
          id: "sc-cq-1",
          title: "Refund policy",
          level: 1,
          categoryId: "cat-cq",
          category: { slug: "customer-queries", name: "Customer Queries" },
          steps: [{ choices: [{ points: 20 }] }],
        },
      },
    ];

    const attemptRows = [
      // sc-hc-1 completed twice since assigned (70% then 90%) -> done with bestScore 90, 2 stars on level 1
      {
        scenarioId: "sc-hc-1",
        score: 7,
        stars: 2,
        finishedAt: new Date(`${addDays(today, -3)}T11:00:00+05:30`),
        scenario: {
          categoryId: "cat-hc",
          level: 1,
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
      {
        scenarioId: "sc-hc-1",
        score: 9,
        stars: 3,
        finishedAt: new Date(`${addDays(today, -2)}T11:00:00+05:30`),
        scenario: {
          categoryId: "cat-hc",
          level: 1,
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
      // sc-hc-2 completed BEFORE assignedAt -> does NOT count for a-todo-early, and 0 stars? Let's say 0 stars (or 0-star attempt)
      {
        scenarioId: "sc-hc-2",
        score: 2,
        stars: 0,
        finishedAt: new Date(`${addDays(today, -10)}T11:00:00+05:30`),
        scenario: {
          categoryId: "cat-hc",
          level: 2,
          steps: [{ choices: [{ points: 10 }] }],
        },
      },
      // sc-cq-1 completed since assigned -> done with 80%
      {
        scenarioId: "sc-cq-1",
        score: 16,
        stars: 2,
        finishedAt: new Date(`${addDays(today, -1)}T15:00:00+05:30`),
        scenario: {
          categoryId: "cat-cq",
          level: 1,
          steps: [{ choices: [{ points: 20 }] }],
        },
      },
    ];

    mockDb.assignment.findMany.mockResolvedValue(assignmentRows);
    mockDb.attempt.findMany.mockResolvedValue(attemptRows);

    const view = await loadMyAssignments("emp-1");
    expect(mockDb.assignment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { teamId: "team-a" },
      }),
    );

    expect(view.teamName).toBe("Support Team A");
    // Sort: overdue -> todo (earliest due first) -> done (latest due first)
    expect(view.items.map((i) => i.id)).toEqual([
      "a-overdue",
      "a-todo-early",
      "a-todo-late",
      "a-done-late",
      "a-done-early",
    ]);

    expect(view.items[0]).toMatchObject({
      status: "overdue",
      scorePct: null,
      locked: false,
      dueDate: addDays(today, -1),
    });
    expect(view.items[1]).toMatchObject({
      status: "todo",
      scorePct: null,
      locked: false, // level 1 has 3 stars -> level 2 unlocked
      dueDate: addDays(today, 2),
    });
    expect(view.items[2]).toMatchObject({
      status: "todo",
      scorePct: null,
      locked: true, // level 2 has 0 stars -> level 3 locked
      dueDate: addDays(today, 6),
    });
    expect(view.items[3]).toMatchObject({
      status: "done",
      scorePct: 80,
      locked: false,
      dueDate: addDays(today, 8),
    });
    expect(view.items[4]).toMatchObject({
      title: "The delayed parcel",
      status: "done",
      scorePct: 90,
      locked: false,
      dueDate: addDays(today, 1),
    });

    // Verify locked matches realTrainingRepo.getLevelPath for handling-complaints
    mockDb.category.findUnique.mockResolvedValueOnce({
      id: "cat-hc",
      slug: "handling-complaints",
      bossPersona: { name: "Boss" },
      scenarios: [
        { id: "sc-hc-1", level: 1, title: "The [delayed] parcel" },
        { id: "sc-hc-2", level: 2, title: "Wrong item" },
        { id: "sc-hc-3", level: 3, title: "Double charge" },
      ],
    });
    mockDb.attempt.findMany.mockResolvedValueOnce(
      attemptRows
        .filter((r) => r.scenario.categoryId === "cat-hc")
        .map((r) => ({
          scenarioId: r.scenarioId,
          stars: r.stars,
          scenario: { level: r.scenario.level },
        })),
    );
    mockDb.roleplaySession.findMany.mockResolvedValueOnce([]);
    const hcPath = await realTrainingRepo.getLevelPath(
      "emp-1",
      "handling-complaints",
    );
    expect(view.items[1]!.locked).toBe(
      hcPath.find((n) => n.level === 2)!.locked,
    );
    expect(view.items[2]!.locked).toBe(
      hcPath.find((n) => n.level === 3)!.locked,
    );

    // Verify manager and employee agree on every assignment status & score for the same DB rows
    mockDb.team.findMany.mockResolvedValueOnce([
      { id: "team-a", name: "Support Team A", _count: { members: 1 } },
    ]);
    mockDb.user.findMany.mockResolvedValueOnce([
      { id: "emp-1", name: "Aarohi", avatarKey: "buddy-1" },
    ]);
    mockDb.assignment.findMany.mockResolvedValueOnce(assignmentRows);
    mockDb.scenario.findMany.mockResolvedValueOnce([]);
    mockDb.attempt.findMany.mockResolvedValueOnce(
      attemptRows.map((r) => ({
        userId: "emp-1",
        scenarioId: r.scenarioId,
        score: r.score,
        finishedAt: r.finishedAt,
      })),
    );

    const mgrData = await loadManagerAssignments(managerA);
    for (const empItem of view.items) {
      const mgrAssign = mgrData.assignments.find((a) => a.id === empItem.id)!;
      const mgrMember = mgrAssign.members.find((m) => m.id === "emp-1")!;
      const expectedStatus =
        mgrMember.status === "pending" ? "todo" : mgrMember.status;
      expect(empItem.status).toBe(expectedStatus);
      expect(empItem.scorePct).toBe(mgrMember.bestScore);
    }
  });
});
