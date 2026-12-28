import "server-only";

import {
  bestStars,
  ME_ID,
  state as mockEmployeeState,
} from "@/data/mock/state";
import type {
  MyAssignment,
  MyAssignmentsView,
  MyAssignmentStatus,
} from "@/lib/assignments";
import type { Stars } from "@/lib/gamification";
import {
  attemptScorePct,
  evaluateMemberAssignment,
  plainTitle,
  toIstDateISO,
  type AssignmentAttemptInput,
  type ManagerAssignmentStatus,
} from "@/lib/manager";
import { todayISO } from "@/lib/time";
import type { CategoryKey } from "@/lib/types";
import {
  getMockCategory as getMockAdminCategory,
  getMockScenario as getMockAdminScenario,
} from "@/server/admin/mock/content";
import {
  getMockTeam,
  getMockUser,
  listMockTeams,
} from "@/server/admin/mock/people";
import {
  getMockMemberTeamId,
  getMockScenario as getMockManagerScenario,
  getMockTeamAssignmentAttempts,
  getMockTeamNameById,
  listMockAssignmentsForTeam,
  sameMockTeamId,
} from "@/server/manager/mock";
import { isLevelLocked } from "@/server/training/scoring";

const STATUS_ORDER: Record<MyAssignmentStatus, number> = {
  overdue: 0,
  todo: 1,
  done: 2,
};

function mapAssignmentStatus(status: ManagerAssignmentStatus): MyAssignmentStatus {
  if (status === "done") return "done";
  if (status === "overdue") return "overdue";
  return "todo";
}

function sortMyAssignments(items: MyAssignment[]): MyAssignment[] {
  return items.sort((a, b) => {
    const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    const dueDiff =
      a.status === "done"
        ? b.dueDate.localeCompare(a.dueDate)
        : a.dueDate.localeCompare(b.dueDate);
    if (dueDiff !== 0) return dueDiff;
    const titleDiff = a.title.localeCompare(b.title);
    if (titleDiff !== 0) return titleDiff;
    return a.id.localeCompare(b.id);
  });
}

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

function computeLocked(
  level: number,
  starsPerLevel: Record<number, Stars>,
): boolean {
  if (level >= 1 && level <= 5) {
    return isLevelLocked(level as 1 | 2 | 3 | 4 | 5, starsPerLevel);
  }
  return false;
}

function resolveMockUserTeam(
  userId: string,
): { teamId: string; teamName: string } | null {
  const mockUser = getMockUser(userId);
  if (mockUser) {
    if (!mockUser.teamId) return null;
    const team =
      getMockTeam(mockUser.teamId) ??
      listMockTeams().find((t) => sameMockTeamId(t.id, mockUser.teamId!));
    const teamName = team?.name ?? getMockTeamNameById(mockUser.teamId);
    return teamName ? { teamId: mockUser.teamId, teamName } : null;
  }

  if (userId === ME_ID) {
    return {
      teamId: "team-support-a",
      teamName: mockEmployeeState.user.teamName,
    };
  }

  const mgrMemberTeamId = getMockMemberTeamId(userId);
  if (mgrMemberTeamId) {
    const team = listMockTeams().find((t) =>
      sameMockTeamId(t.id, mgrMemberTeamId),
    );
    const teamName = team?.name ?? getMockTeamNameById(mgrMemberTeamId);
    return teamName ? { teamId: mgrMemberTeamId, teamName } : null;
  }

  return null;
}

function mockStarsForCategory(categoryKey: CategoryKey): Record<number, Stars> {
  return {
    1: bestStars(categoryKey, 1),
    2: bestStars(categoryKey, 2),
    3: bestStars(categoryKey, 3),
    4: bestStars(categoryKey, 4),
    5: bestStars(categoryKey, 5),
  };
}

