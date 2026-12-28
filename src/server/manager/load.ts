import "server-only";

import { Role, RoleplayStatus } from "@/generated/prisma/client";
import { addDays, levelForXp } from "@/lib/gamification";
import {
  attemptScorePct,
  averageOrNull,
  buildActivityTrend,
  daysSinceIso,
  evaluateMemberAssignment,
  evaluateTeamAssignment,
  findWeakestCategory,
  isInactiveMember,
  plainTitle,
  toIstDateISO,
  type AssignmentAttemptInput,
  type ManagerAssignmentDetail,
  type ManagerAssignmentsData,
  type ManagerAssignmentSummary,
  type ManagerBossChat,
  type ManagerCategoryMetric,
  type ManagerDashboardData,
  type ManagerMemberDetailData,
  type ManagerMemberSummary,
} from "@/lib/manager";
import { todayISO } from "@/lib/time";
import type { CategoryKey, ColorToken } from "@/lib/types";
import type { Viewer } from "@/server/auth/session";
import {
  detectHabits,
  type CategoryInfo,
  type RawActivityEvent,
} from "@/server/habits/analyzer";
import { resolveAccessibleTeams, toViewerRole } from "./access";
import {
  getMockManagerAssignments,
  getMockManagerDashboard,
  getMockMemberDetail,
} from "./mock";

const BOSS_STATUS_MAP: Record<RoleplayStatus, ManagerBossChat["status"]> = {
  [RoleplayStatus.ACTIVE]: "active",
  [RoleplayStatus.WON]: "won",
  [RoleplayStatus.LOST]: "lost",
  [RoleplayStatus.FALLBACK]: "ended",
};

function maxPointsForSteps(
  steps: readonly { readonly choices: readonly { readonly points: number }[] }[],
): number {
  return steps.reduce(
    (sum, st) =>
      sum +
      (st.choices.length > 0
        ? Math.max(...st.choices.map((c) => c.points))
        : 0),
    0,
  );
}

