import type { ChipTone } from "@/components/ui";
import type {
  AdminPeopleRole,
  AdminPeopleTeamItem,
  AdminPeopleUserItem,
} from "./types";

export const ROLE_LABELS: Record<AdminPeopleRole, string> = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
};

export const ROLE_CHIP_TONE: Record<AdminPeopleRole, ChipTone> = {
  ADMIN: "lav",
  MANAGER: "sky",
  EMPLOYEE: "lime",
};

export type UserRoleFilter = "ALL" | AdminPeopleRole;
export type UserTeamFilter = "ALL" | "UNASSIGNED" | string;

export function filterUsers(
  users: readonly AdminPeopleUserItem[],
  roleFilter: UserRoleFilter,
  teamFilter: UserTeamFilter,
): AdminPeopleUserItem[] {
  return users.filter((user) => {
    if (roleFilter !== "ALL" && user.role !== roleFilter) {
      return false;
    }
    if (teamFilter === "UNASSIGNED") {
      return user.teamId === null;
    }
    if (teamFilter !== "ALL" && user.teamId !== teamFilter) {
      return false;
    }
    return true;
  });
}

export function matchesUserSearch(
  user: AdminPeopleUserItem,
  query: string,
): boolean {
  const name = user.name.toLowerCase();
  const email = user.email.toLowerCase();
  const team = (user.teamName ?? "").toLowerCase();
  const role = ROLE_LABELS[user.role].toLowerCase();
  return (
    name.includes(query) ||
    email.includes(query) ||
    team.includes(query) ||
    role.includes(query)
  );
}

export function canDeleteUser(user: AdminPeopleUserItem): boolean {
  return !user.isSelf && !user.isLastAdmin;
}

export function deleteUserBlockedReason(user: AdminPeopleUserItem): string | null {
  if (user.isSelf) return "You cannot delete your own account";
  if (user.isLastAdmin) return "The last admin cannot be deleted";
  return null;
}

export function formatDeleteUserDescription(user: AdminPeopleUserItem): string {
  const base = `Permanently delete ${user.name} (${user.email})?`;
  const parts: string[] = [
    base,
    "Any assignments they created will be reassigned to your account.",
  ];
  if (user.managedTeamNames.length > 0) {
    parts.push(
      `They will also be removed as manager of ${user.managedTeamNames.join(", ")}.`,
    );
  }
  return parts.join(" ");
}

export function formatDeleteTeamDescription(team: AdminPeopleTeamItem): string {
  const assignmentWord =
    team.assignmentCount === 1 ? "assignment" : "assignments";
  const memberWord = team.memberCount === 1 ? "member" : "members";
  return `Deleting "${team.name}" will permanently delete ${team.assignmentCount} ${assignmentWord} and leave ${team.memberCount} ${memberWord} without a team.`;
}

export function matchesTeamSearch(
  team: AdminPeopleTeamItem,
  query: string,
): boolean {
  const name = team.name.toLowerCase();
  const manager = (team.managerName ?? "").toLowerCase();
  const managerEmail = (team.managerEmail ?? "").toLowerCase();
  return (
    name.includes(query) ||
    manager.includes(query) ||
    managerEmail.includes(query)
  );
}
