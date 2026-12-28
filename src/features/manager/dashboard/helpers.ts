import type {
  ManagerAssignmentSummary,
  ManagerMemberSummary,
} from "@/lib/manager";

export type RosterFilter = "all" | "attention" | "active";

export type SortKey =
  | "member"
  | "level"
  | "weeklyXp"
  | "averageScore"
  | "streak"
  | "habits"
  | "lastActive"
  | "status";

export type SortDirection = "asc" | "desc";

export interface SortState {
  readonly key: SortKey;
  readonly dir: SortDirection;
}

const MONTH_DAY_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function parseIsoUtcMs(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  return Number.isNaN(ms) ? null : ms;
}

export function memberNeedsAttention(member: ManagerMemberSummary): boolean {
  return member.inactive || member.slippingHabitsCount > 0;
}

export function filterMembers(
  members: readonly ManagerMemberSummary[],
  filter: RosterFilter,
  search: string,
): ManagerMemberSummary[] {
  const query = search.trim().toLowerCase();
  return members.filter((m) => {
    if (filter === "attention" && !memberNeedsAttention(m)) {
      return false;
    }
    if (filter === "active" && m.inactive) {
      return false;
    }
    if (query) {
      return (
        m.name.toLowerCase().includes(query) ||
        m.email.toLowerCase().includes(query)
      );
    }
    return true;
  });
}

function statusRank(member: ManagerMemberSummary): number {
  if (member.inactive) return 0;
  if (member.slippingHabitsCount > 0) return 1;
  return 2;
}

function compareNullableNumber(
  a: number | null,
  b: number | null,
  dir: SortDirection,
): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === "asc" ? a - b : b - a;
}

export function sortMembers(
  members: readonly ManagerMemberSummary[],
  sort: SortState | null,
): ManagerMemberSummary[] {
  const list = [...members];

  if (!sort) {
    return list.sort((a, b) => {
      const rankDiff = statusRank(a) - statusRank(b);
      if (rankDiff !== 0) return rankDiff;

      const slipDiff = b.slippingHabitsCount - a.slippingHabitsCount;
      if (slipDiff !== 0) return slipDiff;

      if (a.inactive && b.inactive) {
        if (a.daysSinceActive === null && b.daysSinceActive !== null) return -1;
        if (a.daysSinceActive !== null && b.daysSinceActive === null) return 1;
        if (a.daysSinceActive !== null && b.daysSinceActive !== null) {
          const daysDiff = b.daysSinceActive - a.daysSinceActive;
          if (daysDiff !== 0) return daysDiff;
        }
      }

      return a.name.localeCompare(b.name);
    });
  }

  const { key, dir } = sort;
  const factor = dir === "asc" ? 1 : -1;

  return list.sort((a, b) => {
    let diff = 0;

    switch (key) {
      case "member":
        diff = a.name.localeCompare(b.name) * factor;
        break;
      case "level":
        diff = (a.level - b.level) * factor;
        if (diff === 0) diff = (a.xp - b.xp) * factor;
        break;
      case "weeklyXp":
        diff = (a.weeklyXp - b.weeklyXp) * factor;
        break;
      case "averageScore":
        diff = compareNullableNumber(a.averageScore, b.averageScore, dir);
        break;
      case "streak":
        diff = (a.currentStreak - b.currentStreak) * factor;
        break;
      case "habits":
        diff = (a.slippingHabitsCount - b.slippingHabitsCount) * factor;
        if (diff === 0) diff = (a.activeHabitsCount - b.activeHabitsCount) * factor;
        break;
      case "lastActive": {
        // Smaller daysSinceActive = more recently active = "desc" puts most recent first.
        const recencyDir: SortDirection = dir === "desc" ? "asc" : "desc";
        diff = compareNullableNumber(a.daysSinceActive, b.daysSinceActive, recencyDir);
        break;
      }
      case "status":
        diff = (statusRank(a) - statusRank(b)) * factor;
        break;
    }

    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

export function nextSortState(
  current: SortState | null,
  key: SortKey,
): SortState {
  if (current && current.key === key) {
    return {
      key,
      dir: current.dir === "asc" ? "desc" : "asc",
    };
  }
  const initialDir: SortDirection =
    key === "member" || key === "status" ? "asc" : "desc";
  return { key, dir: initialDir };
}

export function formatLastActiveWords(daysSinceActive: number | null): string {
  if (daysSinceActive === null) return "Never";
  if (daysSinceActive === 0) return "Today";
  if (daysSinceActive === 1) return "Yesterday";
  return `${daysSinceActive} days ago`;
}

export function attentionReason(member: ManagerMemberSummary): string {
  const parts: string[] = [];
  if (member.inactive) {
    if (member.daysSinceActive === null) {
      parts.push("Not active yet");
    } else if (member.daysSinceActive === 1) {
      parts.push("1 day inactive");
    } else {
      parts.push(`${member.daysSinceActive} days inactive`);
    }
  }
  if (member.slippingHabitsCount > 0) {
    parts.push(
      member.slippingHabitsCount === 1
        ? "1 slipping habit"
        : `${member.slippingHabitsCount} slipping habits`,
    );
  }
  return parts.length > 0 ? parts.join(", ") : "On track";
}

export function formatShortDay(isoDate: string): string {
  const ms = parseIsoUtcMs(isoDate);
  if (ms === null) return isoDate;
  return MONTH_DAY_FORMAT.format(new Date(ms));
}

export function formatChartDayNumber(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  return String(Number(match[3]));
}

export function formatChartAxisLabel(
  trend: readonly { readonly date: string }[],
  index: number,
  todayIso: string,
): string {
  const day = trend[index];
  if (!day) return "";
  if (day.date === todayIso) return "Today";

  if (index === 0) {
    return formatShortDay(day.date);
  }

  const todayIdx = trend.findIndex((d) => d.date === todayIso);
  if (trend.length <= 6) {
    return formatChartDayNumber(day.date);
  }

  // Space out ticks for 14-day view and leave breathing room before "Today".
  if (todayIdx !== -1 && Math.abs(index - todayIdx) <= 1) {
    return "";
  }
  if (index % 3 !== 0) {
    return "";
  }

  const prevMonth = trend[index - 1]?.date.slice(0, 7);
  const currMonth = day.date.slice(0, 7);
  return prevMonth && currMonth !== prevMonth
    ? formatShortDay(day.date)
    : formatChartDayNumber(day.date);
}

export function formatDueDateWords(
  dueIso: string,
  todayIso: string,
): { readonly label: string; readonly isOverdue: boolean } {
  const dueMs = parseIsoUtcMs(dueIso);
  const todayMs = parseIsoUtcMs(todayIso);
  if (dueMs === null || todayMs === null) {
    return { label: `Due ${dueIso}`, isOverdue: false };
  }

  const diffDays = Math.round((dueMs - todayMs) / 86_400_000);
  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      label:
        overdueDays === 1
          ? "Overdue by 1 day"
          : `Overdue by ${overdueDays} days`,
      isOverdue: true,
    };
  }
  if (diffDays === 0) return { label: "Due today", isOverdue: false };
  if (diffDays === 1) return { label: "Due tomorrow", isOverdue: false };
  if (diffDays <= 7) return { label: `Due in ${diffDays} days`, isOverdue: false };
  return { label: `Due ${formatShortDay(dueIso)}`, isOverdue: false };
}

export function getOpenAssignmentsDue(
  assignments: readonly ManagerAssignmentSummary[],
  limit = 4,
): ManagerAssignmentSummary[] {
  return [...assignments]
    .filter((a) => a.totalMembers > 0 && a.completedCount < a.totalMembers)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, limit);
}
