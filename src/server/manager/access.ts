import "server-only";

import { Role } from "@/generated/prisma/client";
import type { ManagerTeamSummary } from "@/lib/manager";
import type { Viewer } from "@/server/auth/session";
import { getMockAccessibleTeams } from "./mock";

export function toViewerRole(role: Role): "manager" | "admin" {
  return role === Role.ADMIN ? "admin" : "manager";
}

/** Single helper defining which teams a viewer may inspect or manage. */
export async function resolveAccessibleTeams(
  viewer: Viewer,
): Promise<ManagerTeamSummary[]> {
  if (viewer.role !== Role.ADMIN && viewer.role !== Role.MANAGER) {
    return [];
  }

  if (process.env.DATA_SOURCE !== "real") {
    return getMockAccessibleTeams(viewer);
  }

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

export async function canManageTeam(
  viewer: Viewer,
  teamId: string,
): Promise<boolean> {
  const teams = await resolveAccessibleTeams(viewer);
  return teams.some((t) => t.id === teamId);
}
