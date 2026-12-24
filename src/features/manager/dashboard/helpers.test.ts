import { describe, expect, it } from "vitest";
import type { ManagerAssignmentSummary, ManagerMemberSummary } from "@/lib/manager";
import {
  attentionReason,
  filterMembers,
  formatChartAxisLabel,
  formatDueDateWords,
  formatLastActiveWords,
  formatShortDay,
  getOpenAssignmentsDue,
  nextSortState,
  sortMembers,
} from "./helpers";

function makeMember(
  overrides: Partial<ManagerMemberSummary> & { id: string; name: string },
): ManagerMemberSummary {
  return {
    email: `${overrides.id}@shiftly.demo`,
    avatarKey: "buddy-1",
    level: 3,
    xp: 500,
    weeklyXp: 100,
    currentStreak: 3,
    bestStreak: 5,
    lastActiveDate: "2026-12-23",
    daysSinceActive: 1,
    inactive: false,
    scenariosCompleted: 4,
    averageScore: 80,
    bossWins: 1,
    activeHabitsCount: 2,
    solidHabitsCount: 1,
    slippingHabitsCount: 0,
    ...overrides,
  };
}

describe("dashboard pure helpers", () => {
  const activeMember = makeMember({
    id: "u-active",
    name: "Aarohi",
    weeklyXp: 250,
    averageScore: 90,
    daysSinceActive: 0,
    inactive: false,
    slippingHabitsCount: 0,
  });

  const slippingMember = makeMember({
    id: "u-slip",
    name: "Vikram",
    email: "vikram@shiftly.demo",
    weeklyXp: 120,
    averageScore: 75,
    daysSinceActive: 1,
    inactive: false,
    slippingHabitsCount: 2,
  });

  const inactiveMember = makeMember({
    id: "u-inactive",
    name: "Ananya",
    weeklyXp: 20,
    averageScore: null,
    daysSinceActive: 5,
    inactive: true,
    slippingHabitsCount: 1,
  });

  const neverActiveMember = makeMember({
    id: "u-never",
    name: "Rohan",
    weeklyXp: 0,
    averageScore: null,
    lastActiveDate: null,
    daysSinceActive: null,
    inactive: true,
    slippingHabitsCount: 0,
  });

  it("filters members by status pill and search text", () => {
    const all = [activeMember, slippingMember, inactiveMember];
    expect(filterMembers(all, "all", "").map((m) => m.id)).toEqual([
      "u-active",
      "u-slip",
      "u-inactive",
    ]);
    expect(filterMembers(all, "attention", "").map((m) => m.id)).toEqual([
      "u-slip",
      "u-inactive",
    ]);
    expect(filterMembers(all, "active", "").map((m) => m.id)).toEqual([
      "u-active",
      "u-slip",
    ]);
    expect(filterMembers(all, "all", "vikram@").map((m) => m.id)).toEqual([
      "u-slip",
    ]);
  });

  it("sorts needs-attention members first by default", () => {
    const sorted = sortMembers(
      [activeMember, slippingMember, inactiveMember, neverActiveMember],
      null,
    );
    expect(sorted.map((m) => m.id)).toEqual([
      "u-inactive",
      "u-never",
      "u-slip",
      "u-active",
    ]);
  });

  it("sorts by columns and keeps null scores and dates last", () => {
    const members = [inactiveMember, activeMember, slippingMember];

    expect(
      sortMembers(members, { key: "weeklyXp", dir: "desc" }).map((m) => m.id),
    ).toEqual(["u-active", "u-slip", "u-inactive"]);

    expect(
      sortMembers(members, { key: "averageScore", dir: "asc" }).map((m) => m.id),
    ).toEqual(["u-slip", "u-active", "u-inactive"]);

    expect(
      sortMembers(members, { key: "averageScore", dir: "desc" }).map((m) => m.id),
    ).toEqual(["u-active", "u-slip", "u-inactive"]);

    expect(
      sortMembers([neverActiveMember, activeMember, inactiveMember], {
        key: "lastActive",
        dir: "desc",
      }).map((m) => m.id),
    ).toEqual(["u-active", "u-inactive", "u-never"]);
  });

  it("toggles sort state cleanly", () => {
    const first = nextSortState(null, "weeklyXp");
    expect(first).toEqual({ key: "weeklyXp", dir: "desc" });
    expect(nextSortState(first, "weeklyXp")).toEqual({
      key: "weeklyXp",
      dir: "asc",
    });
    expect(nextSortState(first, "member")).toEqual({
      key: "member",
      dir: "asc",
    });
  });

  it("formats last active and attention reasons in plain words", () => {
    expect(formatLastActiveWords(null)).toBe("Never");
    expect(formatLastActiveWords(0)).toBe("Today");
    expect(formatLastActiveWords(1)).toBe("Yesterday");
    expect(formatLastActiveWords(4)).toBe("4 days ago");

    expect(attentionReason(inactiveMember)).toBe(
      "5 days inactive, 1 slipping habit",
    );
    expect(attentionReason(neverActiveMember)).toBe("Not active yet");
    expect(attentionReason(slippingMember)).toBe("2 slipping habits");
    expect(attentionReason(activeMember)).toBe("On track");
  });

  it("formats due dates and short days without timezone drift", () => {
    expect(formatShortDay("2026-12-03")).toBe("Dec 3");
    expect(formatDueDateWords("2026-12-22", "2026-12-24")).toEqual({
      label: "Overdue by 2 days",
      isOverdue: true,
    });
    expect(formatDueDateWords("2026-12-23", "2026-12-24")).toEqual({
      label: "Overdue by 1 day",
      isOverdue: true,
    });
    expect(formatDueDateWords("2026-12-24", "2026-12-24")).toEqual({
      label: "Due today",
      isOverdue: false,
    });
    expect(formatDueDateWords("2026-12-25", "2026-12-24")).toEqual({
      label: "Due tomorrow",
      isOverdue: false,
    });
    expect(formatDueDateWords("2026-12-28", "2026-12-24")).toEqual({
      label: "Due in 4 days",
      isOverdue: false,
    });
    expect(formatDueDateWords("2027-01-05", "2026-12-24")).toEqual({
      label: "Due Jan 5",
      isOverdue: false,
    });
  });

  it("selects up to 4 open assignments sorted by due date", () => {
    const assignments: ManagerAssignmentSummary[] = [
      {
        id: "a-done",
        scenarioId: "s-1",
        scenarioTitle: "Already Done",
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        dueDate: "2026-12-20",
        isOverdue: true,
        completedCount: 4,
        totalMembers: 4,
      },
      {
        id: "a-3",
        scenarioId: "s-3",
        scenarioTitle: "Third",
        categoryKey: "customer-queries",
        categoryName: "Customer Queries",
        dueDate: "2026-12-29",
        isOverdue: false,
        completedCount: 1,
        totalMembers: 4,
      },
      {
        id: "a-1",
        scenarioId: "s-1",
        scenarioTitle: "First",
        categoryKey: "difficult-customers",
        categoryName: "Difficult Customers",
        dueDate: "2026-12-23",
        isOverdue: true,
        completedCount: 2,
        totalMembers: 4,
      },
      {
        id: "a-2",
        scenarioId: "s-2",
        scenarioTitle: "Second",
        categoryKey: "problem-solving",
        categoryName: "Problem Solving",
        dueDate: "2026-12-26",
        isOverdue: false,
        completedCount: 0,
        totalMembers: 4,
      },
      {
        id: "a-4",
        scenarioId: "s-4",
        scenarioTitle: "Fourth",
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        dueDate: "2026-12-30",
        isOverdue: false,
        completedCount: 1,
        totalMembers: 4,
      },
      {
        id: "a-5",
        scenarioId: "s-5",
        scenarioTitle: "Fifth",
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        dueDate: "2026-12-31",
        isOverdue: false,
        completedCount: 1,
        totalMembers: 4,
      },
    ];

    expect(getOpenAssignmentsDue(assignments, 4).map((a) => a.id)).toEqual([
      "a-1",
      "a-2",
      "a-3",
      "a-4",
    ]);
  });

  it("formats 14-day chart axis labels without colliding with Today", () => {
    const trend = Array.from({ length: 14 }, (_, i) => ({
      date: `2026-12-${String(11 + i).padStart(2, "0")}`,
    }));
    const todayIso = "2026-12-24";

    const labels = trend.map((_, idx) =>
      formatChartAxisLabel(trend, idx, todayIso),
    );
    expect(labels[0]).toBe("Dec 11");
    expect(labels[3]).toBe("14");
    expect(labels[6]).toBe("17");
    expect(labels[9]).toBe("20");
    expect(labels[12]).toBe("");
    expect(labels[13]).toBe("Today");
  });
});
