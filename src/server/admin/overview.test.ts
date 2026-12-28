import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import type { Viewer } from "@/server/auth/session";

const { mockRequireAdmin, mockDb } = vi.hoisted(() => ({
  mockRequireAdmin: vi.fn<() => Promise<Viewer>>(),
  mockDb: {
    user: {
      groupBy: vi.fn(),
      count: vi.fn(),
    },
    team: {
      findMany: vi.fn(),
    },
    scenario: {
      groupBy: vi.fn(),
    },
    category: {
      count: vi.fn(),
    },
    badge: {
      count: vi.fn(),
    },
    attempt: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    roleplaySession: {
      count: vi.fn(),
    },
  },
}));

vi.mock("server-only", () => ({}));

vi.mock("./guard", () => ({
  requireAdmin: () => mockRequireAdmin(),
}));

vi.mock("@/server/db", () => ({
  db: mockDb,
}));

import { resetMockBadgesStore } from "./mock/badges";
import { resetMockContentStore } from "./mock/content";
import { resetMockPeopleStore } from "./mock/people";
import { loadAdminOverview } from "./overview";

const adminViewer: Viewer = {
  id: "user-admin",
  name: "Aditya Rao",
  role: Role.ADMIN,
  teamId: null,
  avatarKey: "buddy-1",
};

describe("loadAdminOverview", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue(adminViewer);
    resetMockPeopleStore();
    resetMockContentStore();
    resetMockBadgesStore();
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("propagates requireAdmin redirect errors without touching db", async () => {
    process.env.DATA_SOURCE = "real";
    mockRequireAdmin.mockRejectedValueOnce(new Error("NEXT_REDIRECT:/"));

    await expect(loadAdminOverview()).rejects.toThrow("NEXT_REDIRECT:/");
    expect(mockDb.user.groupBy).not.toHaveBeenCalled();
  });

  it("loads counts, teams, and recent attempts in mock mode", async () => {
    process.env.DATA_SOURCE = "mock";

    const data = await loadAdminOverview();
    expect(mockRequireAdmin).toHaveBeenCalledTimes(1);
    expect(data.usersByRole.admin).toBeGreaterThanOrEqual(1);
    expect(data.usersByRole.manager).toBeGreaterThanOrEqual(3);
    expect(data.usersByRole.employee).toBeGreaterThanOrEqual(15);
    expect(data.usersByRole.total).toBe(
      data.usersByRole.employee + data.usersByRole.manager + data.usersByRole.admin,
    );
    expect(data.teamsCount).toBe(data.teamsAtAGlance.length);
    expect(data.scenarios.published).toBe(16);
    expect(data.scenarios.draft).toBe(0);
    expect(data.badgesCount).toBe(6);
    expect(data.recentAttempts.length).toBeGreaterThan(0);
    expect(mockDb.user.groupBy).not.toHaveBeenCalled();
  });

  it("uses aggregate queries and bounded recent attempts in real mode", async () => {
    process.env.DATA_SOURCE = "real";

    mockDb.user.groupBy.mockResolvedValue([
      { role: Role.EMPLOYEE, _count: { id: 24 } },
      { role: Role.MANAGER, _count: { id: 4 } },
      { role: Role.ADMIN, _count: { id: 2 } },
    ]);
    mockDb.team.findMany.mockResolvedValue([
      {
        id: "team-1",
        name: "Support Team A",
        manager: { name: "Aarav Sharma" },
        _count: { members: 8, assignments: 3 },
      },
      {
        id: "team-2",
        name: "Escalations",
        manager: null,
        _count: { members: 5, assignments: 1 },
      },
    ]);
    mockDb.scenario.groupBy.mockResolvedValue([
      { isPublished: true, _count: { id: 14 } },
      { isPublished: false, _count: { id: 3 } },
    ]);
    mockDb.category.count.mockResolvedValue(4);
    mockDb.badge.count.mockResolvedValue(8);
    mockDb.attempt.count.mockResolvedValue(42);
    mockDb.roleplaySession.count.mockResolvedValue(11);
    mockDb.user.count.mockResolvedValue(19);
    mockDb.attempt.findMany.mockResolvedValue([
      {
        id: "att-1",
        score: 26,
        stars: 3,
        xpEarned: 45,
        finishedAt: new Date("2026-12-27T10:15:00.000Z"),
        completedAt: new Date("2026-12-27T10:15:00.000Z"),
        user: { id: "u-1", name: "Priya Nair", avatarKey: "buddy-1" },
        scenario: {
          id: "sc-1",
          title: "Late Delivery",
          category: { name: "Handling Complaints" },
        },
      },
    ]);

    const data = await loadAdminOverview();

    expect(data.usersByRole).toEqual({
      total: 30,
      employee: 24,
      manager: 4,
      admin: 2,
    });
    expect(data.teamsCount).toBe(2);
    expect(data.scenarios).toEqual({
      total: 17,
      published: 14,
      draft: 3,
    });
    expect(data.categoriesCount).toBe(4);
    expect(data.badgesCount).toBe(8);
    expect(data.activityLast7Days).toEqual({
      attempts: 42,
      bossChats: 11,
      activeUsers: 19,
    });
    expect(data.teamsAtAGlance).toEqual([
      {
        id: "team-1",
        name: "Support Team A",
        managerName: "Aarav Sharma",
        memberCount: 8,
        assignmentCount: 3,
      },
      {
        id: "team-2",
        name: "Escalations",
        managerName: null,
        memberCount: 5,
        assignmentCount: 1,
      },
    ]);
    expect(data.recentAttempts).toEqual([
      {
        id: "att-1",
        userId: "u-1",
        userName: "Priya Nair",
        userAvatarKey: "buddy-1",
        scenarioId: "sc-1",
        scenarioTitle: "Late Delivery",
        categoryName: "Handling Complaints",
        score: 26,
        stars: 3,
        xpEarned: 45,
        completedAt: "2026-12-27T10:15:00.000Z",
      },
    ]);

    const recentCall = mockDb.attempt.findMany.mock.calls[0]?.[0];
    expect(recentCall?.take).toBe(8);
    expect(recentCall?.where).toEqual({ finishedAt: { not: null } });
  });
});
