import type {
  ManagerBossChat,
  ManagerMemberCategoryRow,
} from "@/lib/manager";
import type { CategoryKey } from "@/lib/types";

export function categoryCompletionPct(
  completedLevels: number,
  totalLevels: number,
): number {
  if (totalLevels <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completedLevels / totalLevels) * 100)));
}

export function findWeakestMemberCategoryKey(
  categories: readonly ManagerMemberCategoryRow[],
): CategoryKey | null {
  const scored = categories.filter((cat) => cat.averageScore !== null);
  if (scored.length < 2) return null;

  let weakest = scored[0]!;
  for (const cat of scored) {
    if ((cat.averageScore ?? 101) < (weakest.averageScore ?? 101)) {
      weakest = cat;
    }
  }
  return weakest.categoryKey;
}

export function formatActivityStatus(
  inactive: boolean,
  daysSinceActive: number | null,
): string {
  if (daysSinceActive === null) return "Not active yet";
  if (daysSinceActive === 0) return "Active today";
  if (daysSinceActive === 1) return inactive ? "Inactive (1 day ago)" : "Active yesterday";
  return inactive
    ? `Inactive (${daysSinceActive} days ago)`
    : `Active ${daysSinceActive} days ago`;
}

export function formatBossChatStatus(status: ManagerBossChat["status"]): {
  label: string;
  pillClass: string;
} {
  switch (status) {
    case "won":
      return { label: "Won", pillClass: "bg-lime text-ink" };
    case "lost":
      return { label: "Lost", pillClass: "bg-peach text-ink" };
    case "ended":
      return { label: "Ended", pillClass: "bg-muted text-ink" };
    case "active":
      return { label: "In progress", pillClass: "bg-sky text-ink" };
  }
}

export function bossMoodTone(mood: number): {
  clamped: number;
  barClass: string;
  pillClass: string;
} {
  const clamped = Math.min(100, Math.max(0, Math.round(mood)));
  if (clamped < 34) {
    return { clamped, barClass: "bg-red", pillClass: "bg-peach text-ink" };
  }
  if (clamped < 67) {
    return { clamped, barClass: "bg-xp-gold", pillClass: "bg-muted text-ink" };
  }
  return { clamped, barClass: "bg-lime", pillClass: "bg-lime text-ink" };
}
