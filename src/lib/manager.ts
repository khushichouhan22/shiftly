/**
 * Pure Manager Dashboard types and analytics helpers.
 * Shared by frontend screens and server loaders.
 */
import { addDays } from "./gamification";
import { todayISO } from "./time";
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

/* ---------- Pure manager analytics helpers ---------- */

export interface ActivityTrendEventInput {
  readonly userId: string;
  readonly createdAt: Date | string;
}

export interface XpTrendEventInput {
  readonly userId: string;
  readonly amount: number;
  readonly createdAt: Date | string;
}

export interface AssignmentEvalInput {
  readonly scenarioId: string;
  /** ISO YYYY-MM-DD */
  readonly dueDate: string;
  readonly createdAt: Date | string;
}

export interface AssignmentAttemptInput {
  readonly userId: string;
  readonly scenarioId: string;
  readonly finishedAt: Date | string | null;
  readonly scorePct: number;
}

export interface AssignmentMemberInput {
  readonly id: string;
  readonly name: string;
  readonly avatarKey: string;
}

export interface MemberAssignmentProgress {
  readonly status: ManagerAssignmentStatus;
  readonly completedAt: string | null;
  readonly bestScore: number | null;
}

export interface TeamAssignmentProgress {
  readonly completedCount: number;
  readonly totalMembers: number;
  readonly isOverdue: boolean;
  readonly isFullyCompleted: boolean;
  readonly members: readonly ManagerAssignmentMemberRow[];
}

/** Converts a Date or ISO timestamp into an Asia/Kolkata YYYY-MM-DD day string. */
export function toIstDateISO(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) {
    throw new Error("Invalid date");
  }
  return todayISO(d);
}

/** Checks that a YYYY-MM-DD string represents a real calendar date. */
export function isValidCalendarDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Normalizes a scenario attempt score into a 0-100 percentage. */
export function attemptScorePct(rawScore: number, maxPoints: number): number {
  if (maxPoints > 0 && rawScore <= maxPoints) {
    return Math.min(100, Math.max(0, Math.round((rawScore / maxPoints) * 100)));
  }
  return Math.min(100, Math.max(0, rawScore));
}

/** Groups activity and XP events into the trailing N Asia/Kolkata days, oldest first, no gaps. */
export function buildActivityTrend(
  activityEvents: readonly ActivityTrendEventInput[],
  xpEvents: readonly XpTrendEventInput[],
  todayIso: string,
  days = 14,
): ManagerActivityDay[] {
  const dates: string[] = [];
  const activeByDate = new Map<string, Set<string>>();
  const xpByDate = new Map<string, number>();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDays(todayIso, -offset);
    dates.push(date);
    activeByDate.set(date, new Set<string>());
    xpByDate.set(date, 0);
  }

  for (const ev of activityEvents) {
    const date = toIstDateISO(ev.createdAt);
    const set = activeByDate.get(date);
    if (set) {
      set.add(ev.userId);
    }
  }

  for (const ev of xpEvents) {
    const date = toIstDateISO(ev.createdAt);
    const set = activeByDate.get(date);
    if (set) {
      set.add(ev.userId);
      xpByDate.set(date, (xpByDate.get(date) ?? 0) + ev.amount);
    }
  }

  return dates.map((date) => ({
    date,
    activeMembers: activeByDate.get(date)?.size ?? 0,
    xp: xpByDate.get(date) ?? 0,
  }));
}

const ASSIGNMENT_STATUS_ORDER: Record<ManagerAssignmentStatus, number> = {
  overdue: 0,
  pending: 1,
  done: 2,
};

/** Evaluates one employee's progress on a single assignment (attempts count only when finishedAt >= createdAt). */
export function evaluateMemberAssignment(
  assignment: AssignmentEvalInput,
  memberId: string,
  attempts: readonly AssignmentAttemptInput[],
  todayIso: string,
): MemberAssignmentProgress {
  const assignedAtMs = new Date(assignment.createdAt).getTime();
  let firstFinishMs = Infinity;
  let firstFinishDate: Date | null = null;
  let bestScore: number | null = null;

  for (const att of attempts) {
    if (att.userId !== memberId || att.scenarioId !== assignment.scenarioId) {
      continue;
    }
    if (!att.finishedAt) continue;
    const finishDate =
      typeof att.finishedAt === "string"
        ? new Date(att.finishedAt)
        : att.finishedAt;
    const finishMs = finishDate.getTime();
    if (Number.isNaN(finishMs) || finishMs < assignedAtMs) {
      continue;
    }
    if (finishMs < firstFinishMs) {
      firstFinishMs = finishMs;
      firstFinishDate = finishDate;
    }
    bestScore =
      bestScore === null ? att.scorePct : Math.max(bestScore, att.scorePct);
  }

  if (firstFinishDate !== null) {
    return {
      status: "done",
      completedAt: toIstDateISO(firstFinishDate),
      bestScore,
    };
  }

  return {
    status: assignment.dueDate < todayIso ? "overdue" : "pending",
    completedAt: null,
    bestScore: null,
  };
}

/** Evaluates team-wide progress on one assignment, sorting members overdue -> pending -> done, then name. */
export function evaluateTeamAssignment(
  assignment: AssignmentEvalInput,
  members: readonly AssignmentMemberInput[],
  attempts: readonly AssignmentAttemptInput[],
  todayIso: string,
): TeamAssignmentProgress {
  const rows: ManagerAssignmentMemberRow[] = members.map((m) => {
    const progress = evaluateMemberAssignment(
      assignment,
      m.id,
      attempts,
      todayIso,
    );
    return {
      id: m.id,
      name: m.name,
      avatarKey: m.avatarKey,
      status: progress.status,
      completedAt: progress.completedAt,
      bestScore: progress.bestScore,
    };
  });

  rows.sort((a, b) => {
    const statusDiff =
      ASSIGNMENT_STATUS_ORDER[a.status] - ASSIGNMENT_STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    return a.name.localeCompare(b.name);
  });

  const completedCount = rows.filter((r) => r.status === "done").length;
  const totalMembers = rows.length;
  const isOverdue = rows.some((r) => r.status === "overdue");
  const isFullyCompleted = totalMembers > 0 && completedCount === totalMembers;

  return {
    completedCount,
    totalMembers,
    isOverdue,
    isFullyCompleted,
    members: rows,
  };
}

/** Scenario titles mark a highlighted word as "[word]" for headlines. Tables show plain text. */
export function plainTitle(title: string): string {
  return title.replace(/[[\]]/g, "");
}
