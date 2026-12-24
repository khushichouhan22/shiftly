import "server-only";

import { Role, RoleplayStatus } from "@/generated/prisma/client";
import { addDays, levelForXp } from "@/lib/gamification";
import {
  averageOrNull,
  daysSinceIso,
  findWeakestCategory,
  isInactiveMember,
  type ManagerAssignmentsData,
  type ManagerAssignmentSummary,
  type ManagerCategoryMetric,
  type ManagerDashboardData,
  type ManagerMemberDetailData,
  type ManagerMemberSummary,
  type ManagerTeamSummary,
} from "@/lib/manager";
import { todayISO } from "@/lib/time";
import type { CategoryKey, ColorToken } from "@/lib/types";
import type { Viewer } from "@/server/auth/session";
import { detectHabits, type CategoryInfo, type RawActivityEvent } from "@/server/habits/analyzer";
import { getMockManagerDashboard, getMockMemberDetail } from "./mock";

function toViewerRole(role: Role): "manager" | "admin" {
  return role === Role.ADMIN ? "admin" : "manager";
}

function attemptScorePct(rawScore: number, maxPoints: number): number {
  if (maxPoints > 0 && rawScore <= maxPoints) {
    return Math.min(100, Math.max(0, Math.round((rawScore / maxPoints) * 100)));
  }
  return Math.min(100, Math.max(0, rawScore));
}

async function resolveAccessibleTeams(
  viewer: Viewer,
): Promise<ManagerTeamSummary[]> {
  const { db } = await import("@/server/db");

  if (viewer.role === Role.ADMIN) {
    const teams = await db.team.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            members: { where: { role: Role.EMPLOYEE } },
          },
        },
      },
    });
    return teams.map((t) => ({
      id: t.id,
      name: t.name,
      memberCount: t._count.members,
    }));
  }

  const teams = await db.team.findMany({
    where: {
      OR: [
        { managerId: viewer.id },
        ...(viewer.teamId ? [{ id: viewer.teamId }] : []),
      ],
    },
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: {
          members: { where: { role: Role.EMPLOYEE } },
        },
      },
    },
  });

  return teams.map((t) => ({
    id: t.id,
    name: t.name,
    memberCount: t._count.members,
  }));
}

