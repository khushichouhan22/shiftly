/**
 * Pure Manager Dashboard types and analytics helpers.
 * Shared by frontend screens and server loaders.
 */
import type {
  CategoryKey,
  ColorToken,
  HabitStage,
  HabitStatus,
  Role,
} from "./types";

export interface ManagerTeamSummary {
  readonly id: string;
  readonly name: string;
  readonly memberCount: number;
}

export interface ManagerCategoryMetric {
  readonly categoryKey: CategoryKey;
  readonly categoryName: string;
  readonly colorToken: ColorToken;
  readonly objectKey: string;
  readonly averageScore: number | null;
  readonly attemptsCount: number;
  readonly completionRate: number;
}

export interface ManagerMemberSummary {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly avatarKey: string;
  readonly level: number;
  readonly xp: number;
  readonly weeklyXp: number;
  readonly currentStreak: number;
  readonly bestStreak: number;
  readonly lastActiveDate: string | null;
  readonly daysSinceActive: number | null;
  readonly inactive: boolean;
  readonly scenariosCompleted: number;
  readonly averageScore: number | null;
  readonly bossWins: number;
  readonly activeHabitsCount: number;
  readonly solidHabitsCount: number;
  readonly slippingHabitsCount: number;
}

export interface ManagerAssignmentSummary {
  readonly id: string;
  readonly scenarioId: string;
  readonly scenarioTitle: string;
  readonly categoryKey: CategoryKey;
  readonly categoryName: string;
  readonly dueDate: string;
  readonly isOverdue: boolean;
  readonly completedCount: number;
  readonly totalMembers: number;
}

export interface ManagerScenarioOption {
  readonly id: string;
  readonly title: string;
  readonly categoryName: string;
  readonly level: number;
}

export interface ManagerKpis {
  readonly memberCount: number;
  readonly activeLast3Days: number;
  readonly inactiveCount: number;
  readonly averageScore: number | null;
  readonly weeklyTeamXp: number;
  readonly habitConsistencyPct: number;
  readonly assignmentCompletionPct: number;
}

export interface ManagerDashboardData {
  readonly viewerRole: Extract<Role, "manager" | "admin">;
  readonly viewerName: string;
  readonly teams: readonly ManagerTeamSummary[];
  readonly activeTeam: ManagerTeamSummary;
  readonly kpis: ManagerKpis;
  readonly categoryMetrics: readonly ManagerCategoryMetric[];
  readonly weakestCategory: ManagerCategoryMetric | null;
  readonly members: readonly ManagerMemberSummary[];
  readonly assignments: readonly ManagerAssignmentSummary[];
  readonly scenarios: readonly ManagerScenarioOption[];
  /** Last 14 days, oldest first. */
  readonly activityTrend: readonly ManagerActivityDay[];
}

export interface ManagerMemberCategoryRow {
  readonly categoryKey: CategoryKey;
  readonly categoryName: string;
  readonly colorToken: ColorToken;
  readonly averageScore: number | null;
  readonly completedLevels: number;
  readonly totalLevels: number;
}

export interface ManagerMemberAttemptRow {
  readonly id: string;
  readonly scenarioTitle: string;
  readonly categoryName: string;
  readonly score: number;
  readonly stars: number;
  readonly xpEarned: number;
  readonly completedAt: string;
}

export interface ManagerMemberHabitRow {
  readonly key: string;
  readonly title: string;
  readonly stage: HabitStage;
  readonly status: HabitStatus;
  readonly currentStreak: number;
  readonly consistency: number;
}

export interface ManagerMemberAssignmentRow {
  readonly id: string;
  readonly scenarioTitle: string;
  readonly categoryName: string;
  readonly dueDate: string;
  readonly completed: boolean;
  readonly isOverdue: boolean;
}

