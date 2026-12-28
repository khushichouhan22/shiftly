import "server-only";

import { Role } from "@/generated/prisma/client";
import { requireAdmin } from "@/server/admin/guard";
import {
  countMockTeamAssignments,
  countMockTeamMembers,
  listMockTeams,
  listMockUsers,
} from "@/server/admin/mock/people";
import type {
  AdminManagerOption,
  AdminTeamOption,
  AdminTeamRow,
  AdminTeamsPageData,
  AdminUserRow,
  AdminUsersPageData,
} from "./types";

function compareByName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

export async function loadAdminUsers(): Promise<AdminUsersPageData> {
  const viewer = await requireAdmin();

  if (process.env.DATA_SOURCE !== "real") {
    const rawUsers = listMockUsers();
    const rawTeams = listMockTeams();
    const teamNameById = new Map(rawTeams.map((t) => [t.id, t.name]));
    const managedTeamsByUserId = new Map<string, string[]>();
    for (const team of rawTeams) {
      if (team.managerId) {
        const list = managedTeamsByUserId.get(team.managerId) ?? [];
        list.push(team.name);
        managedTeamsByUserId.set(team.managerId, list);
      }
    }

    const adminCount = rawUsers.filter((u) => u.role === Role.ADMIN).length;
    const users: AdminUserRow[] = [...rawUsers]
      .sort(compareByName)
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        avatarKey: u.avatarKey,
        teamId: u.teamId,
        teamName: u.teamId ? (teamNameById.get(u.teamId) ?? null) : null,
        xp: u.xp,
        level: u.level,
        currentStreak: u.currentStreak,
        createdAt: u.createdAt,
        isSelf: u.id === viewer.id,
        isLastAdmin: u.role === Role.ADMIN && adminCount <= 1,
        managedTeamNames: (managedTeamsByUserId.get(u.id) ?? []).sort((a, b) =>
          a.localeCompare(b, undefined, { sensitivity: "base" }),
        ),
      }));

    const teams: AdminTeamOption[] = [...rawTeams]
      .sort(compareByName)
      .map((t) => ({ id: t.id, name: t.name }));

    return {
      currentAdminId: viewer.id,
      users,
      teams,
    };
  }

  const { db } = await import("@/server/db");
  const [rawUsers, rawTeams] = await Promise.all([
    db.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarKey: true,
        teamId: true,
        xp: true,
        level: true,
        currentStreak: true,
        createdAt: true,
        team: { select: { name: true } },
        managedTeams: { select: { name: true }, orderBy: { name: "asc" } },
      },
      orderBy: { name: "asc" },
    }),
    db.team.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const adminCount = rawUsers.filter((u) => u.role === Role.ADMIN).length;
  const users: AdminUserRow[] = rawUsers.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    avatarKey: u.avatarKey,
    teamId: u.teamId,
    teamName: u.team?.name ?? null,
    xp: u.xp,
    level: u.level,
    currentStreak: u.currentStreak,
    createdAt: u.createdAt.toISOString(),
    isSelf: u.id === viewer.id,
    isLastAdmin: u.role === Role.ADMIN && adminCount <= 1,
    managedTeamNames: u.managedTeams.map((t) => t.name),
  }));

  return {
    currentAdminId: viewer.id,
    users,
    teams: rawTeams,
  };
}

export async function loadAdminTeams(): Promise<AdminTeamsPageData> {
  await requireAdmin();

  if (process.env.DATA_SOURCE !== "real") {
    const rawTeams = listMockTeams();
    const rawUsers = listMockUsers();
    const userById = new Map(rawUsers.map((u) => [u.id, u]));

    const teams: AdminTeamRow[] = [...rawTeams]
      .sort(compareByName)
      .map((t) => {
        const manager = t.managerId ? (userById.get(t.managerId) ?? null) : null;
        return {
          id: t.id,
          name: t.name,
          managerId: manager?.id ?? null,
          managerName: manager?.name ?? null,
          managerEmail: manager?.email ?? null,
          managerRole: manager?.role ?? null,
          managerAvatarKey: manager?.avatarKey ?? null,
          memberCount: countMockTeamMembers(t.id),
          assignmentCount: countMockTeamAssignments(t.id),
          createdAt: t.createdAt,
        };
      });

    const eligibleManagers: AdminManagerOption[] = rawUsers
      .filter((u) => u.role === Role.MANAGER || u.role === Role.ADMIN)
      .sort(compareByName)
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        avatarKey: u.avatarKey,
      }));

    return { teams, eligibleManagers };
  }

  const { db } = await import("@/server/db");
  const [rawTeams, rawManagers] = await Promise.all([
    db.team.findMany({
      select: {
        id: true,
        name: true,
        managerId: true,
        createdAt: true,
        manager: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            avatarKey: true,
          },
        },
        _count: {
          select: {
            members: true,
            assignments: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    db.user.findMany({
      where: {
        role: { in: [Role.MANAGER, Role.ADMIN] },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarKey: true,
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const teams: AdminTeamRow[] = rawTeams.map((t) => ({
    id: t.id,
    name: t.name,
    managerId: t.manager?.id ?? null,
    managerName: t.manager?.name ?? null,
    managerEmail: t.manager?.email ?? null,
    managerRole: t.manager?.role ?? null,
    managerAvatarKey: t.manager?.avatarKey ?? null,
    memberCount: t._count.members,
    assignmentCount: t._count.assignments,
    createdAt: t.createdAt.toISOString(),
  }));

  return {
    teams,
    eligibleManagers: rawManagers,
  };
}