export async function loadManagerDashboard(
  viewer: Viewer,
  requestedTeamId?: string,
): Promise<ManagerDashboardData> {
  const role = toViewerRole(viewer.role);

  if (process.env.DATA_SOURCE !== "real") {
    return getMockManagerDashboard(role, viewer.name, requestedTeamId);
  }

  const { db } = await import("@/server/db");
  const now = new Date();
  const today = todayISO(now);
  const weekCutoff = new Date(now.getTime() - 7 * 86_400_000);
  const habitCutoff = new Date(`${addDays(today, -60)}T00:00:00.000Z`);

  const teams = await resolveAccessibleTeams(viewer);
  if (teams.length === 0) {
    return {
      viewerRole: role,
      viewerName: viewer.name,
      teams: [],
      activeTeam: { id: "", name: "No assigned team", memberCount: 0 },
      kpis: {
        memberCount: 0,
        activeLast3Days: 0,
        inactiveCount: 0,
        averageScore: null,
        weeklyTeamXp: 0,
        habitConsistencyPct: 0,
        assignmentCompletionPct: 0,
      },
      categoryMetrics: [],
      weakestCategory: null,
      members: [],
      assignments: [],
      scenarios: [],
      activityTrend: [],
    };
  }

  const activeTeam =
    teams.find((t) => t.id === requestedTeamId) ?? teams[0]!;

  const [membersRaw, categoriesRaw, scenariosRaw, assignmentsRaw] =
    await Promise.all([
      db.user.findMany({
        where: { teamId: activeTeam.id, role: Role.EMPLOYEE },
        orderBy: { xp: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          avatarKey: true,
          xp: true,
          level: true,
          currentStreak: true,
          bestStreak: true,
          lastActiveDate: true,
        },
      }),
      db.category.findMany({
        orderBy: { order: "asc" },
        select: {
          id: true,
          slug: true,
          name: true,
          colorToken: true,
          objectKey: true,
        },
      }),
      db.scenario.findMany({
        where: { isPublished: true },
        orderBy: [{ category: { order: "asc" } }, { level: "asc" }],
        select: {
          id: true,
          title: true,
          level: true,
          categoryId: true,
          category: { select: { name: true, slug: true } },
          steps: {
            select: {
              choices: { select: { points: true } },
            },
          },
        },
      }),
      db.assignment.findMany({
        where: { teamId: activeTeam.id },
        orderBy: { dueDate: "asc" },
        include: {
          scenario: {
            select: {
              id: true,
              title: true,
              category: { select: { slug: true, name: true } },
            },
          },
        },
      }),
    ]);

  const memberIds = membersRaw.map((m) => m.id);
  const scenarioMaxPoints = new Map<string, number>();
  const scenarioCategorySlug = new Map<string, CategoryKey>();
  for (const s of scenariosRaw) {
    const maxPts = s.steps.reduce(
      (sum, st) =>
        sum +
        (st.choices.length > 0
          ? Math.max(...st.choices.map((c) => c.points))
          : 0),
      0,
    );
    scenarioMaxPoints.set(s.id, maxPts);
    scenarioCategorySlug.set(s.id, s.category.slug as CategoryKey);
  }

  const [attemptsRaw, bossWinsRaw, weeklyXpRaw, activityRaw] =
    memberIds.length === 0
      ? [[], [], [], []]
      : await Promise.all([
          db.attempt.findMany({
            where: { userId: { in: memberIds }, finishedAt: { not: null } },
            select: {
              userId: true,
              scenarioId: true,
              score: true,
            },
          }),
          db.roleplaySession.groupBy({
            by: ["userId"],
            where: { userId: { in: memberIds }, status: RoleplayStatus.WON },
            _count: { id: true },
          }),
          db.xpEvent.groupBy({
            by: ["userId"],
            where: { userId: { in: memberIds }, createdAt: { gte: weekCutoff } },
            _sum: { amount: true },
          }),
          db.activityEvent.findMany({
            where: {
              userId: { in: memberIds },
              createdAt: { gte: habitCutoff },
            },
            orderBy: { createdAt: "asc" },
            include: { category: { select: { slug: true } } },
          }),
        ]);

  const bossWinsByUser = new Map<string, number>();
  for (const row of bossWinsRaw) {
    bossWinsByUser.set(row.userId, row._count.id);
  }

  const weeklyXpByUser = new Map<string, number>();
  for (const row of weeklyXpRaw) {
    weeklyXpByUser.set(row.userId, row._sum.amount ?? 0);
  }

  const attemptsByUser = new Map<string, Array<{ scenarioId: string; pct: number }>>();
  const completedScenariosByUser = new Map<string, Set<string>>();
  const scoresByCategory = new Map<CategoryKey, number[]>();
  const usersByCategory = new Map<CategoryKey, Set<string>>();

  for (const a of attemptsRaw) {
    const maxPts = scenarioMaxPoints.get(a.scenarioId) ?? 0;
    const pct = attemptScorePct(a.score, maxPts);

    const list = attemptsByUser.get(a.userId) ?? [];
    list.push({ scenarioId: a.scenarioId, pct });
    attemptsByUser.set(a.userId, list);

    const doneSet = completedScenariosByUser.get(a.userId) ?? new Set<string>();
    doneSet.add(a.scenarioId);
    completedScenariosByUser.set(a.userId, doneSet);

    const catSlug = scenarioCategorySlug.get(a.scenarioId);
    if (catSlug) {
      const arr = scoresByCategory.get(catSlug) ?? [];
      arr.push(pct);
      scoresByCategory.set(catSlug, arr);

      const uSet = usersByCategory.get(catSlug) ?? new Set<string>();
      uSet.add(a.userId);
      usersByCategory.set(catSlug, uSet);
    }
  }

  const activityByUser = new Map<string, RawActivityEvent[]>();
  for (const ev of activityRaw) {
    const list = activityByUser.get(ev.userId) ?? [];
    list.push({
      id: ev.id,
      type: ev.type,
      categoryKey: (ev.category?.slug as CategoryKey | undefined) ?? null,
      stars: ev.stars,
      createdAt: ev.createdAt,
      meta: ev.meta,
    });
    activityByUser.set(ev.userId, list);
  }

  const categoryInfos: CategoryInfo[] = categoriesRaw.map((c) => ({
    key: c.slug as CategoryKey,
    name: c.name,
    objectKey: c.objectKey,
  }));

  const consistencySamples: number[] = [];

  const members: ManagerMemberSummary[] = membersRaw.map((m) => {
    const lastIso = m.lastActiveDate ? todayISO(m.lastActiveDate) : null;
    const days = daysSinceIso(lastIso, today);
    const userAttempts = attemptsByUser.get(m.id) ?? [];
    const avgScore = averageOrNull(userAttempts.map((a) => a.pct));

    const detected = detectHabits(
      activityByUser.get(m.id) ?? [],
      categoryInfos,
      now,
    ).filter((h) => h.status !== "fading");
    for (const h of detected) {
      consistencySamples.push(h.consistency);
    }

    return {
      id: m.id,
      name: m.name,
      email: m.email,
      avatarKey: m.avatarKey,
      level: Math.max(m.level, levelForXp(m.xp)),
      xp: m.xp,
      weeklyXp: weeklyXpByUser.get(m.id) ?? 0,
      currentStreak: m.currentStreak,
      bestStreak: m.bestStreak,
      lastActiveDate: lastIso,
      daysSinceActive: days,
      inactive: isInactiveMember(days),
      scenariosCompleted: completedScenariosByUser.get(m.id)?.size ?? 0,
      averageScore: avgScore,
      bossWins: bossWinsByUser.get(m.id) ?? 0,
      activeHabitsCount: detected.length,
      solidHabitsCount: detected.filter((h) => h.stage === "solid").length,
      slippingHabitsCount: detected.filter((h) => h.status === "slipping").length,
    };
  });

  const categoryMetrics: ManagerCategoryMetric[] = categoriesRaw.map((c) => {
    const key = c.slug as CategoryKey;
    const scores = scoresByCategory.get(key) ?? [];
    const activeUsers = usersByCategory.get(key)?.size ?? 0;
    return {
      categoryKey: key,
      categoryName: c.name,
      colorToken: c.colorToken as ColorToken,
      objectKey: c.objectKey,
      averageScore: averageOrNull(scores),
      attemptsCount: scores.length,
      completionRate:
        members.length === 0 ? 0 : activeUsers / members.length,
    };
  });

  const assignments: ManagerAssignmentSummary[] = assignmentsRaw.map((a) => {
    const dueIso = a.dueDate.toISOString().slice(0, 10);
    let completedCount = 0;
    for (const m of members) {
      if (completedScenariosByUser.get(m.id)?.has(a.scenarioId)) {
        completedCount += 1;
      }
    }
    return {
      id: a.id,
      scenarioId: a.scenarioId,
      scenarioTitle: a.scenario.title,
      categoryKey: a.scenario.category.slug as CategoryKey,
      categoryName: a.scenario.category.name,
      dueDate: dueIso,
      isOverdue: dueIso < today,
      completedCount,
      totalMembers: members.length,
    };
  });

  const avgMemberScores = members
    .map((m) => m.averageScore)
    .filter((s): s is number => s !== null);

  const habitConsistencyPct =
    consistencySamples.length === 0
      ? 0
      : Math.round(
          (consistencySamples.reduce((s, c) => s + c, 0) /
            consistencySamples.length) *
            100,
        );

  const assignmentCompletionPct =
    assignments.length === 0 || members.length === 0
      ? 0
      : Math.round(
          (assignments.reduce((s, a) => s + a.completedCount, 0) /
            (assignments.length * members.length)) *
            100,
        );

  return {
    viewerRole: role,
    viewerName: viewer.name,
    teams,
    activeTeam,
    kpis: {
      memberCount: members.length,
      activeLast3Days: members.filter((m) => !m.inactive).length,
      inactiveCount: members.filter((m) => m.inactive).length,
      averageScore: averageOrNull(avgMemberScores),
      weeklyTeamXp: members.reduce((s, m) => s + m.weeklyXp, 0),
      habitConsistencyPct,
      assignmentCompletionPct,
    },
    categoryMetrics,
    weakestCategory: findWeakestCategory(categoryMetrics),
    members,
    assignments,
    scenarios: scenariosRaw.map((s) => ({
      id: s.id,
      title: s.title,
      categoryName: s.category.name,
      level: s.level,
    })),
    activityTrend: [], // TODO(worker A)
  };
}