export interface ManagerMemberDetailData {
  readonly teamId: string;
  readonly teamName: string;
  readonly member: ManagerMemberSummary;
  readonly categoryScores: readonly ManagerMemberCategoryRow[];
  readonly recentAttempts: readonly ManagerMemberAttemptRow[];
  readonly habits: readonly ManagerMemberHabitRow[];
  readonly assignments: readonly ManagerMemberAssignmentRow[];
  /** Latest 10 saved boss chats, newest first. */
  readonly bossChats: readonly ManagerBossChat[];
}

export const INACTIVE_DAYS_THRESHOLD = 3;

/** Days elapsed between an ISO YYYY-MM-DD date and todayIso (clamped >= 0). */
export function daysSinceIso(
  lastActiveIso: string | null,
  todayIso: string,
): number | null {
  if (!lastActiveIso) return null;
  const a = new Date(`${lastActiveIso.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${todayIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function isInactiveMember(
  daysSinceActive: number | null,
  threshold = INACTIVE_DAYS_THRESHOLD,
): boolean {
  return daysSinceActive === null || daysSinceActive >= threshold;
}

/** Finds the category with the lowest average score (among categories with attempts). */
export function findWeakestCategory(
  metrics: readonly ManagerCategoryMetric[],
): ManagerCategoryMetric | null {
  const scored = metrics.filter((m) => m.averageScore !== null);
  if (scored.length === 0) return null;
  return [...scored].sort(
    (a, b) => (a.averageScore ?? 100) - (b.averageScore ?? 100),
  )[0] ?? null;
}

export function averageOrNull(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const total = values.reduce((sum, v) => sum + v, 0);
  return Math.round(total / values.length);
}

/* ---------- Desktop panel contract (feat/manager-desktop) ---------- */

/** One day of the dashboard activity chart. Oldest day first, 14 entries, no gaps. */
export interface ManagerActivityDay {
  /** ISO YYYY-MM-DD (Asia/Kolkata day). */
  readonly date: string;
  readonly activeMembers: number;
  readonly xp: number;
}

export type ManagerAssignmentStatus = "done" | "pending" | "overdue";

/** One employee's progress on one assignment. */
export interface ManagerAssignmentMemberRow {
  readonly id: string;
  readonly name: string;
  readonly avatarKey: string;
  readonly status: ManagerAssignmentStatus;
  /** ISO YYYY-MM-DD of the first finish after the scenario was assigned, or null. */
  readonly completedAt: string | null;
  /** Best score (0-100) since the scenario was assigned, or null. */
  readonly bestScore: number | null;
}

export interface ManagerAssignmentDetail extends ManagerAssignmentSummary {
  /** ISO YYYY-MM-DD. */
  readonly assignedAt: string;
  readonly level: number;
  readonly members: readonly ManagerAssignmentMemberRow[];
}

export interface ManagerAssignmentsData {
  readonly viewerRole: Extract<Role, "manager" | "admin">;
  readonly teams: readonly ManagerTeamSummary[];
  readonly activeTeam: ManagerTeamSummary;
  readonly assignments: readonly ManagerAssignmentDetail[];
  readonly scenarios: readonly ManagerScenarioOption[];
}

export interface ManagerBossChatTurn {
  readonly id: string;
  readonly employeeMessage: string;
  readonly customerReply: string;
  /** 0-100 */
  readonly moodAfter: number;
  readonly feedback: string;
  /** Each 0-10. */
  readonly scores: {
    readonly empathy: number;
    readonly ownership: number;
    readonly clarity: number;
    readonly solution: number;
    readonly tone: number;
  };
}

/** A saved AI boss conversation. Newest first in lists. */
export interface ManagerBossChat {
  readonly id: string;
  readonly personaName: string;
  readonly categoryName: string;
  /** "ended" = finished without a win/lose verdict (FALLBACK in the DB). */
  readonly status: "active" | "won" | "lost" | "ended";
  readonly stars: number | null;
  readonly xpEarned: number | null;
  /** ISO YYYY-MM-DD */
  readonly startedAt: string;
  readonly turns: readonly ManagerBossChatTurn[];
}
