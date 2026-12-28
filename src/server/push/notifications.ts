import "server-only";

import { ME_ID, state as mockEmployeeState } from "@/data/mock/state";
import { addDays } from "@/lib/gamification";
import {
  evaluateMemberAssignment,
  plainTitle,
  toIstDateISO,
  type AssignmentAttemptInput,
} from "@/lib/manager";
import { todayISO } from "@/lib/time";
import { getMockScenario as getMockAdminScenario } from "@/server/admin/mock/content";
import { getMockUser } from "@/server/admin/mock/people";
import {
  getMockMemberTeamId,
  getMockScenario as getMockManagerScenario,
  getMockTeamAssignmentAttempts,
  listMockAssignmentsForTeam,
  sameMockTeamId,
} from "@/server/manager/mock";
import { getVapidConfig } from "./config";
import {
  sendPushToSubscriptions,
  type PushNotificationPayload,
  type PushSendResult,
} from "./send";
import {
  listAllMockSubscriptions,
  type StoredPushSubscription,
} from "./subscriptions";

export interface NotifyNewAssignmentInput {
  readonly assignmentId: string;
  readonly teamId: string;
  readonly scenarioId: string;
  readonly scenarioTitle?: string;
  readonly dueDate: string;
  readonly excludeUserId?: string;
}

export interface DailyDueAssignmentSummary {
  readonly title: string;
  readonly dueDate: string;
  readonly status: "overdue" | "pending";
}

export interface DailyReminderCheckInput {
  readonly today: string;
  readonly currentStreak: number;
  readonly lastActiveDate: string | null;
  readonly dueAssignments: readonly DailyDueAssignmentSummary[];
}

export interface DailyReminderResult extends PushSendResult {
  readonly usersEvaluated: number;
  readonly usersNotified: number;
}

function resolveMockScenarioTitle(scenarioId: string): string {
  const adminSc = getMockAdminScenario(scenarioId);
  if (adminSc) return plainTitle(adminSc.title);
  const mgrSc = getMockManagerScenario(scenarioId);
  if (mgrSc) return plainTitle(mgrSc.title);
  return "New training scenario";
}

function resolveMockUserContext(userId: string): {
  teamId: string | null;
  currentStreak: number;
  lastActiveDate: string | null;
} {
  const adminUser = getMockUser(userId);
  if (adminUser) {
    return {
      teamId: adminUser.teamId,
      currentStreak: adminUser.currentStreak,
      lastActiveDate: adminUser.lastActiveDate
        ? adminUser.lastActiveDate.slice(0, 10)
        : null,
    };
  }
  if (userId === ME_ID) {
    return {
      teamId: "team-support-a",
      currentStreak: mockEmployeeState.user.currentStreak,
      lastActiveDate: mockEmployeeState.user.lastActiveDate,
    };
  }
  return {
    teamId: getMockMemberTeamId(userId),
    currentStreak: 0,
    lastActiveDate: null,
  };
}

/**
 * Pure builder for a user's daily reminder notification.
 * Returns null if neither streak-at-risk nor due/overdue assignments apply.
 */
export function buildDailyReminderPayload(
  input: DailyReminderCheckInput,
): PushNotificationPayload | null {
  const yesterday = addDays(input.today, -1);
  const streakAtRisk =
    input.currentStreak > 0 && input.lastActiveDate === yesterday;

  const overdue = input.dueAssignments.filter((a) => a.status === "overdue");
  const dueToday = input.dueAssignments.filter(
    (a) => a.status === "pending" && a.dueDate === input.today,
  );
  const hasAssignments = overdue.length > 0 || dueToday.length > 0;

  if (!streakAtRisk && !hasAssignments) {
    return null;
  }

  if (streakAtRisk && hasAssignments) {
    const first = overdue[0] ?? dueToday[0]!;
    const firstTitle = plainTitle(first.title);
    return {
      title:
        overdue.length > 0
          ? `Overdue assignment & ${input.currentStreak}-day streak`
          : `Assignment due today & ${input.currentStreak}-day streak`,
      body: `Finish "${firstTitle}" today to keep your streak alive.`,
      url: "/assignments",
      tag: "daily-reminder",
    };
  }

  if (overdue.length > 0) {
    const firstTitle = plainTitle(overdue[0]!.title);
    return {
      title:
        overdue.length === 1
          ? "Assignment overdue"
          : `${overdue.length} assignments overdue`,
      body:
        overdue.length === 1
          ? `"${firstTitle}" was due ${overdue[0]!.dueDate}. Tap to catch up.`
          : `"${firstTitle}" and ${overdue.length - 1} more need your attention.`,
      url: "/assignments",
      tag: "daily-assignment-reminder",
    };
  }

  if (dueToday.length > 0) {
    const firstTitle = plainTitle(dueToday[0]!.title);
    return {
      title:
        dueToday.length === 1
          ? "Assignment due today"
          : `${dueToday.length} assignments due today`,
      body:
        dueToday.length === 1
          ? `"${firstTitle}" is due today. Tap to start.`
          : `"${firstTitle}" and ${dueToday.length - 1} more are due today.`,
      url: "/assignments",
      tag: "daily-assignment-reminder",
    };
  }

  return {
    title: `Keep your ${input.currentStreak}-day streak alive`,
    body: "Finish a quick scenario or game today before midnight.",
    url: "/",
    tag: "daily-streak-reminder",
  };
}

