import { describe, expect, it } from "vitest";
import type { ManagerAssignmentDetail, ManagerScenarioOption } from "@/lib/manager";
import {
  assignmentProgressRatio,
  computeDueDateOffset,
  countAssignmentBuckets,
  filterAssignments,
  formatCompactDate,
  formatDueRelative,
  formatShortDate,
  getAssignmentBucket,
  groupScenariosByCategory,
  sortAssignments,
} from "./assignment-helpers";

function makeAssignment(
  overrides: Partial<ManagerAssignmentDetail> = {},
): ManagerAssignmentDetail {
  return {
    id: "a-1",
    scenarioId: "sc-1",
    scenarioTitle: "Angry Caller",
    categoryKey: "difficult-customers",
    categoryName: "Difficult Customers",
    dueDate: "2026-12-10",
    assignedAt: "2026-12-01",
    level: 2,
    isOverdue: false,
    completedCount: 1,
    totalMembers: 4,
    members: [],
    ...overrides,
  };
}

describe("assignment-helpers", () => {
  describe("formatDueRelative", () => {
    it("formats today, future days, and late days in plain English", () => {
      expect(formatDueRelative("2026-12-10", "2026-12-10")).toBe("today");
      expect(formatDueRelative("2026-12-11", "2026-12-10")).toBe("in 1 day");
      expect(formatDueRelative("2026-12-13", "2026-12-10")).toBe("in 3 days");
      expect(formatDueRelative("2026-12-09", "2026-12-10")).toBe("1 day late");
      expect(formatDueRelative("2026-12-08", "2026-12-10")).toBe("2 days late");
    });
  });

  describe("formatShortDate and formatCompactDate", () => {
    it("formats YYYY-MM-DD cleanly without timezone shift", () => {
      expect(formatShortDate("2026-12-10")).toBe("10 Dec 2026");
      expect(formatShortDate("2026-01-05T12:00:00Z")).toBe("5 Jan 2026");
      expect(formatShortDate("not-a-date")).toBe("not-a-date");
      expect(formatCompactDate("2026-12-18", "2026-12-24")).toBe("18 Dec");
      expect(formatCompactDate("2025-12-18", "2026-12-24")).toBe("18 Dec 2025");
    });
  });

  describe("buckets, counts, and filtering", () => {
    const openItem = makeAssignment({ id: "open", completedCount: 2, totalMembers: 4, isOverdue: false });
    const overdueItem = makeAssignment({ id: "late", completedCount: 1, totalMembers: 4, isOverdue: true });
    const completeItem = makeAssignment({ id: "done", completedCount: 4, totalMembers: 4, isOverdue: true });
    const zeroTeamItem = makeAssignment({ id: "empty", completedCount: 0, totalMembers: 0, isOverdue: false });

    it("classifies complete only when totalMembers > 0 and all members finished", () => {
      expect(getAssignmentBucket(openItem)).toBe("open");
      expect(getAssignmentBucket(overdueItem)).toBe("overdue");
      expect(getAssignmentBucket(completeItem)).toBe("complete");
      expect(getAssignmentBucket(zeroTeamItem)).toBe("open");
    });

    it("counts and filters each bucket", () => {
      const list = [openItem, overdueItem, completeItem];
      expect(countAssignmentBuckets(list)).toEqual({
        all: 3,
        open: 1,
        overdue: 1,
        complete: 1,
      });

      expect(filterAssignments(list, "all").map((a) => a.id)).toEqual(["open", "late", "done"]);
      expect(filterAssignments(list, "open").map((a) => a.id)).toEqual(["open"]);
      expect(filterAssignments(list, "overdue").map((a) => a.id)).toEqual(["late"]);
      expect(filterAssignments(list, "complete").map((a) => a.id)).toEqual(["done"]);
    });
  });

  describe("sorting and progress", () => {
    it("guards against zero totalMembers in progress ratio", () => {
      expect(assignmentProgressRatio(makeAssignment({ completedCount: 0, totalMembers: 0 }))).toBe(0);
      expect(assignmentProgressRatio(makeAssignment({ completedCount: 3, totalMembers: 4 }))).toBe(0.75);
    });

    it("sorts by dueDate, scenario, and progress", () => {
      const a = makeAssignment({ id: "a", scenarioTitle: "Zebra", dueDate: "2026-12-05", completedCount: 1, totalMembers: 4 });
      const b = makeAssignment({ id: "b", scenarioTitle: "Alpha", dueDate: "2026-12-10", completedCount: 3, totalMembers: 4 });

      expect(sortAssignments([b, a], "dueDate", "asc").map((x) => x.id)).toEqual(["a", "b"]);
      expect(sortAssignments([a, b], "scenario", "asc").map((x) => x.id)).toEqual(["b", "a"]);
      expect(sortAssignments([a, b], "progress", "desc").map((x) => x.id)).toEqual(["b", "a"]);
    });
  });

  describe("groupScenariosByCategory and date offset", () => {
    it("groups scenarios by category and sorts by level", () => {
      const options: ManagerScenarioOption[] = [
        { id: "s2", title: "Refund Delay", categoryName: "Handling Complaints", level: 2 },
        { id: "s1", title: "Broken Item", categoryName: "Handling Complaints", level: 1 },
        { id: "s3", title: "Order Status", categoryName: "Customer Queries", level: 1 },
      ];
      const groups = groupScenariosByCategory(options);
      expect(groups).toHaveLength(2);
      expect(groups[0]?.categoryName).toBe("Handling Complaints");
      expect(groups[0]?.items.map((i) => i.id)).toEqual(["s1", "s2"]);
    });

    it("computes quick due dates in ISO format", () => {
      expect(computeDueDateOffset("2026-12-24", 3)).toBe("2026-12-27");
      expect(computeDueDateOffset("2026-12-24", 7)).toBe("2026-12-31");
      expect(computeDueDateOffset("2026-12-24", 14)).toBe("2027-01-07");
    });
  });
});
