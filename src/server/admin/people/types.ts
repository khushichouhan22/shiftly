import type { Role } from "@/generated/prisma/client";

export interface AdminTeamOption {
  readonly id: string;
  readonly name: string;
}

export interface AdminManagerOption {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: Role;
  readonly avatarKey: string;
}

export interface AdminUserRow {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: Role;
  readonly avatarKey: string;
  readonly teamId: string | null;
  readonly teamName: string | null;
  readonly xp: number;
  readonly level: number;
  readonly currentStreak: number;
  readonly createdAt: string;
  readonly isSelf: boolean;
  readonly isLastAdmin: boolean;
  readonly managedTeamNames: readonly string[];
}

export interface AdminUsersPageData {
  readonly currentAdminId: string;
  readonly users: readonly AdminUserRow[];
  readonly teams: readonly AdminTeamOption[];
}

export interface AdminTeamRow {
  readonly id: string;
  readonly name: string;
  readonly managerId: string | null;
  readonly managerName: string | null;
  readonly managerEmail: string | null;
  readonly managerRole: Role | null;
  readonly managerAvatarKey: string | null;
  readonly memberCount: number;
  readonly assignmentCount: number;
  readonly createdAt: string;
}

export interface AdminTeamsPageData {
  readonly teams: readonly AdminTeamRow[];
  readonly eligibleManagers: readonly AdminManagerOption[];
}