/**
 * Notifies subscribed team members when a manager creates a new assignment.
 * Safe to await inside actions: never throws.
 */
export async function notifyNewAssignment(
  input: NotifyNewAssignmentInput,
): Promise<PushSendResult> {
  if (!getVapidConfig()) {
    return { sent: 0, failed: 0, removed: 0, skipped: true };
  }

  try {
    let subscriptions: StoredPushSubscription[] = [];
    let cleanTitle = input.scenarioTitle ? plainTitle(input.scenarioTitle) : "";

    if (process.env.DATA_SOURCE !== "real") {
      if (!cleanTitle) {
        cleanTitle = resolveMockScenarioTitle(input.scenarioId);
      }
      subscriptions = listAllMockSubscriptions().filter((sub) => {
        if (input.excludeUserId && sub.userId === input.excludeUserId) {
          return false;
        }
        const ctx = resolveMockUserContext(sub.userId);
        return ctx.teamId !== null && sameMockTeamId(ctx.teamId, input.teamId);
      });
    } else {
      const { db } = await import("@/server/db");
      if (!cleanTitle) {
        const scenario = await db.scenario.findUnique({
          where: { id: input.scenarioId },
          select: { title: true },
        });
        cleanTitle = scenario ? plainTitle(scenario.title) : "New training scenario";
      }

      subscriptions = await db.pushSubscription.findMany({
        where: {
          user: { teamId: input.teamId },
          ...(input.excludeUserId ? { userId: { not: input.excludeUserId } } : {}),
        },
        select: {
          id: true,
          userId: true,
          endpoint: true,
          p256dh: true,
          auth: true,
        },
      });
    }

    return await sendPushToSubscriptions(subscriptions, {
      title: `New assignment: ${cleanTitle}`,
      body: `Due ${input.dueDate}. Tap to open your assignments.`,
      url: "/assignments",
      tag: `assignment-${input.assignmentId}`,
    });
  } catch (err) {
    console.warn("notifyNewAssignment failed:", err);
    return { sent: 0, failed: 0, removed: 0, skipped: false };
  }
}

/**
 * Daily scheduled reminder job: notifies subscribed users whose streak is at risk
 * or who have assignments due today or overdue. Never throws.
 */
