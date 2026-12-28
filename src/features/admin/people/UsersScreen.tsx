"use client";

import { useMemo, useState } from "react";
import { Avatar, Button, Chip } from "@/components/ui";
import {
  AdminConfirmDialog,
  AdminDataTable,
  AdminNotice,
  AdminPageHeader,
  type AdminTableColumn,
} from "@/features/admin";
import {
  ROLE_CHIP_TONE,
  ROLE_LABELS,
  canDeleteUser,
  deleteUserBlockedReason,
  filterUsers,
  formatDeleteUserDescription,
  matchesUserSearch,
  type UserRoleFilter,
  type UserTeamFilter,
} from "./people-helpers";
import { SetPasswordModal } from "./SetPasswordModal";
import type {
  AdminPeopleTeamOption,
  AdminPeopleUserItem,
  CreateUserFn,
  DeleteUserFn,
  SetUserPasswordFn,
  UpdateUserFn,
} from "./types";
import { UserFormModal } from "./UserFormModal";

export interface UsersScreenProps {
  users: readonly AdminPeopleUserItem[];
  teams: readonly AdminPeopleTeamOption[];
  onCreateUser: CreateUserFn;
  onUpdateUser: UpdateUserFn;
  onSetUserPassword: SetUserPasswordFn;
  onDeleteUser: DeleteUserFn;
}

export function UsersScreen({
  users,
  teams,
  onCreateUser,
  onUpdateUser,
  onSetUserPassword,
  onDeleteUser,
}: UsersScreenProps) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>("ALL");
  const [teamFilter, setTeamFilter] = useState<UserTeamFilter>("ALL");
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const [formState, setFormState] = useState<
    | { open: false }
    | { open: true; mode: "create"; user: null; key: number }
    | { open: true; mode: "edit"; user: AdminPeopleUserItem; key: number }
  >({ open: false });

  const [passwordModal, setPasswordModal] = useState<{
    open: boolean;
    user: AdminPeopleUserItem | null;
    key: number;
  }>({ open: false, user: null, key: 0 });

  const [deleteTarget, setDeleteTarget] = useState<AdminPeopleUserItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filteredUsers = useMemo(
    () => filterUsers(users, roleFilter, teamFilter),
    [users, roleFilter, teamFilter],
  );

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const result = await onDeleteUser({ userId: deleteTarget.id });
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      setNotice({
        tone: "success",
        message: `Deleted ${deleteTarget.name}.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Could not delete user. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const columns: readonly AdminTableColumn<AdminPeopleUserItem>[] = [
    {
      key: "name",
      header: "User",
      sortValue: (u) => u.name,
      cell: (u) => (
        <div className="flex items-center gap-3">
          <Avatar name={u.name} avatarKey={u.avatarKey} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-extrabold text-ink">{u.name}</span>
              {u.isSelf && <Chip tone="peach">You</Chip>}
            </div>
            <p className="truncate text-xs font-medium text-ink-soft">
              {u.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      sortValue: (u) => ROLE_LABELS[u.role],
      cell: (u) => (
        <div className="space-y-1">
          <Chip tone={ROLE_CHIP_TONE[u.role]}>{ROLE_LABELS[u.role]}</Chip>
          {u.managedTeamNames.length > 0 && (
            <p className="text-xs font-semibold text-ink-soft">
              Leads {u.managedTeamNames.join(", ")}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "team",
      header: "Team",
      sortValue: (u) => u.teamName ?? "~",
      cell: (u) =>
        u.teamName ? (
          <span className="font-bold text-ink">{u.teamName}</span>
        ) : (
          <span className="text-xs font-semibold text-ink-soft">No team</span>
        ),
    },
    {
      key: "xp",
      header: "Progress",
      align: "right",
      sortValue: (u) => u.xp,
      cell: (u) => (
        <div className="text-right tabular-nums">
          <span className="font-extrabold text-ink">Lv {u.level}</span>
          <span className="ml-1.5 text-xs font-semibold text-ink-soft">
            {u.xp.toLocaleString()} XP
          </span>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (u) => {
        const deletable = canDeleteUser(u);
        const blockedReason = deleteUserBlockedReason(u);
        return (
          <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() =>
                setFormState({
                  open: true,
                  mode: "edit",
                  user: u,
                  key: Date.now(),
                })
              }
              className="min-h-8 rounded-pill bg-cream px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() =>
                setPasswordModal({
                  open: true,
                  user: u,
                  key: Date.now(),
                })
              }
              className="min-h-8 rounded-pill bg-cream px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              Set password
            </button>
            <button
              type="button"
              disabled={!deletable}
              title={blockedReason ?? `Delete ${u.name}`}
              onClick={() => {
                setDeleteError(null);
                setDeleteTarget(u);
              }}
              className="min-h-8 rounded-pill bg-muted px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-colors hover:bg-peach focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink disabled:pointer-events-none disabled:opacity-40"
            >
              Delete
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Users]"
        subtitle="Manage employees, managers, admins, and team assignments."
        actions={
          <Button
            type="button"
            variant="ink"
            size="md"
            onClick={() =>
              setFormState({
                open: true,
                mode: "create",
                user: null,
                key: Date.now(),
              })
            }
          >
            Add user
          </Button>
        }
      />

      {notice && (
        <AdminNotice
          tone={notice.tone}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      )}

      <AdminDataTable
        title="Users"
        description="Search by name or email, or filter by role and team."
        ariaLabel="Users directory"
        rows={filteredUsers}
        columns={columns}
        getRowKey={(u) => u.id}
        search={search}
        onSearchChange={setSearch}
        searchFn={matchesUserSearch}
        searchPlaceholder="Search name or email"
        searchLabel="Search users"
        initialSort={{ key: "name", dir: "asc" }}
        emptyMessage="No users match the selected filters."
        noResultsMessage="No matching users found."
        toolbar={
          <>
            <label htmlFor="users-role-filter" className="sr-only">
              Filter by role
            </label>
            <select
              id="users-role-filter"
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as UserRoleFilter)}
              className="min-h-10 rounded-pill border border-muted bg-cream px-3.5 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              <option value="ALL">All roles</option>
              <option value="ADMIN">Admin</option>
              <option value="MANAGER">Manager</option>
              <option value="EMPLOYEE">Employee</option>
            </select>

            <label htmlFor="users-team-filter" className="sr-only">
              Filter by team
            </label>
            <select
              id="users-team-filter"
              aria-label="Filter by team"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="min-h-10 rounded-pill border border-muted bg-cream px-3.5 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              <option value="ALL">All teams</option>
              <option value="UNASSIGNED">No team</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </>
        }
      />

      {formState.open && (
        <UserFormModal
          key={formState.key}
          open
          mode={formState.mode}
          user={formState.user}
          teams={teams}
          onClose={() => setFormState({ open: false })}
          onCreateUser={onCreateUser}
          onUpdateUser={onUpdateUser}
          onSuccess={(message) => setNotice({ tone: "success", message })}
        />
      )}

      {passwordModal.open && (
        <SetPasswordModal
          key={passwordModal.key}
          open
          user={passwordModal.user}
          onClose={() =>
            setPasswordModal({ open: false, user: null, key: 0 })
          }
          onSetPassword={onSetUserPassword}
          onSuccess={(message) => setNotice({ tone: "success", message })}
        />
      )}

      <AdminConfirmDialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title={deleteTarget ? `Delete ${deleteTarget.name}` : "Delete user"}
        description={
          deleteTarget ? formatDeleteUserDescription(deleteTarget) : ""
        }
        confirmLabel="Delete user"
        loading={deleting}
        error={deleteError}
      />
    </main>
  );
}