export async function loadManagerMemberDetail(
  viewer: Viewer,
  memberId: string,
): Promise<ManagerMemberDetailData | null> {
  if (process.env.DATA_SOURCE !== "real") {
    return getMockMemberDetail(memberId);
  }

  const { db } = await import("@/server/db");
  const now = new Date();
  const today = todayISO(now);
  const weekCutoff = new Date(now.getTime() - 7 * 86_400_000);
  const habitCutoff = new Date(`${addDays(today, -60)}T00:00:00.000Z`);

  const teams = await resolveAccessibleTeams(viewer);
  const allowedTeamIds = new Set(teams.map((t) => t.id));

  const user = await db.user.findUnique({
    where: { id: memberId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatarKey: true,
      teamId: true,
      team: { select: { id: true, name: true } },
      xp: true,
      level: true,
      currentStreak: true,
      bestStreak: true,
      lastActiveDate: true,
    },
  });

  if (!user || user.role !== Role.EMPLOYEE) return null;
  if (!user.teamId || !allowedTeamIds.has(user.teamId)) {
    return null;
  }

  const [categoriesRaw, attemptsRaw, bossWins, weeklyXpAgg, activityRaw, assignmentsRaw] =
    await Promise.all([
      db.category.findMany({
        orderBy: { order: "asc" },
        select: {
          id: true,
          slug: true,
          name: true,
          colorToken: true,
          objectKey: true,
        },
      }),
      db.attempt.findMany({
        where: { userId: user.id, finishedAt: { not: null } },
        orderBy: { completedAt: "desc" },
        include: {
          scenario: {
            select: {
              id: true,
              title: true,
              category: { select: { slug: true, name: true } },
              steps: {
                select: {
                  choices: { select: { points: true } },
                },
              },
            },
          },
        },
      }),
      db.roleplaySession.count({
        where: { userId: user.id, status: RoleplayStatus.WON },
      }),
      db.xpEvent.aggregate({
        where: { userId: user.id, createdAt: { gte: weekCutoff } },
        _sum: { amount: true },
      }),
      db.activityEvent.findMany({
        where: { userId: user.id, createdAt: { gte: habitCutoff } },
        orderBy: { createdAt: "asc" },
        include: { category: { select: { slug: true } } },
      }),
      db.assignment.findMany({
        where: { teamId: user.teamId },
        orderBy: { dueDate: "asc" },
        include: {
          scenario: {
            select: {
              id: true,
              title: true,
              category: { select: { name: true } },
            },
          },
        },
      }),
    ]);

  const completedScenarioIds = new Set(attemptsRaw.map((a) => a.scenarioId));
  const recentAttempts = attemptsRaw.slice(0, 10).map((a) => {
    const maxPts = a.scenario.steps.reduce(
      (sum, st) =>
        sum +
        (st.choices.length > 0
          ? Math.max(...st.choices.map((c) => c.points))
          : 0),
      0,
    );
    return {
      id: a.id,
      scenarioTitle: a.scenario.title,
      categoryName: a.scenario.category.name,
      score: attemptScorePct(a.score, maxPts),
      stars: a.stars,
      xpEarned: a.xpEarned,
      completedAt: todayISO(a.completedAt),
    };
  });

  const allPcts = attemptsRaw.map((a) => {
    const maxPts = a.scenario.steps.reduce(
      (sum, st) =>
        sum +
        (st.choices.length > 0
          ? Math.max(...st.choices.map((c) => c.points))
          : 0),
      0,
    );
    return attemptScorePct(a.score, maxPts);
  });

  const categoryScores = categoriesRaw.map((c) => {
    const catSlug = c.slug as CategoryKey;
    const catAttempts = attemptsRaw.filter(
      (a) => a.scenario.category.slug === catSlug,
    );
    const catPcts = catAttempts.map((a) => {
      const maxPts = a.scenario.steps.reduce(
        (sum, st) =>
          sum +
          (st.choices.length > 0
            ? Math.max(...st.choices.map((ch) => ch.points))
            : 0),
        0,
      );
      return attemptScorePct(a.score, maxPts);
    });
    const uniqueScenarios = new Set(catAttempts.map((a) => a.scenarioId));
    return {
      categoryKey: catSlug,
      categoryName: c.name,
      colorToken: c.colorToken as ColorToken,
      averageScore: averageOrNull(catPcts),
      completedLevels: uniqueScenarios.size,
      totalLevels: 5,
    };
  });

  const detected = detectHabits(
    activityRaw.map((ev) => ({
      id: ev.id,
      type: ev.type,
      categoryKey: (ev.category?.slug as CategoryKey | undefined) ?? null,
      stars: ev.stars,
      createdAt: ev.createdAt,
      meta: ev.meta,
    })),
    categoriesRaw.map((c) => ({
      key: c.slug as CategoryKey,
      name: c.name,
      objectKey: c.objectKey,
    })),
    now,
  ).filter((h) => h.status !== "fading");

  const lastIso = user.lastActiveDate ? todayISO(user.lastActiveDate) : null;
  const days = daysSinceIso(lastIso, today);

  return {
    teamId: user.teamId,
    teamName: user.team?.name ?? "Team",
    member: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarKey: user.avatarKey,
      level: Math.max(user.level, levelForXp(user.xp)),
      xp: user.xp,
      weeklyXp: weeklyXpAgg._sum.amount ?? 0,
      currentStreak: user.currentStreak,
      bestStreak: user.bestStreak,
      lastActiveDate: lastIso,
      daysSinceActive: days,
      inactive: isInactiveMember(days),
      scenariosCompleted: completedScenarioIds.size,
      averageScore: averageOrNull(allPcts),
      bossWins,
      activeHabitsCount: detected.length,
      solidHabitsCount: detected.filter((h) => h.stage === "solid").length,
      slippingHabitsCount: detected.filter((h) => h.status === "slipping").length,
    },
    categoryScores,
    recentAttempts,
    habits: detected.map((h) => ({
      key: h.key,
      title: h.title,
      stage: h.stage,
      status: h.status,
      currentStreak: h.currentStreak,
      consistency: h.consistency,
    })),
    assignments: assignmentsRaw.map((a) => {
      const dueIso = a.dueDate.toISOString().slice(0, 10);
      return {
        id: a.id,
        scenarioTitle: a.scenario.title,
        categoryName: a.scenario.category.name,
        dueDate: dueIso,
        completed: completedScenarioIds.has(a.scenarioId),
        isOverdue: dueIso < today,
      };
    }),
    bossChats: [], // TODO(worker A)
  };
}

/** Assignments page data. TODO(worker A): real per-member status. */
export async function loadManagerAssignments(
  viewer: Viewer,
  requestedTeamId?: string,
): Promise<ManagerAssignmentsData> {
  const d = await loadManagerDashboard(viewer, requestedTeamId);
  return {
    viewerRole: d.viewerRole,
    teams: d.teams,
    activeTeam: d.activeTeam,
    scenarios: d.scenarios,
    assignments: d.assignments.map((a) => ({ ...a, assignedAt: a.dueDate, level: 1, members: [] })),
  };
}
