import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ManagerDashboardData } from "@/lib/manager";
import { todayISO } from "@/lib/time";
import { ManagerDashboard } from "./ManagerDashboard";

const TODAY = todayISO();

const SAMPLE_DATA: ManagerDashboardData = {
  viewerRole: "admin",
  viewerName: "Aarav Sharma",
  teams: [
    { id: "team-support-a", name: "Support Team A", memberCount: 3 },
    { id: "team-support-b", name: "Support Team B", memberCount: 2 },
  ],
  activeTeam: { id: "team-support-a", name: "Support Team A", memberCount: 3 },
  kpis: {
    memberCount: 3,
    activeLast3Days: 2,
    inactiveCount: 1,
    averageScore: 76,
    weeklyTeamXp: 460,
    habitConsistencyPct: 80,
    assignmentCompletionPct: 50,
  },
  categoryMetrics: [
    {
      categoryKey: "handling-complaints",
      categoryName: "Handling Complaints",
      colorToken: "peach",
      objectKey: "megaphone",
      averageScore: 88,
      attemptsCount: 6,
      completionRate: 1,
    },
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
      lastActiveDate: TODAY,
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
      averageScore: null,
      bossWins: 0,
      activeHabitsCount: 1,
      solidHabitsCount: 0,
      slippingHabitsCount: 1,
    },
    {
      id: "u-3",
      name: "Vikram Singh",
      email: "vikram@shiftly.demo",
      avatarKey: "buddy-2",
      level: 3,
      xp: 890,
      weeklyXp: 190,
      currentStreak: 4,
      bestStreak: 8,
      lastActiveDate: TODAY,
      daysSinceActive: 1,
      inactive: false,
      scenariosCompleted: 5,
      averageScore: 72,
      bossWins: 1,
      activeHabitsCount: 2,
      solidHabitsCount: 1,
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
      dueDate: TODAY,
      isOverdue: false,
      completedCount: 1,
      totalMembers: 3,
    },
    {
      id: "a-done",
      scenarioId: "sc-hc-1",
      scenarioTitle: "Completed Drill",
      categoryKey: "handling-complaints",
      categoryName: "Handling Complaints",
      dueDate: TODAY,
      isOverdue: false,
      completedCount: 3,
      totalMembers: 3,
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
  activityTrend: [
    { date: "2026-12-23", activeMembers: 2, xp: 140 },
    { date: TODAY, activeMembers: 3, xp: 210 },
  ],
};

describe("ManagerDashboard", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders header, team switcher, KPIs, skills, chart, and side insights", () => {
    render(<ManagerDashboard data={SAMPLE_DATA} />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Team [overview]",
    );
    expect(screen.getByText("Support Team A (3 members)")).toBeDefined();

    // Team switcher links
    const teamBLink = screen.getByRole("link", { name: /Support Team B/i });
    expect(teamBLink.getAttribute("href")).toBe(
      "/manager?team=team-support-b",
    );

    // Weakest skill and Assign practice link
    expect(screen.getByText("Needs work")).toBeDefined();
    expect(
      screen.getByRole("link", { name: /^Assign practice for / }).getAttribute("href"),
    ).toBe("/manager/assignments?team=team-support-a");

    // Chart top-right readout shows today by default, updates on hover/focus, and has no duplicate tooltip
    expect(screen.getByText(/Today: 3 of 3 active, 210 XP/i)).toBeDefined();
    expect(screen.queryByRole("tooltip")).toBeNull();

    const prevBar = screen.getByRole("button", {
      name: /Dec 23: 2 active members, 140 XP/i,
    });
    fireEvent.mouseEnter(prevBar);
    expect(screen.getByText(/Dec 23: 2 of 3 active, 140 XP/i)).toBeDefined();

    const todayBar = screen.getByRole("button", {
      name: /Today: 3 active members, 210 XP/i,
    });
    fireEvent.focus(todayBar);
    expect(screen.getByText(/Today: 3 of 3 active, 210 XP/i)).toBeDefined();

    // Assignments due shows open assignment with due words and See all link
    expect(screen.getByText("Angry Repeat Caller")).toBeDefined();
    expect(screen.getByText("Due today")).toBeDefined();
    expect(screen.queryByText("Completed Drill")).toBeNull();
    expect(
      screen.getByRole("link", { name: "See all" }).getAttribute("href"),
    ).toBe("/manager/assignments?team=team-support-a");
  });

  it("sorts needs-attention first by default, supports column sorting and filtering", () => {
    render(<ManagerDashboard data={SAMPLE_DATA} />);

    const table = screen.getByRole("table", { name: "Team members" });
    const rows = within(table).getAllByRole("row").slice(1);
    // Default order: Ananya (inactive), Vikram (slipping), Aarohi (active)
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining("Ananya Iyer"),
      expect.stringContaining("Vikram Singh"),
      expect.stringContaining("Aarohi Deshmukh"),
    ]);

    // Null score renders as "No score yet"
    expect(within(table).getByText("No score yet")).toBeDefined();

    // Member link points to /manager/members/<id>
    expect(
      within(table)
        .getByRole("link", { name: "Aarohi Deshmukh" })
        .getAttribute("href"),
    ).toBe("/manager/members/u-1");

    // Click XP this week header -> descending sort (Aarohi 230, Vikram 190, Ananya 40)
    const xpHeaderBtn = within(table).getByRole("button", {
      name: /XP this week/i,
    });
    fireEvent.click(xpHeaderBtn);
    const xpTh = xpHeaderBtn.closest("th");
    expect(xpTh?.getAttribute("aria-sort")).toBe("descending");

    const sortedRows = within(table).getAllByRole("row").slice(1);
    expect(sortedRows.map((r) => r.textContent)).toEqual([
      expect.stringContaining("Aarohi Deshmukh"),
      expect.stringContaining("Vikram Singh"),
      expect.stringContaining("Ananya Iyer"),
    ]);

    // Filter pills: Needs attention
    fireEvent.click(screen.getByRole("button", { name: "Needs attention" }));
    expect(within(table).queryByText("Aarohi Deshmukh")).toBeNull();
    expect(within(table).getByText("Ananya Iyer")).toBeDefined();
    expect(within(table).getByText("Vikram Singh")).toBeDefined();

    // Filter pills: Active
    fireEvent.click(screen.getByRole("button", { name: "Active" }));
    expect(within(table).getByText("Aarohi Deshmukh")).toBeDefined();
    expect(within(table).getByText("Vikram Singh")).toBeDefined();
    expect(within(table).queryByText("Ananya Iyer")).toBeNull();

    // Search input
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.change(screen.getByLabelText("Search team members"), {
      target: { value: "aarohi" },
    });
    expect(within(table).getByText("Aarohi Deshmukh")).toBeDefined();
    expect(within(table).queryByText("Vikram Singh")).toBeNull();
  });

  it("renders the empty team state when the viewer has no team", () => {
    render(
      <ManagerDashboard
        data={{
          ...SAMPLE_DATA,
          teams: [],
          activeTeam: { id: "", name: "No assigned team", memberCount: 0 },
          members: [],
          assignments: [],
          categoryMetrics: [],
          weakestCategory: null,
          activityTrend: [],
          kpis: {
            memberCount: 0,
            activeLast3Days: 0,
            inactiveCount: 0,
            averageScore: null,
            weeklyTeamXp: 0,
            habitConsistencyPct: 0,
            assignmentCompletionPct: 0,
          },
        }}
      />,
    );

    expect(
      screen.getByText("No team yet. Ask an admin to give you a team."),
    ).toBeDefined();
  });

  it("shows honest empty KPI values and hides Needs work when weakest skill is 80 or above", () => {
    render(
      <ManagerDashboard
        data={{
          ...SAMPLE_DATA,
          kpis: {
            ...SAMPLE_DATA.kpis,
            habitConsistencyPct: 0,
            assignmentCompletionPct: 0,
          },
          members: SAMPLE_DATA.members.map((m) => ({
            ...m,
            activeHabitsCount: 0,
            slippingHabitsCount: 0,
          })),
          assignments: [],
          categoryMetrics: [
            {
              categoryKey: "handling-complaints",
              categoryName: "Handling Complaints",
              colorToken: "peach",
              objectKey: "megaphone",
              averageScore: 84,
              attemptsCount: 6,
              completionRate: 1,
            },
          ],
          weakestCategory: {
            categoryKey: "handling-complaints",
            categoryName: "Handling Complaints",
            colorToken: "peach",
            objectKey: "megaphone",
            averageScore: 84,
            attemptsCount: 6,
            completionRate: 1,
          },
        }}
      />,
    );

    expect(screen.getByText("No habits yet")).toBeDefined();
    expect(screen.getByText("None yet")).toBeDefined();
    expect(screen.queryByText("Needs work")).toBeNull();
    expect(screen.queryByRole("link", { name: /^Assign practice for / })).toBeNull();
  });
});
