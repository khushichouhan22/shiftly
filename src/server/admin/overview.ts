import "server-only";

import { Role } from "@/generated/prisma/client";
import { addDays } from "@/lib/gamification";
import { todayISO } from "@/lib/time";
import { requireAdmin } from "./guard";
import { listMockBadges } from "./mock/badges";
import { listMockCategories, listMockScenarios } from "./mock/content";
import { countMockTeamAssignments, listMockTeams, listMockUsers } from "./mock/people";

export interface AdminOverviewUserCounts {
  readonly total: number;
  readonly employee: number;
  readonly manager: number;
  readonly admin: number;
}

export interface AdminOverviewScenarioCounts {
  readonly total: number;
  readonly published: number;
  readonly draft: number;
}

export interface AdminOverviewActivity7d {
  readonly attempts: number;
  readonly bossChats: number;
  readonly activeUsers: number;
}

export interface AdminOverviewRecentAttempt {
  readonly id: string;
  readonly userId: string;
  readonly userName: string;
  readonly userAvatarKey: string;
  readonly scenarioId: string;
  readonly scenarioTitle: string;
  readonly categoryName: string;
  readonly score: number;
  readonly stars: number;
  readonly xpEarned: number;
  readonly completedAt: string;
}

export interface AdminOverviewTeamRow {
  readonly id: string;
  readonly name: string;
  readonly managerName: string | null;
  readonly memberCount: number;
  readonly assignmentCount: number;
}

export interface AdminOverviewData {
  readonly usersByRole: AdminOverviewUserCounts;
  readonly teamsCount: number;
  readonly scenarios: AdminOverviewScenarioCounts;
  readonly categoriesCount: number;
  readonly badgesCount: number;
  readonly activityLast7Days: AdminOverviewActivity7d;
  readonly recentAttempts: readonly AdminOverviewRecentAttempt[];
  readonly teamsAtAGlance: readonly AdminOverviewTeamRow[];
}

function buildMockOverview(): AdminOverviewData {
  const users = listMockUsers();
  const teams = listMockTeams();
  const scenarios = listMockScenarios();
  const categories = listMockCategories();
  const badges = listMockBadges();

  const usersByRole = users.reduce(
    (acc, user) => {
      if (user.role === Role.EMPLOYEE) acc.employee += 1;
      else if (user.role === Role.MANAGER) acc.manager += 1;
      else if (user.role === Role.ADMIN) acc.admin += 1;
      acc.total += 1;
      return acc;
    },
    { total: 0, employee: 0, manager: 0, admin: 0 },
  );

  const published = scenarios.filter((s) => s.isPublished).length;
  const draft = scenarios.length - published;

  const userById = new Map(users.map((u) => [u.id, u]));
  const memberCountByTeam = new Map<string, number>();
  for (const user of users) {
    if (user.teamId) {
      memberCountByTeam.set(user.teamId, (memberCountByTeam.get(user.teamId) ?? 0) + 1);
    }
  }

  const teamsAtAGlance: AdminOverviewTeamRow[] = [...teams]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((team) => ({
      id: team.id,
      name: team.name,
      managerName: team.managerId ? (userById.get(team.managerId)?.name ?? null) : null,
      memberCount: memberCountByTeam.get(team.id) ?? 0,
      assignmentCount: countMockTeamAssignments(team.id),
    }));

  const categoryById = new Map(categories.map((c) => [c.id, c.name]));
  const employees = users.filter((u) => u.role === Role.EMPLOYEE);
  const publishedScenarios = scenarios.filter((s) => s.isPublished);
  const today = todayISO();

  const sampleOffsets = [
    { daysAgo: 0, time: "11:20:00", score: 28, stars: 3, xpEarned: 45 },
    { daysAgo: 0, time: "09:45:00", score: 24, stars: 3, xpEarned: 40 },
    { daysAgo: 1, time: "16:15:00", score: 20, stars: 2, xpEarned: 30 },
    { daysAgo: 1, time: "14:05:00", score: 26, stars: 3, xpEarned: 40 },
    { daysAgo: 2, time: "17:30:00", score: 17, stars: 2, xpEarned: 25 },
    { daysAgo: 3, time: "12:10:00", score: 25, stars: 3, xpEarned: 40 },
    { daysAgo: 4, time: "15:50:00", score: 14, stars: 1, xpEarned: 15 },
    { daysAgo: 5, time: "10:30:00", score: 27, stars: 3, xpEarned: 45 },
  ];

  const recentAttempts: AdminOverviewRecentAttempt[] =
    employees.length > 0 && publishedScenarios.length > 0
      ? sampleOffsets.map((sample, idx) => {
          const emp = employees[idx % employees.length]!;
          const sc = publishedScenarios[idx % publishedScenarios.length]!;
          return {
            id: `att-mock-${idx + 1}`,
            userId: emp.id,
            userName: emp.name,
            userAvatarKey: emp.avatarKey,
            scenarioId: sc.id,
            scenarioTitle: sc.title,
            categoryName: categoryById.get(sc.categoryId) ?? "Training",
            score: sample.score,
            stars: sample.stars,
            xpEarned: sample.xpEarned,
            completedAt: `${addDays(today, -sample.daysAgo)}T${sample.time}+05:30`,
          };
        })
      : [];

  return {
    usersByRole,
    teamsCount: teams.length,
    scenarios: {
      total: scenarios.length,
      published,
      draft,
    },
    categoriesCount: categories.length,
    badgesCount: badges.length,
    activityLast7Days: {
      attempts: recentAttempts.length + 16,
      bossChats: Math.min(employees.length, 9),
      activeUsers: Math.min(users.length, Math.max(employees.length - 3, 1)),
    },
    recentAttempts,
    teamsAtAGlance,
  };
}

