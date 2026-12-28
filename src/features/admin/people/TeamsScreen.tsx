"use client";

import { useState } from "react";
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
  formatDeleteTeamDescription,
  matchesTeamSearch,
} from "./people-helpers";
import { TeamFormModal } from "./TeamFormModal";
import type {
  AdminPeopleManagerOption,
  AdminPeopleTeamItem,
  CreateTeamFn,
  DeleteTeamFn,
  UpdateTeamFn,
} from "./types";

export interface TeamsScreenProps {
  teams: readonly AdminPeopleTeamItem[];
  eligibleManagers: readonly AdminPeopleManagerOption[];
  onCreateTeam: CreateTeamFn;
  onUpdateTeam: UpdateTeamFn;
  onDeleteTeam: DeleteTeamFn;
}

export function TeamsScreen({
  teams,
  eligibleManagers,
  onCreateTeam,
  onUpdateTeam,
  onDeleteTeam,
}: TeamsScreenProps) {
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const [formState, setFormState] = useState<
    | { open: false }
    | { open: true; mode: "create"; team: null; key: number }
    | { open: true; mode: "edit"; team: AdminPeopleTeamItem; key: number }
  >({ open: false });

  const [deleteTarget, setDeleteTarget] = useState<AdminPeopleTeamItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const result = await onDeleteTeam({ teamId: deleteTarget.id });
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
          : "Could not delete team. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const columns: readonly AdminTableColumn<AdminPeopleTeamItem>[] = [
    {
      key: "name",
      header: "Team",
      sortValue: (t) => t.name,
      cell: (t) => (
        <span className="font-extrabold text-ink">{t.name}</span>
      ),
    },
    {
      key: "manager",
      header: "Manager",
      sortValue: (t) => t.managerName ?? "~",
      cell: (t) =>
        t.managerName && t.managerRole ? (
          <div className="flex items-center gap-2.5">
            <Avatar
              name={t.managerName}
              avatarKey={t.managerAvatarKey ?? "buddy-1"}
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-bold text-ink">
                  {t.managerName}
                </span>
                <Chip tone={ROLE_CHIP_TONE[t.managerRole]}>
                  {ROLE_LABELS[t.managerRole]}
                </Chip>
              </div>
              {t.managerEmail && (
                <p className="truncate text-xs font-medium text-ink-soft">
                  {t.managerEmail}
                </p>
              )}
            </div>
          </div>
        ) : (
          <span className="text-xs font-semibold text-ink-soft">
            Unassigned
          </span>
        ),
    },
    {
      key: "members",
      header: "Members",
      align: "right",
      sortValue: (t) => t.memberCount,
      cell: (t) => (
        <span className="font-extrabold text-ink tabular-nums">
          {t.memberCount}
        </span>
      ),
    },
    {
      key: "assignments",
      header: "Assignments",
      align: "right",
      sortValue: (t) => t.assignmentCount,
      cell: (t) => (
        <span className="font-bold text-ink-soft tabular-nums">
          {t.assignmentCount}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (t) => (
        <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() =>
              setFormState({
                open: true,
                mode: "edit",
                team: t,
                key: Date.now(),
              })
            }
            className="min-h-8 rounded-pill bg-cream px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(t);
            }}
            className="min-h-8 rounded-pill bg-muted px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-colors hover:bg-peach focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Teams]"
        subtitle="Create teams, assign team managers, and manage memberships."
        actions={
          <Button
            type="button"
            variant="ink"
            size="md"
            onClick={() =>
              setFormState({
                open: true,
                mode: "create",
                team: null,
                key: Date.now(),
              })
            }
          >
            Add team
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
        title="Teams"
        description="View member counts, assignments, and assigned managers."
        ariaLabel="Teams directory"
        rows={teams}
        columns={columns}
        getRowKey={(t) => t.id}
        search={search}
        onSearchChange={setSearch}
        searchFn={matchesTeamSearch}
        searchPlaceholder="Search team or manager"
        searchLabel="Search teams"
        initialSort={{ key: "name", dir: "asc" }}
        emptyMessage="No teams created yet."
        noResultsMessage="No matching teams found."
      />

      {formState.open && (
        <TeamFormModal
          key={formState.key}
          open
          mode={formState.mode}
          team={formState.team}
          eligibleManagers={eligibleManagers}
          onClose={() => setFormState({ open: false })}
          onCreateTeam={onCreateTeam}
          onUpdateTeam={onUpdateTeam}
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
        title={deleteTarget ? `Delete ${deleteTarget.name}` : "Delete team"}
        description={
          deleteTarget ? formatDeleteTeamDescription(deleteTarget) : ""
        }
        confirmLabel="Delete team"
        loading={deleting}
        error={deleteError}
      />
    </main>
  );
}
