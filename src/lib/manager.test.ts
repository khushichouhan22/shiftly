import { describe, expect, it } from "vitest";
import {
  attemptScorePct,
  averageOrNull,
  buildActivityTrend,
  daysSinceIso,
  evaluateMemberAssignment,
  evaluateTeamAssignment,
  findWeakestCategory,
  isInactiveMember,
  isValidCalendarDate,
  plainTitle,
  toIstDateISO,
  type ManagerCategoryMetric,
} from "./manager";

describe("manager helpers", () => {
  it("computes days since last active date cleanly", () => {
    expect(daysSinceIso(null, "2026-12-03")).toBeNull();
    expect(daysSinceIso("2026-12-03", "2026-12-03")).toBe(0);
    expect(daysSinceIso("2026-11-30", "2026-12-03")).toBe(3);
    expect(daysSinceIso("2026-12-05", "2026-12-03")).toBe(0);
  });

  it("flags members inactive at >= 3 days or never active", () => {
    expect(isInactiveMember(null)).toBe(true);
    expect(isInactiveMember(0)).toBe(false);
    expect(isInactiveMember(2)).toBe(false);
    expect(isInactiveMember(3)).toBe(true);
    expect(isInactiveMember(7)).toBe(true);
  });

  it("identifies the weakest scored category", () => {
    const metrics: ManagerCategoryMetric[] = [
      {
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        colorToken: "peach",
        objectKey: "megaphone",
        averageScore: 84,
        attemptsCount: 6,
        completionRate: 0.75,
      },
      {
        categoryKey: "difficult-customers",
        categoryName: "Difficult Customers",
        colorToken: "lav",
        objectKey: "cloud",
        averageScore: 58,
        attemptsCount: 4,
        completionRate: 0.5,
      },
      {
        categoryKey: "problem-solving",
        categoryName: "Problem Solving",
        colorToken: "lime",
        objectKey: "puzzle",
        averageScore: null,
        attemptsCount: 0,
        completionRate: 0,
      },
    ];

    expect(findWeakestCategory(metrics)?.categoryKey).toBe("difficult-customers");
    expect(findWeakestCategory([metrics[2]!])).toBeNull();
  });

  it("averages scores or returns null when empty", () => {
    expect(averageOrNull([])).toBeNull();
    expect(averageOrNull([80, 90, 85])).toBe(85);
  });

  it("validates real calendar dates", () => {
    expect(isValidCalendarDate("2026-12-24")).toBe(true);
    expect(isValidCalendarDate("2024-02-29")).toBe(true);
    expect(isValidCalendarDate("2026-02-29")).toBe(false);
    expect(isValidCalendarDate("2026-02-30")).toBe(false);
    expect(isValidCalendarDate("2026-04-31")).toBe(false);
    expect(isValidCalendarDate("2026-13-01")).toBe(false);
    expect(isValidCalendarDate("not-a-date")).toBe(false);
  });

  it("normalizes attempt scores into percentages", () => {
    expect(attemptScorePct(18, 20)).toBe(90);
    expect(attemptScorePct(85, 0)).toBe(85);
    expect(attemptScorePct(120, 0)).toBe(100);
    expect(attemptScorePct(-5, 20)).toBe(0);
  });

  it("builds a 14-day IST activityTrend with no gaps and distinct active members", () => {
    const today = "2026-12-24";
    const trend = buildActivityTrend(
      [
        // 2026-12-10T18:30:00Z is 2026-12-11 00:00:00 IST (the oldest day in the 14-day window)
        { userId: "u-1", createdAt: "2026-12-10T18:30:00.000Z" },
        // Before the 14-day window in IST (2026-12-10 23:59:59 IST) -> ignored
        { userId: "u-1", createdAt: "2026-12-10T18:29:59.000Z" },
        // Duplicate user on today across activity + xp events -> counts once
        { userId: "u-2", createdAt: "2026-12-24T09:00:00+05:30" },
        { userId: "u-2", createdAt: "2026-12-24T12:00:00+05:30" },
      ],
      [
        { userId: "u-1", amount: 40, createdAt: "2026-12-10T19:00:00.000Z" },
        { userId: "u-2", amount: 30, createdAt: "2026-12-24T13:00:00+05:30" },
        { userId: "u-3", amount: 50, createdAt: "2026-12-24T15:00:00+05:30" },
      ],
      today,
      14,
    );

    expect(trend).toHaveLength(14);
    expect(trend[0]).toEqual({
      date: "2026-12-11",
      activeMembers: 1,
      xp: 40,
    });
    expect(trend[1]).toEqual({
      date: "2026-12-12",
      activeMembers: 0,
      xp: 0,
    });
    expect(trend[13]).toEqual({
      date: "2026-12-24",
      activeMembers: 2,
      xp: 80,
    });
  });

  it("converts UTC timestamps to Asia/Kolkata YYYY-MM-DD", () => {
    expect(toIstDateISO("2026-12-24T18:29:59.000Z")).toBe("2026-12-24");
    expect(toIstDateISO("2026-12-24T18:30:00.000Z")).toBe("2026-12-25");
  });

  it("evaluates assignment progress only for attempts finished at or after createdAt", () => {
    const assignment = {
      scenarioId: "sc-1",
      dueDate: "2026-12-23",
      createdAt: "2026-12-20T10:00:00+05:30",
    };

    const attempts = [
      // Before assignment createdAt -> ignored
      {
        userId: "u-prior",
        scenarioId: "sc-1",
        finishedAt: "2026-12-20T09:59:59+05:30",
        scorePct: 95,
      },
      // Late attempt (after dueDate, after createdAt) -> still counts as done; first finish & best score
      {
        userId: "u-late",
        scenarioId: "sc-1",
        finishedAt: "2026-12-24T11:00:00+05:30",
        scorePct: 72,
      },
      {
        userId: "u-late",
        scenarioId: "sc-1",
        finishedAt: "2026-12-24T16:00:00+05:30",
        scorePct: 90,
      },
    ];

    expect(
      evaluateMemberAssignment(assignment, "u-prior", attempts, "2026-12-24"),
    ).toEqual({
      status: "overdue",
      completedAt: null,
      bestScore: null,
    });

    expect(
      evaluateMemberAssignment(assignment, "u-late", attempts, "2026-12-24"),
    ).toEqual({
      status: "done",
      completedAt: "2026-12-24",
      bestScore: 90,
    });

    expect(
      evaluateMemberAssignment(
        { ...assignment, dueDate: "2026-12-24" },
        "u-prior",
        attempts,
        "2026-12-24",
      ),
    ).toEqual({
      status: "pending",
      completedAt: null,
      bestScore: null,
    });
  });

  it("evaluates and sorts team assignment members overdue -> pending -> done -> name", () => {
    const members = [
      { id: "u-z", name: "Zoya", avatarKey: "buddy-1" },
      { id: "u-b", name: "Bala", avatarKey: "buddy-2" },
      { id: "u-a", name: "Asha", avatarKey: "buddy-3" },
    ];
    const attempts = [
      {
        userId: "u-z",
        scenarioId: "sc-1",
        finishedAt: "2026-12-21T12:00:00+05:30",
        scorePct: 88,
      },
    ];

    const overdueRes = evaluateTeamAssignment(
      {
        scenarioId: "sc-1",
        dueDate: "2026-12-23",
        createdAt: "2026-12-20T09:00:00+05:30",
      },
      members,
      attempts,
      "2026-12-24",
    );
    expect(overdueRes.completedCount).toBe(1);
    expect(overdueRes.totalMembers).toBe(3);
    expect(overdueRes.isOverdue).toBe(true);
    expect(overdueRes.isFullyCompleted).toBe(false);
    expect(overdueRes.members.map((m) => `${m.name}:${m.status}`)).toEqual([
      "Asha:overdue",
      "Bala:overdue",
      "Zoya:done",
    ]);

    const pendingRes = evaluateTeamAssignment(
      {
        scenarioId: "sc-1",
        dueDate: "2026-12-25",
        createdAt: "2026-12-20T09:00:00+05:30",
      },
      members,
      attempts,
      "2026-12-24",
    );
    expect(pendingRes.isOverdue).toBe(false);
    expect(pendingRes.members.map((m) => `${m.name}:${m.status}`)).toEqual([
      "Asha:pending",
      "Bala:pending",
      "Zoya:done",
    ]);
  });
});

describe("plainTitle", () => {
  it("removes headline brackets and leaves other text alone", () => {
    expect(plainTitle("The [delayed] birthday parcel")).toBe("The delayed birthday parcel");
    expect(plainTitle("Refund (late)")).toBe("Refund (late)");
  });
});
