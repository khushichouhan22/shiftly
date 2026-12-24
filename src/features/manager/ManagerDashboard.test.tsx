import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ManagerDashboardData } from "@/lib/manager";
import { ManagerDashboard } from "./ManagerDashboard";

const SAMPLE_DATA: ManagerDashboardData = {
  viewerRole: "manager",
  viewerName: "Aarav Sharma",
  teams: [{ id: "team-support-a", name: "Support Team A", memberCount: 2 }],
  activeTeam: { id: "team-support-a", name: "Support Team A", memberCount: 2 },
  kpis: {
    memberCount: 2,
    activeLast3Days: 1,
    inactiveCount: 1,
    averageScore: 76,
    weeklyTeamXp: 270,
    habitConsistencyPct: 80,
    assignmentCompletionPct: 50,
  },
  categoryMetrics: [
    {
      categoryKey: "difficult-customers",
      categoryName: "Difficult Customers",
      colorToken: "lav",
      objectKey: "cloud",
      averageScore: 62,
      attemptsCount: 4,
      completionRate: 0.5,
    },
  ],
  weakestCategory: {
    categoryKey: "difficult-customers",
    categoryName: "Difficult Customers",
    colorToken: "lav",
    objectKey: "cloud",
    averageScore: 62,
    attemptsCount: 4,
    completionRate: 0.5,
  },
  members: [
    {
      id: "u-1",
      name: "Aarohi Deshmukh",
      email: "aarohi@shiftly.demo",
      avatarKey: "buddy-1",
      level: 4,
      xp: 1240,
      weeklyXp: 230,
      currentStreak: 6,
      bestStreak: 12,
      lastActiveDate: "2026-12-03",
      daysSinceActive: 0,
      inactive: false,
      scenariosCompleted: 7,
      averageScore: 88,
      bossWins: 1,
      activeHabitsCount: 3,
      solidHabitsCount: 1,
      slippingHabitsCount: 0,
    },
    {
      id: "u-2",
      name: "Ananya Iyer",
      email: "ananya@shiftly.demo",
      avatarKey: "buddy-3",
      level: 2,
      xp: 320,
      weeklyXp: 40,
      currentStreak: 0,
      bestStreak: 5,
      lastActiveDate: "2026-11-28",
      daysSinceActive: 5,
      inactive: true,
      scenariosCompleted: 2,
      averageScore: 64,
      bossWins: 0,
      activeHabitsCount: 1,
      solidHabitsCount: 0,
      slippingHabitsCount: 1,
    },
  ],
  assignments: [
    {
      id: "a-1",
      scenarioId: "sc-dc-1",
      scenarioTitle: "Angry Repeat Caller",
      categoryKey: "difficult-customers",
      categoryName: "Difficult Customers",
      dueDate: "2026-12-10",
      isOverdue: false,
      completedCount: 1,
      totalMembers: 2,
    },
  ],
  scenarios: [
    {
      id: "sc-dc-1",
      title: "Angry Repeat Caller",
      categoryName: "Difficult Customers",
      level: 1,
    },
  ],
  activityTrend: [{ date: "2026-12-03", activeMembers: 1, xp: 40 }],
};

describe("ManagerDashboard", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders KPIs, weakest category insight, roster, and filters inactive members", () => {
    render(
      <ManagerDashboard
        data={SAMPLE_DATA}
        onCreateAssignment={vi.fn().mockResolvedValue({ ok: true })}
        onDeleteAssignment={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );

    expect(screen.getByText(/Difficult Customers is averaging 62%/i)).toBeDefined();
    expect(screen.getByText("Aarohi Deshmukh")).toBeDefined();
    expect(screen.getByText("Ananya Iyer")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Needs nudge" }));
    expect(screen.queryByText("Aarohi Deshmukh")).toBeNull();
    expect(screen.getByText("Ananya Iyer")).toBeDefined();
  });
});