export async function runDailyPushReminders(
  now: Date = new Date(),
): Promise<DailyReminderResult> {
  if (!getVapidConfig()) {
    return {
      sent: 0,
      failed: 0,
      removed: 0,
      usersEvaluated: 0,
      usersNotified: 0,
      skipped: true,
    };
  }

  const today = todayISO(now);
  let sent = 0;
  let failed = 0;
  let removed = 0;
  let usersEvaluated = 0;
  let usersNotified = 0;

  try {
    if (process.env.DATA_SOURCE !== "real") {
      const allSubs = listAllMockSubscriptions();
      if (allSubs.length === 0) {
        return {
          sent: 0,
          failed: 0,
          removed: 0,
          usersEvaluated: 0,
          usersNotified: 0,
          skipped: false,
        };
      }

      const subsByUser = new Map<string, StoredPushSubscription[]>();
      for (const sub of allSubs) {
        const list = subsByUser.get(sub.userId) ?? [];
        list.push(sub);
        subsByUser.set(sub.userId, list);
      }

      const attempts = getMockTeamAssignmentAttempts(today);
      for (const [userId, userSubs] of subsByUser.entries()) {
        usersEvaluated += 1;
        const ctx = resolveMockUserContext(userId);
        const dueAssignments: DailyDueAssignmentSummary[] = [];

        if (ctx.teamId) {
          const teamAssignments = listMockAssignmentsForTeam(ctx.teamId);
          for (const a of teamAssignments) {
            if (a.dueDate > today) continue;
            const progress = evaluateMemberAssignment(
              { scenarioId: a.scenarioId, dueDate: a.dueDate, createdAt: a.createdAt },
              userId,
              attempts,
              today,
            );
            if (progress.status === "overdue" || progress.status === "pending") {
              dueAssignments.push({
                title: resolveMockScenarioTitle(a.scenarioId),
                dueDate: a.dueDate,
                status: progress.status,
              });
            }
          }
        }

        const payload = buildDailyReminderPayload({
          today,
          currentStreak: ctx.currentStreak,
          lastActiveDate: ctx.lastActiveDate,
          dueAssignments,
        });

        if (!payload) continue;
        const res = await sendPushToSubscriptions(userSubs, payload);
        if (res.sent > 0) usersNotified += 1;
        sent += res.sent;
        failed += res.failed;
        removed += res.removed;
      }

      return { sent, failed, removed, usersEvaluated, usersNotified, skipped: false };
    }

    const { db } = await import("@/server/db");
    const rows = await db.pushSubscription.findMany({
      select: {
        id: true,
        userId: true,
        endpoint: true,
        p256dh: true,
        auth: true,
        user: {
          select: {
            id: true,
            teamId: true,
            currentStreak: true,
            lastActiveDate: true,
          },
        },
      },
    });

    if (rows.length === 0) {
      return {
        sent: 0,
        failed: 0,
        removed: 0,
        usersEvaluated: 0,
        usersNotified: 0,
        skipped: false,
      };
    }

    interface SubscribedUserBucket {
      teamId: string | null;
      currentStreak: number;
      lastActiveDate: string | null;
      subs: StoredPushSubscription[];
    }

    const byUser = new Map<string, SubscribedUserBucket>();
    const teamIds = new Set<string>();

    for (const row of rows) {
      let bucket = byUser.get(row.userId);
      if (!bucket) {
        bucket = {
          teamId: row.user.teamId,
          currentStreak: row.user.currentStreak,
          lastActiveDate: row.user.lastActiveDate
            ? toIstDateISO(row.user.lastActiveDate)
            : null,
          subs: [],
        };
        byUser.set(row.userId, bucket);
        if (row.user.teamId) {
          teamIds.add(row.user.teamId);
        }
      }
      bucket.subs.push({
        id: row.id,
        userId: row.userId,
        endpoint: row.endpoint,
        p256dh: row.p256dh,
        auth: row.auth,
      });
    }

    const todayEndIst = new Date(`${today}T18:29:59.999Z`);
    const assignments =
      teamIds.size > 0
        ? await db.assignment.findMany({
            where: {
              teamId: { in: Array.from(teamIds) },
              dueDate: { lte: todayEndIst },
            },
            select: {
              id: true,
              teamId: true,
              scenarioId: true,
              dueDate: true,
              createdAt: true,
              scenario: { select: { title: true } },
            },
          })
        : [];

    const scenarioIds = Array.from(new Set(assignments.map((a) => a.scenarioId)));
    const userIds = Array.from(byUser.keys());

    const attemptsRaw =
      scenarioIds.length > 0 && userIds.length > 0
        ? await db.attempt.findMany({
            where: {
              userId: { in: userIds },
              scenarioId: { in: scenarioIds },
              finishedAt: { not: null },
            },
            select: {
              userId: true,
              scenarioId: true,
              finishedAt: true,
            },
          })
        : [];

    const attemptsByUser = new Map<string, AssignmentAttemptInput[]>();
    for (const att of attemptsRaw) {
      const list = attemptsByUser.get(att.userId) ?? [];
      list.push({
        userId: att.userId,
        scenarioId: att.scenarioId,
        finishedAt: att.finishedAt,
        scorePct: 100,
      });
      attemptsByUser.set(att.userId, list);
    }

    const assignmentsByTeam = new Map<string, typeof assignments>();
    for (const a of assignments) {
      const list = assignmentsByTeam.get(a.teamId) ?? [];
      list.push(a);
      assignmentsByTeam.set(a.teamId, list);
    }

    for (const [userId, bucket] of byUser.entries()) {
      usersEvaluated += 1;
      const dueAssignments: DailyDueAssignmentSummary[] = [];

      if (bucket.teamId) {
        const teamAssignments = assignmentsByTeam.get(bucket.teamId) ?? [];
        const userAttempts = attemptsByUser.get(userId) ?? [];
        for (const a of teamAssignments) {
          const dueDateIso = toIstDateISO(a.dueDate);
          if (dueDateIso > today) continue;
          const progress = evaluateMemberAssignment(
            {
              scenarioId: a.scenarioId,
              dueDate: dueDateIso,
              createdAt: a.createdAt,
            },
            userId,
            userAttempts,
            today,
          );
          if (progress.status === "overdue" || progress.status === "pending") {
            dueAssignments.push({
              title: a.scenario.title,
              dueDate: dueDateIso,
              status: progress.status,
            });
          }
        }
      }

      const payload = buildDailyReminderPayload({
        today,
        currentStreak: bucket.currentStreak,
        lastActiveDate: bucket.lastActiveDate,
        dueAssignments,
      });

      if (!payload) continue;
      const res = await sendPushToSubscriptions(bucket.subs, payload);
      if (res.sent > 0) usersNotified += 1;
      sent += res.sent;
      failed += res.failed;
      removed += res.removed;
    }

    return { sent, failed, removed, usersEvaluated, usersNotified, skipped: false };
  } catch (err) {
    console.warn("runDailyPushReminders failed:", err);
    return {
      sent,
      failed,
      removed,
      usersEvaluated,
      usersNotified,
      skipped: false,
    };
  }
}