function loadMockMyAssignments(userId: string): MyAssignmentsView {
  const teamInfo = resolveMockUserTeam(userId);
  if (!teamInfo) {
    return { teamName: null, items: [] };
  }

  const today = todayISO();
  const assignments = listMockAssignmentsForTeam(teamInfo.teamId);
  const attempts = getMockTeamAssignmentAttempts(today);
  const items: MyAssignment[] = [];

  for (const a of assignments) {
    const adminSc = getMockAdminScenario(a.scenarioId);
    const adminCat = adminSc ? getMockAdminCategory(adminSc.categoryId) : null;
    const mgrSc = !adminSc ? getMockManagerScenario(a.scenarioId) : null;

    let title: string;
    let categoryKey: CategoryKey;
    let categoryName: string;
    let level: number;

    if (adminSc && adminCat) {
      title = plainTitle(adminSc.title);
      categoryKey = adminCat.slug as CategoryKey;
      categoryName = adminCat.name;
      level = adminSc.level;
    } else if (mgrSc) {
      title = plainTitle(mgrSc.title);
      categoryKey = mgrSc.categoryKey;
      categoryName = mgrSc.categoryName;
      level = mgrSc.level;
    } else {
      continue;
    }

    const progress = evaluateMemberAssignment(
      { scenarioId: a.scenarioId, dueDate: a.dueDate, createdAt: a.createdAt },
      userId,
      attempts,
      today,
    );
    const status = mapAssignmentStatus(progress.status);

    items.push({
      id: a.id,
      scenarioId: a.scenarioId,
      title,
      categoryKey,
      categoryName,
      level,
      dueDate: a.dueDate,
      status,
      scorePct: status === "done" ? progress.bestScore : null,
      locked: computeLocked(level, mockStarsForCategory(categoryKey)),
    });
  }

  return {
    teamName: teamInfo.teamName,
    items: sortMyAssignments(items),
  };
}

export async function loadMyAssignments(
  userId: string,
): Promise<MyAssignmentsView> {
  if (process.env.DATA_SOURCE !== "real") {
    return loadMockMyAssignments(userId);
  }

  const { db } = await import("@/server/db");
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      teamId: true,
      team: { select: { id: true, name: true } },
    },
  });

  if (!user || !user.teamId || !user.team) {
    return { teamName: null, items: [] };
  }

  const [assignmentsRaw, attemptsRaw] = await Promise.all([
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
            level: true,
            categoryId: true,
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
    db.attempt.findMany({
      where: { userId: user.id, finishedAt: { not: null } },
      select: {
        scenarioId: true,
        score: true,
        stars: true,
        finishedAt: true,
        scenario: {
          select: {
            categoryId: true,
            level: true,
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

  if (assignmentsRaw.length === 0) {
    return { teamName: user.team.name, items: [] };
  }

  const maxPointsByScenario = new Map<string, number>();
  for (const a of assignmentsRaw) {
    maxPointsByScenario.set(a.scenarioId, maxPointsForSteps(a.scenario.steps));
  }

  const starsByCategory = new Map<string, Record<number, Stars>>();
  const assignmentAttempts: AssignmentAttemptInput[] = [];

  for (const att of attemptsRaw) {
    const catId = att.scenario.categoryId;
    const lvl = att.scenario.level;
    if (lvl >= 1 && lvl <= 4) {
      const rec = starsByCategory.get(catId) ?? {
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
      };
      rec[lvl] = Math.max(rec[lvl] ?? 0, att.stars) as Stars;
      starsByCategory.set(catId, rec);
    }

    const maxPts =
      maxPointsByScenario.get(att.scenarioId) ??
      maxPointsForSteps(att.scenario.steps ?? []);
    assignmentAttempts.push({
      userId: user.id,
      scenarioId: att.scenarioId,
      finishedAt: att.finishedAt,
      scorePct: attemptScorePct(att.score, maxPts),
    });
  }

  const today = todayISO();
  const items: MyAssignment[] = assignmentsRaw.map((a) => {
    const dueDate = toIstDateISO(a.dueDate);
    const progress = evaluateMemberAssignment(
      { scenarioId: a.scenarioId, dueDate, createdAt: a.createdAt },
      user.id,
      assignmentAttempts,
      today,
    );
    const status = mapAssignmentStatus(progress.status);
    const level = a.scenario.level;
    const starsPerLevel = starsByCategory.get(a.scenario.categoryId) ?? {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    return {
      id: a.id,
      scenarioId: a.scenarioId,
      title: plainTitle(a.scenario.title),
      categoryKey: a.scenario.category.slug as CategoryKey,
      categoryName: a.scenario.category.name,
      level,
      dueDate,
      status,
      scorePct: status === "done" ? progress.bestScore : null,
      locked: computeLocked(level, starsPerLevel),
    };
  });

  return {
    teamName: user.team.name,
    items: sortMyAssignments(items),
  };
}
