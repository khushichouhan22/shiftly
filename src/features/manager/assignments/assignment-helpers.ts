import { addDays, daysBetween } from "@/lib/gamification";
import type {
  ManagerAssignmentDetail,
  ManagerScenarioOption,
} from "@/lib/manager";

export type AssignmentFilter = "all" | "open" | "overdue" | "complete";
export type AssignmentBucket = "open" | "overdue" | "complete";
export type AssignmentSortKey = "dueDate" | "scenario" | "progress";
export type SortDirection = "asc" | "desc";

export function getAssignmentBucket(
  assignment: Pick<
    ManagerAssignmentDetail,
    "completedCount" | "totalMembers" | "isOverdue"
  >,
): AssignmentBucket {
  if (
    assignment.totalMembers > 0 &&
    assignment.completedCount >= assignment.totalMembers
  ) {
    return "complete";
  }
  if (assignment.isOverdue) {
    return "overdue";
  }
  return "open";
}

export function countAssignmentBuckets(
  assignments: readonly ManagerAssignmentDetail[],
): Record<AssignmentFilter, number> {
  const counts: Record<AssignmentFilter, number> = {
    all: assignments.length,
    open: 0,
    overdue: 0,
    complete: 0,
  };
  for (const item of assignments) {
    counts[getAssignmentBucket(item)] += 1;
  }
  return counts;
}

export function filterAssignments(
  assignments: readonly ManagerAssignmentDetail[],
  filter: AssignmentFilter,
): ManagerAssignmentDetail[] {
  if (filter === "all") return [...assignments];
  return assignments.filter((item) => getAssignmentBucket(item) === filter);
}

export function assignmentProgressRatio(
  assignment: Pick<ManagerAssignmentDetail, "completedCount" | "totalMembers">,
): number {
  if (assignment.totalMembers <= 0) return 0;
  return Math.min(1, Math.max(0, assignment.completedCount / assignment.totalMembers));
}

export function sortAssignments(
  assignments: readonly ManagerAssignmentDetail[],
  sortKey: AssignmentSortKey,
  direction: SortDirection,
): ManagerAssignmentDetail[] {
  const factor = direction === "asc" ? 1 : -1;
  return [...assignments].sort((a, b) => {
    if (sortKey === "scenario") {
      return a.scenarioTitle.localeCompare(b.scenarioTitle) * factor;
    }
    if (sortKey === "progress") {
      const diff = assignmentProgressRatio(a) - assignmentProgressRatio(b);
      if (diff !== 0) return diff * factor;
      return a.dueDate.localeCompare(b.dueDate) * factor;
    }
    const dateDiff = a.dueDate.localeCompare(b.dueDate);
    if (dateDiff !== 0) return dateDiff * factor;
    return a.scenarioTitle.localeCompare(b.scenarioTitle) * factor;
  });
}

/**
 * Plain-English relative due wording comparing `dueIso` to `todayIso` (YYYY-MM-DD).
 * Positive days -> "today", "in 1 day", "in N days".
 * Past due -> "1 day late", "N days late".
 */
export function formatDueRelative(dueIso: string, todayIso: string): string {
  const diff = daysBetween(todayIso.slice(0, 10), dueIso.slice(0, 10));
  if (Number.isNaN(diff)) return dueIso;
  if (diff === 0) return "today";
  if (diff === 1) return "in 1 day";
  if (diff > 1) return `in ${diff} days`;
  const late = Math.abs(diff);
  return late === 1 ? "1 day late" : `${late} days late`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Formats an ISO YYYY-MM-DD date as e.g. "10 Dec 2026" without timezone drift. */
export function formatShortDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTHS[monthIdx];
  if (!month || day < 1 || day > 31) return iso;
  return `${day} ${month} ${year}`;
}

/** Formats an ISO YYYY-MM-DD date compactly as "18 Dec" (with year if different from referenceIso). */
export function formatCompactDate(iso: string, referenceIso?: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTHS[monthIdx];
  if (!month || day < 1 || day > 31) return iso;
  const refYear = referenceIso ? Number(referenceIso.slice(0, 4)) : year;
  if (!Number.isNaN(refYear) && year !== refYear) {
    return `${day} ${month} ${year}`;
  }
  return `${day} ${month}`;
}

export interface ScenarioCategoryGroup {
  readonly categoryName: string;
  readonly items: readonly ManagerScenarioOption[];
}

export function groupScenariosByCategory(
  scenarios: readonly ManagerScenarioOption[],
): ScenarioCategoryGroup[] {
  const map = new Map<string, ManagerScenarioOption[]>();
  for (const s of scenarios) {
    const existing = map.get(s.categoryName);
    if (existing) {
      existing.push(s);
    } else {
      map.set(s.categoryName, [s]);
    }
  }
  return Array.from(map.entries()).map(([categoryName, items]) => ({
    categoryName,
    items: [...items].sort((a, b) => a.level - b.level || a.title.localeCompare(b.title)),
  }));
}

export function computeDueDateOffset(todayIso: string, offsetDays: number): string {
  return addDays(todayIso, offsetDays);
}
