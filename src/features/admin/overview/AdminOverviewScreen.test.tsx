import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AdminOverviewScreen } from "./AdminOverviewScreen";
import type { AdminOverviewData } from "./types";

const SAMPLE_DATA: AdminOverviewData = {
  usersByRole: {
    total: 22,
    employee: 17,
    manager: 4,
    admin: 1,
  },
  teamsCount: 2,
  scenarios: {
    total: 18,
    published: 16,
    draft: 2,
  },
  categoriesCount: 4,
  badgesCount: 6,
  activityLast7Days: {
    attempts: 24,
    bossChats: 7,
    activeUsers: 13,
  },
  recentAttempts: [
    {
      id: "att-1",
      userId: "u-1",
      userName: "Priya Nair",
      userAvatarKey: "buddy-1",
      scenarioId: "sc-1",
      scenarioTitle: "Late delivery",
      categoryName: "Handling Complaints",
      score: 28,
      stars: 3,
      xpEarned: 45,
      completedAt: "2026-12-27T10:15:00.000Z",
    },
  ],
  teamsAtAGlance: [
    {
      id: "team-a",
      name: "Support Team A",
      managerName: "Aarav Sharma",
      memberCount: 5,
      assignmentCount: 2,
    },
    {
      id: "team-b",
      name: "Support Team B",
      managerName: null,
      memberCount: 0,
      assignmentCount: 0,
    },
  ],
};

describe("AdminOverviewScreen", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders user role counts, scenario counts, 7-day activity, recent attempts, teams, and quick links", () => {
    render(<AdminOverviewScreen data={SAMPLE_DATA} />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Admin [overview]",
    );
    expect(screen.getByText("17")).toBeDefined();
    expect(screen.getByText("2 draft")).toBeDefined();
    expect(screen.getByText("18 total")).toBeDefined();
    expect(screen.getByText("24 attempts")).toBeDefined();
    expect(screen.getByText("7 boss chats")).toBeDefined();
    expect(screen.getByText("Priya Nair")).toBeDefined();
    expect(screen.getByText("Late delivery")).toBeDefined();
    expect(screen.getByText("Support Team A")).toBeDefined();
    expect(screen.getByText("Manager: Aarav Sharma")).toBeDefined();
    expect(screen.getByText("No manager assigned")).toBeDefined();

    expect(screen.getByRole("link", { name: /Users/ }).getAttribute("href")).toBe(
      "/admin/users",
    );
    expect(screen.getByRole("link", { name: /Badges/ }).getAttribute("href")).toBe(
      "/admin/badges",
    );
    expect(
      screen.getByRole("link", { name: /Support Team A/ }).getAttribute("href"),
    ).toBe("/manager?team=team-a");
  });

  it("renders clean empty states when there are no attempts or teams", () => {
    render(
      <AdminOverviewScreen
        data={{
          ...SAMPLE_DATA,
          teamsCount: 0,
          recentAttempts: [],
          teamsAtAGlance: [],
        }}
      />,
    );

    expect(
      screen.getByText("No completed scenario attempts recorded yet."),
    ).toBeDefined();
    expect(screen.getByText("No teams created yet.")).toBeDefined();
  });
});