export async function loadManagerDashboard(
  viewer: Viewer,
  requestedTeamId?: string,
): Promise<ManagerDashboardData> {
  const role = toViewerRole(viewer.role);

  if (process.env.DATA_SOURCE !== "real") {
    return getMockManagerDashboard(viewer, requestedTeamId);
  }

  const { db } = await import("@/server/db");
  const now = new Date();
  const today = todayISO(now);
  const weekCutoff = new Date(now.getTime() - 7 * 86_400_000);
  const trendCutoff = new Date(`${addDays(today, -13)}T00:00:00+05:30`);
  const habitCutoff = new Date(`${addDays(today, -60)}T00:00:00+05:30`);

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
      activityTrend: buildActivityTrend([], [], today, 14),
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
              steps: {
                select: {
                  choices: { select: { points: true } },
                },
              },
            },
          },
        },
      }),
    ]);

  const memberIds = membersRaw.map((m) => m.id);
  const scenarioMaxPoints = new Map<string, number>();
  const scenarioCategorySlug = new Map<string, CategoryKey>();
  for (const s of scenariosRaw) {
    scenarioMaxPoints.set(s.id, maxPointsForSteps(s.steps));
    scenarioCategorySlug.set(s.id, s.category.slug as CategoryKey);
  }
  for (const a of assignmentsRaw) {
    if (!scenarioMaxPoints.has(a.scenarioId)) {
      scenarioMaxPoints.set(a.scenarioId, maxPointsForSteps(a.scenario.steps));
      scenarioCategorySlug.set(
        a.scenarioId,
        a.scenario.category.slug as CategoryKey,
      );
    }
  }

  const [attemptsRaw, bossWinsRaw, xpEventsRaw, activityRaw] =
    memberIds.length === 0
      ? [[], [], [], []]
      : await Promise.all([
          db.attempt.findMany({
            where: { userId: { in: memberIds }, finishedAt: { not: null } },
            select: {
              userId: true,
              scenarioId: true,
              score: true,
              finishedAt: true,
            },
          }),
          db.roleplaySession.groupBy({
            by: ["userId"],
            where: { userId: { in: memberIds }, status: RoleplayStatus.WON },
            _count: { id: true },
          }),
          db.xpEvent.findMany({
            where: {
              userId: { in: memberIds },
              createdAt: { gte: trendCutoff },
            },
            select: {
              userId: true,
              amount: true,
              createdAt: true,
            },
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
  const weekCutoffMs = weekCutoff.getTime();
  for (const ev of xpEventsRaw) {
    if (ev.createdAt.getTime() >= weekCutoffMs) {
      weeklyXpByUser.set(
        ev.userId,
        (weeklyXpByUser.get(ev.userId) ?? 0) + ev.amount,
      );
    }
  }

  const attemptsByUser = new Map<
    string,
    Array<{ scenarioId: string; pct: number }>
  >();
  const completedScenariosByUser = new Map<string, Set<string>>();
  const scoresByCategory = new Map<CategoryKey, number[]>();
  const usersByCategory = new Map<CategoryKey, Set<string>>();
  const assignmentAttempts: AssignmentAttemptInput[] = [];

  for (const a of attemptsRaw) {
    const maxPts = scenarioMaxPoints.get(a.scenarioId) ?? 0;
    const pct = attemptScorePct(a.score, maxPts);

    assignmentAttempts.push({
      userId: a.userId,
      scenarioId: a.scenarioId,
      finishedAt: a.finishedAt,
      scorePct: pct,
    });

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
  const trendActivityEvents: Array<{ userId: string; createdAt: Date }> = [];
  const trendCutoffMs = trendCutoff.getTime();
  for (const ev of activityRaw) {
    if (ev.createdAt.getTime() >= trendCutoffMs) {
      trendActivityEvents.push({ userId: ev.userId, createdAt: ev.createdAt });
    }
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
      slippingHabitsCount: detected.filter((h) => h.status === "slipping")
        .length,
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
      completionRate: members.length === 0 ? 0 : activeUsers / members.length,
    };
  });

  const memberEvalInputs = members.map((m) => ({
    id: m.id,
    name: m.name,
    avatarKey: m.avatarKey,
  }));

  const assignments: ManagerAssignmentSummary[] = assignmentsRaw.map((a) => {
    const dueIso = a.dueDate.toISOString().slice(0, 10);
    const evalResult = evaluateTeamAssignment(
      { scenarioId: a.scenarioId, dueDate: dueIso, createdAt: a.createdAt },
      memberEvalInputs,
      assignmentAttempts,
      today,
    );
    return {
      id: a.id,
      scenarioId: a.scenarioId,
      scenarioTitle: plainTitle(a.scenario.title),
      categoryKey: a.scenario.category.slug as CategoryKey,
      categoryName: a.scenario.category.name,
      dueDate: dueIso,
      isOverdue: evalResult.isOverdue,
      completedCount: evalResult.completedCount,
      totalMembers: evalResult.totalMembers,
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
      title: plainTitle(s.title),
      categoryName: s.category.name,
      level: s.level,
    })),
    activityTrend: buildActivityTrend(
      trendActivityEvents,
      xpEventsRaw,
      today,
      14,
    ),
  };
}

export async function loadManagerAssignments(
  viewer: Viewer,
  requestedTeamId?: string,
): Promise<ManagerAssignmentsData> {
  const role = toViewerRole(viewer.role);

  if (process.env.DATA_SOURCE !== "real") {
    return getMockManagerAssignments(viewer, requestedTeamId);
  }

  const { db } = await import("@/server/db");
  const today = todayISO();

  const teams = await resolveAccessibleTeams(viewer);
  if (teams.length === 0) {
    return {
      viewerRole: role,
      teams: [],
      activeTeam: { id: "", name: "No assigned team", memberCount: 0 },
      assignments: [],
      scenarios: [],
    };
  }

  const activeTeam =
    teams.find((t) => t.id === requestedTeamId) ?? teams[0]!;

  const [membersRaw, assignmentsRaw, scenariosRaw] = await Promise.all([
    db.user.findMany({
      where: { teamId: activeTeam.id, role: Role.EMPLOYEE },
      orderBy: { name: "asc" },
      select: { id: true, name: true, avatarKey: true },
    }),
    db.assignment.findMany({
      where: { teamId: activeTeam.id },
      orderBy: { dueDate: "asc" },
      select: {
        id: true,
        scenarioId: true,
        dueDate: true,
        createdAt: true,
        scenario: {
          select: {
            id: true,
            title: true,
            level: true,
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
    db.scenario.findMany({
      where: { isPublished: true },
      orderBy: [{ category: { order: "asc" } }, { level: "asc" }],
      select: {
        id: true,
        title: true,
        level: true,
        category: { select: { name: true } },
      },
    }),
  ]);

  const maxPointsByScenario = new Map<string, number>();
  for (const a of assignmentsRaw) {
    maxPointsByScenario.set(a.scenarioId, maxPointsForSteps(a.scenario.steps));
  }

  const memberIds = membersRaw.map((m) => m.id);
  const assignedScenarioIds = [
    ...new Set(assignmentsRaw.map((a) => a.scenarioId)),
  ];

  const attemptsRaw =
    memberIds.length === 0 || assignedScenarioIds.length === 0
      ? []
      : await db.attempt.findMany({
          where: {
            userId: { in: memberIds },
            scenarioId: { in: assignedScenarioIds },
            finishedAt: {
              not: null,
              gte: new Date(
                Math.min(...assignmentsRaw.map((a) => a.createdAt.getTime())),
              ),
            },
          },
          select: {
            userId: true,
            scenarioId: true,
            score: true,
            finishedAt: true,
          },
        });

  const assignmentAttempts: AssignmentAttemptInput[] = attemptsRaw.map((a) => ({
    userId: a.userId,
    scenarioId: a.scenarioId,
    finishedAt: a.finishedAt,
    scorePct: attemptScorePct(
      a.score,
      maxPointsByScenario.get(a.scenarioId) ?? 0,
    ),
  }));

  const details: ManagerAssignmentDetail[] = assignmentsRaw.map((a) => {
    const dueIso = a.dueDate.toISOString().slice(0, 10);
    const assignedAt = toIstDateISO(a.createdAt);
    const evalResult = evaluateTeamAssignment(
      { scenarioId: a.scenarioId, dueDate: dueIso, createdAt: a.createdAt },
      membersRaw,
      assignmentAttempts,
      today,
    );
    return {
      id: a.id,
      scenarioId: a.scenarioId,
      scenarioTitle: plainTitle(a.scenario.title),
      categoryKey: a.scenario.category.slug as CategoryKey,
      categoryName: a.scenario.category.name,
      dueDate: dueIso,
      isOverdue: evalResult.isOverdue,
      completedCount: evalResult.completedCount,
      totalMembers: evalResult.totalMembers,
      assignedAt,
      level: a.scenario.level,
      members: evalResult.members,
    };
  });

  details.sort((a, b) => {
    const aDone = a.totalMembers > 0 && a.completedCount === a.totalMembers;
    const bDone = b.totalMembers > 0 && b.completedCount === b.totalMembers;
    if (aDone !== bDone) return aDone ? 1 : -1;
    const dueDiff = a.dueDate.localeCompare(b.dueDate);
    if (dueDiff !== 0) return dueDiff;
    return a.assignedAt.localeCompare(b.assignedAt);
  });

  return {
    viewerRole: role,
    teams,
    activeTeam,
    assignments: details,
    scenarios: scenariosRaw.map((s) => ({
      id: s.id,
      title: plainTitle(s.title),
      categoryName: s.category.name,
      level: s.level,
    })),
  };
}

export async function loadManagerMemberDetail(
  viewer: Viewer,
  memberId: string,
): Promise<ManagerMemberDetailData | null> {
  if (process.env.DATA_SOURCE !== "real") {
    return getMockMemberDetail(viewer, memberId);
  }

  const { db } = await import("@/server/db");
  const now = new Date();
  const today = todayISO(now);
  const weekCutoff = new Date(now.getTime() - 7 * 86_400_000);
  const habitCutoff = new Date(`${addDays(today, -60)}T00:00:00+05:30`);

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

  const [
    categoriesRaw,
    attemptsRaw,
    bossWins,
    weeklyXpAgg,
    activityRaw,
    assignmentsRaw,
    bossChatsRaw,
  ] = await Promise.all([
    db.category.findMany({
      orderBy: { order: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        colorToken: true,
        objectKey: true,
        scenarios: {
          where: { isPublished: true },
          select: { id: true },
        },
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
      select: {
        id: true,
        scenarioId: true,
        dueDate: true,
        createdAt: true,
        scenario: {
          select: {
            id: true,
            title: true,
            category: { select: { name: true } },
          },
        },
      },
    }),
    db.roleplaySession.findMany({
      where: {
        userId: user.id,
        turns: { some: {} },
      },
      orderBy: { startedAt: "desc" },
      take: 10,
      select: {
        id: true,
        status: true,
        stars: true,
        xpEarned: true,
        startedAt: true,
        persona: {
          select: {
            name: true,
            category: { select: { name: true } },
          },
        },
        turns: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            userMessage: true,
            customerReply: true,
            moodAfter: true,
            feedback: true,
            empathy: true,
            ownership: true,
            clarity: true,
            solution: true,
            tone: true,
          },
        },
      },
    }),
  ]);

  const completedScenarioIds = new Set(attemptsRaw.map((a) => a.scenarioId));
  const assignmentAttempts: AssignmentAttemptInput[] = [];
  const allPcts: number[] = [];

  const recentAttempts = attemptsRaw.map((a) => {
    const maxPts = maxPointsForSteps(a.scenario.steps);
    const pct = attemptScorePct(a.score, maxPts);
    allPcts.push(pct);
    assignmentAttempts.push({
      userId: user.id,
      scenarioId: a.scenarioId,
      finishedAt: a.finishedAt,
      scorePct: pct,
    });
    return {
      id: a.id,
      scenarioTitle: plainTitle(a.scenario.title),
      categoryName: a.scenario.category.name,
      score: pct,
      stars: a.stars,
      xpEarned: a.xpEarned,
      completedAt: todayISO(a.completedAt),
    };
  });

  const categoryScores = categoriesRaw.map((c) => {
    const catSlug = c.slug as CategoryKey;
    const publishedIds = new Set(c.scenarios.map((s) => s.id));
    const catAttempts = attemptsRaw.filter(
      (a) => a.scenario.category.slug === catSlug,
    );
    const catPcts = catAttempts.map((a) =>
      attemptScorePct(a.score, maxPointsForSteps(a.scenario.steps)),
    );
    const completedPublished = new Set(
      catAttempts
        .map((a) => a.scenarioId)
        .filter((scenarioId) => publishedIds.has(scenarioId)),
    );
    return {
      categoryKey: catSlug,
      categoryName: c.name,
      colorToken: c.colorToken as ColorToken,
      averageScore: averageOrNull(catPcts),
      completedLevels: completedPublished.size,
      totalLevels: publishedIds.size,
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

  const bossChats: ManagerBossChat[] = bossChatsRaw.map((session) => ({
    id: session.id,
    personaName: session.persona.name,
    categoryName: session.persona.category.name,
    status: BOSS_STATUS_MAP[session.status],
    stars: session.stars,
    xpEarned: session.xpEarned,
    startedAt: toIstDateISO(session.startedAt),
    turns: session.turns.map((t) => ({
      id: t.id,
      employeeMessage: t.userMessage,
      customerReply: t.customerReply,
      moodAfter: t.moodAfter,
      feedback: t.feedback,
      scores: {
        empathy: t.empathy,
        ownership: t.ownership,
        clarity: t.clarity,
        solution: t.solution,
        tone: t.tone,
      },
    })),
  }));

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
      slippingHabitsCount: detected.filter((h) => h.status === "slipping")
        .length,
    },
    categoryScores,
    recentAttempts: recentAttempts.slice(0, 10),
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
      const progress = evaluateMemberAssignment(
        { scenarioId: a.scenarioId, dueDate: dueIso, createdAt: a.createdAt },
        user.id,
        assignmentAttempts,
        today,
      );
      return {
        id: a.id,
        scenarioTitle: plainTitle(a.scenario.title),
        categoryName: a.scenario.category.name,
        dueDate: dueIso,
        completed: progress.status === "done",
        isOverdue: progress.status === "overdue",
      };
    }),
    bossChats,
  };
}
