import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { registerMockIdentity } from "@/data/mock";
import { auth } from "./index";
import type { Role } from "@/generated/prisma/client";

export const STALE_SESSION_ROUTE = "/api/auth/clear-session";

const readUserRoleAndTeam = cache(async (userId: string) => {
  const { db } = await import("@/server/db");
  return db.user.findUnique({
    where: { id: userId },
    select: { role: true, teamId: true },
  });
});

export interface Viewer {
  id: string;
  name: string;
  role: Role;
  teamId: string | null;
  avatarKey: string;
}

export async function getViewer(): Promise<Viewer | null> {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  let role = session.user.role;
  let teamId = session.user.teamId ?? null;

  if (process.env.DATA_SOURCE === "real") {
    const dbUser = await readUserRoleAndTeam(session.user.id);
    if (!dbUser || dbUser.role !== session.user.role) {
      redirect(STALE_SESSION_ROUTE);
    }
    role = dbUser.role;
    teamId = dbUser.teamId;
  }

  const viewer: Viewer = {
    id: session.user.id,
    name: session.user.name ?? "",
    role,
    teamId,
    avatarKey: session.user.avatarKey ?? "buddy-1",
  };
  registerMockIdentity(viewer.id, { name: viewer.name, avatarKey: viewer.avatarKey });
  return viewer;
}

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) {
    redirect("/login");
  }
  return viewer;
}

export async function requireRole(...roles: Role[]): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!roles.includes(viewer.role)) {
    redirect("/");
  }
  return viewer;
}
