export type AdminPeopleRole = "EMPLOYEE" | "MANAGER" | "ADMIN";

export type AdminPeopleActionResult =
  | { readonly ok: true; readonly id?: string }
  | {
      readonly ok: false;
      readonly error: string;
      readonly fieldErrors?: Record<string, string>;
    };

export interface AdminPeopleTeamOption {
  readonly id: string;
  readonly name: string;
}

export interface AdminPeopleManagerOption {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: AdminPeopleRole;
  readonly avatarKey: string;
}

export interface AdminPeopleUserItem {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: AdminPeopleRole;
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

export interface AdminPeopleTeamItem {
  readonly id: string;
  readonly name: string;
  readonly managerId: string | null;
  readonly managerName: string | null;
  readonly managerEmail: string | null;
  readonly managerRole: AdminPeopleRole | null;
  readonly managerAvatarKey: string | null;
  readonly memberCount: number;
  readonly assignmentCount: number;
  readonly createdAt: string;
}

export type CreateUserFn = (input: {
  name: string;
  email: string;
  password: string;
  role: AdminPeopleRole;
  teamId: string | null;
}) => Promise<AdminPeopleActionResult>;

export type UpdateUserFn = (input: {
  userId: string;
  name: string;
  email: string;
  role: AdminPeopleRole;
  teamId: string | null;
}) => Promise<AdminPeopleActionResult>;

export type SetUserPasswordFn = (input: {
  userId: string;
  password: string;
}) => Promise<AdminPeopleActionResult>;

export type DeleteUserFn = (input: {
  userId: string;
}) => Promise<AdminPeopleActionResult>;

export type CreateTeamFn = (input: {
  name: string;
  managerId: string | null;
}) => Promise<AdminPeopleActionResult>;

export type UpdateTeamFn = (input: {
  teamId: string;
  name: string;
  managerId: string | null;
}) => Promise<AdminPeopleActionResult>;

export type DeleteTeamFn = (input: {
  teamId: string;
}) => Promise<AdminPeopleActionResult>;