/**
 * Loads system-wide overview counts, 7-day activity, teams at a glance, and recent attempts.
 * Uses aggregate and bounded queries in real mode with zero N+1 loops.
 */
export async function loadAdminOverview(): Promise<AdminOverviewData> {
  await requireAdmin();

  if (process.env.DATA_SOURCE !== "real") {
    return buildMockOverview();
  }

  const { db } = await import("@/server/db");
  const now = new Date();
  const weekCutoff = new Date(now.getTime() - 7 * 86_400_000);

  const [
    roleGroups,
    teamsRaw,
    scenarioGroups,
    categoriesCount,
    badgesCount,
    attempts7d,
    bossChats7d,
    activeUsers7d,
    recentAttemptsRaw,
  ] = await Promise.all([
    db.user.groupBy({
      by: ["role"],
      _count: { id: true },
    }),
    db.team.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        manager: { select: { name: true } },
        _count: { select: { members: true, assignments: true } },
      },
    }),
    db.scenario.groupBy({
      by: ["isPublished"],
      _count: { id: true },
    }),
    db.category.count(),
    db.badge.count(),
    db.attempt.count({
      where: { finishedAt: { gte: weekCutoff } },
    }),
    db.roleplaySession.count({
      where: { startedAt: { gte: weekCutoff } },
    }),
    db.user.count({
      where: { lastActiveDate: { gte: weekCutoff } },
    }),
    db.attempt.findMany({
      where: { finishedAt: { not: null } },
      orderBy: { finishedAt: "desc" },
      take: 8,
      select: {
        id: true,
        score: true,
        stars: true,
        xpEarned: true,
        finishedAt: true,
        completedAt: true,
        user: { select: { id: true, name: true, avatarKey: true } },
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

  let employee = 0;
  let manager = 0;
  let admin = 0;
  for (const row of roleGroups) {
    if (row.role === Role.EMPLOYEE) employee = row._count.id;
    else if (row.role === Role.MANAGER) manager = row._count.id;
    else if (row.role === Role.ADMIN) admin = row._count.id;
  }

  let published = 0;
  let draft = 0;
  for (const row of scenarioGroups) {
    if (row.isPublished) published = row._count.id;
    else draft = row._count.id;
  }

  const teamsAtAGlance: AdminOverviewTeamRow[] = teamsRaw.map((t) => ({
    id: t.id,
    name: t.name,
    managerName: t.manager?.name ?? null,
    memberCount: t._count.members,
    assignmentCount: t._count.assignments,
  }));

  const recentAttempts: AdminOverviewRecentAttempt[] = recentAttemptsRaw.map((a) => ({
    id: a.id,
    userId: a.user.id,
    userName: a.user.name,
    userAvatarKey: a.user.avatarKey,
    scenarioId: a.scenario.id,
    scenarioTitle: a.scenario.title,
    categoryName: a.scenario.category.name,
    score: a.score,
    stars: a.stars,
    xpEarned: a.xpEarned,
    completedAt: (a.finishedAt ?? a.completedAt).toISOString(),
  }));

  return {
    usersByRole: {
      total: employee + manager + admin,
      employee,
      manager,
      admin,
    },
    teamsCount: teamsRaw.length,
    scenarios: {
      total: published + draft,
      published,
      draft,
    },
    categoriesCount,
    badgesCount,
    activityLast7Days: {
      attempts: attempts7d,
      bossChats: bossChats7d,
      activeUsers: activeUsers7d,
    },
    recentAttempts,
    teamsAtAGlance,
  };
}
