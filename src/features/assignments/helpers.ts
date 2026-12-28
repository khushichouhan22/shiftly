import type { GameObjectName } from "@/components/ui";
import type { MyAssignment, MyAssignmentStatus } from "@/lib/assignments";
import { daysBetween } from "@/lib/gamification";
import type { CategoryKey } from "@/lib/types";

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

export interface CategoryVisual {
  readonly tileClass: string;
  readonly object: GameObjectName;
}

const CATEGORY_VISUALS: Record<CategoryKey, CategoryVisual> = {
  "handling-complaints": { tileClass: "bg-peach", object: "megaphone" },
  "customer-queries": { tileClass: "bg-sky", object: "bubble" },
  "difficult-customers": { tileClass: "bg-lav", object: "cloud" },
  "problem-solving": { tileClass: "bg-lime", object: "puzzle" },
};

export function getCategoryVisual(categoryKey: CategoryKey): CategoryVisual {
  return CATEGORY_VISUALS[categoryKey] ?? { tileClass: "bg-muted", object: "target" };
}

/** Strips `[brackets]` for accessible labels and plain summaries. */
export function stripTitleBrackets(title: string): string {
  return title.replace(/\[([^\]]+)\]/g, "$1");
}

/** Formats YYYY-MM-DD as "26 Dec" (adds year if different from referenceIso). */
export function formatShortDate(iso: string, referenceIso?: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const year = Number(match[1]);
  const month = MONTHS[Number(match[2]) - 1];
  const day = Number(match[3]);
  if (!month || day < 1 || day > 31) return iso;
  const refYear = referenceIso ? Number(referenceIso.slice(0, 4)) : year;
  if (!Number.isNaN(refYear) && year !== refYear) {
    return `${day} ${month} ${year}`;
  }
  return `${day} ${month}`;
}

/**
 * Formats an assignment due date in friendly relative words:
 * "Due today", "Due in 1 day", "Due in 3 days", "1 day late", "2 days late".
 * Completed items past their due date show "Due <date>" instead of "late".
 */
export function formatAssignmentDue(
  dueDate: string,
  todayIso: string,
  status: MyAssignmentStatus,
): string {
  const diff = daysBetween(todayIso.slice(0, 10), dueDate.slice(0, 10));
  if (Number.isNaN(diff)) return dueDate;
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due in 1 day";
  if (diff > 1) return `Due in ${diff} days`;
  if (status === "done") return `Due ${formatShortDate(dueDate, todayIso)}`;
  const late = Math.abs(diff);
  return late === 1 ? "1 day late" : `${late} days late`;
}

export function lockedLevelHint(item: Pick<MyAssignment, "level">): string {
  return item.level > 1
    ? `Finish Level ${item.level - 1} first`
    : "Finish the earlier level first";
}

export interface PartitionedAssignments {
  readonly open: readonly MyAssignment[];
  readonly done: readonly MyAssignment[];
  readonly overdueCount: number;
  readonly todoCount: number;
}

export function partitionAssignments(
  items: readonly MyAssignment[],
): PartitionedAssignments {
  const open: MyAssignment[] = [];
  const done: MyAssignment[] = [];
  let overdueCount = 0;
  let todoCount = 0;

  for (const item of items) {
    if (item.status === "done") {
      done.push(item);
    } else {
      open.push(item);
      if (item.status === "overdue") overdueCount += 1;
      else todoCount += 1;
    }
  }

  return { open, done, overdueCount, todoCount };
}
