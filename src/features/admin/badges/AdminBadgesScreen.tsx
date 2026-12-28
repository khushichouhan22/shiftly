"use client";

import { useState } from "react";
import { Button, Card, Chip, GameObject } from "@/components/ui";
import {
  AdminConfirmDialog,
  AdminDataTable,
  AdminNotice,
  AdminPageHeader,
  type AdminTableColumn,
} from "@/features/admin";
import { BadgeFormModal } from "./BadgeFormModal";
import {
  formatBadgeRuleSummary,
  getBadgeRuleOption,
  resolveGameObject,
} from "./constants";
import type {
  AdminBadgeRow,
  BadgeActionResult,
  CreateBadgeInput,
  DeleteBadgeInput,
  UpdateBadgeInput,
} from "./types";

export interface AdminBadgesScreenProps {
  initialBadges: readonly AdminBadgeRow[];
  onCreateBadge: (input: CreateBadgeInput) => Promise<BadgeActionResult<AdminBadgeRow>>;
  onUpdateBadge: (input: UpdateBadgeInput) => Promise<BadgeActionResult<AdminBadgeRow>>;
  onDeleteBadge: (input: DeleteBadgeInput) => Promise<BadgeActionResult>;
}

export function deleteBadgeConfirmDescription(
  badge: Pick<AdminBadgeRow, "name" | "earnedCount">,
): string {
  if (badge.earnedCount === 0) {
    return `Delete "${badge.name}"? Nobody has earned this badge yet. This action cannot be undone.`;
  }
  if (badge.earnedCount === 1) {
    return `Delete "${badge.name}"? This will remove it from the 1 user who earned it. This action cannot be undone.`;
  }
  return `Delete "${badge.name}"? This will remove it from all ${badge.earnedCount} users who earned it. This action cannot be undone.`;
}

export function AdminBadgesScreen({
  initialBadges,
  onCreateBadge,
  onUpdateBadge,
  onDeleteBadge,
}: AdminBadgesScreenProps) {
  const [badges, setBadges] = useState<readonly AdminBadgeRow[]>(initialBadges);
  const [prevInitialBadges, setPrevInitialBadges] = useState(initialBadges);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingBadge, setEditingBadge] = useState<AdminBadgeRow | null>(null);
  const [deletingBadge, setDeletingBadge] = useState<AdminBadgeRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  if (prevInitialBadges !== initialBadges) {
    setPrevInitialBadges(initialBadges);
    setBadges(initialBadges);
  }

  const totalAwards = badges.reduce((sum, b) => sum + b.earnedCount, 0);

  function openCreate() {
    setEditingBadge(null);
    setModalMode("create");
  }

  function openEdit(badge: AdminBadgeRow) {
    setEditingBadge(badge);
    setModalMode("edit");
  }

  function handleSaved(saved: AdminBadgeRow, mode: "create" | "edit") {
    setBadges((prev) =>
      mode === "create"
        ? [...prev, saved]
        : prev.map((b) => (b.id === saved.id ? saved : b)),
    );
    setModalMode(null);
    setEditingBadge(null);
    setNotice({
      tone: "success",
      message:
        mode === "create"
          ? `Created badge "${saved.name}".`
          : `Saved changes to "${saved.name}".`,
    });
  }

  async function handleConfirmDelete() {
    if (!deletingBadge) return;
    setDeleteLoading(true);
    setDeleteError(null);

    try {
      const result = await onDeleteBadge({ id: deletingBadge.id });
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }

      const removedName = deletingBadge.name;
      const removedId = deletingBadge.id;
      setBadges((prev) => prev.filter((b) => b.id !== removedId));
      setDeletingBadge(null);
      setNotice({
        tone: "success",
        message: `Deleted badge "${removedName}".`,
      });
    } catch {
      setDeleteError("Could not delete badge. Please try again.");
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns: readonly AdminTableColumn<AdminBadgeRow>[] = [
    {
      key: "name",
      header: "Badge",
      sortValue: (row) => row.name,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="grid size-12 flex-none place-items-center rounded-2xl bg-lav/40">
            <GameObject name={resolveGameObject(row.objectKey)} size={38} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-ink">{row.name}</span>
              <span className="rounded-pill bg-cream px-2 py-0.5 font-mono text-[11px] font-bold text-ink-soft">
                {row.key}
              </span>
            </div>
            <p className="mt-0.5 max-w-md text-xs font-semibold text-ink-soft">
              {row.description}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "rule",
      header: "Unlock rule",
      sortValue: (row) => row.ruleType,
      cell: (row) => {
        const option = getBadgeRuleOption(row.ruleType);
        return (
          <div>
            <p className="font-bold text-ink">
              {formatBadgeRuleSummary(row.ruleType, row.ruleValue)}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-ink-soft">
              {option ? row.ruleType : `Unknown rule: ${row.ruleType}`}
            </p>
          </div>
        );
      },
    },
    {
      key: "earnedCount",
      header: "Earned by",
      align: "right",
      sortValue: (row) => row.earnedCount,
      cell: (row) => (
        <Chip tone={row.earnedCount > 0 ? "lime" : "paper"} className="tabular-nums">
          {row.earnedCount} {row.earnedCount === 1 ? "user" : "users"}
        </Chip>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="paper"
            size="sm"
            onClick={() => openEdit(row)}
            className="border border-muted"
          >
            Edit
          </Button>
          <Button
            type="button"
            variant="paper"
            size="sm"
            onClick={() => {
              setDeleteError(null);
              setDeletingBadge(row);
            }}
            className="border border-red/30 bg-peach/50! text-ink hover:bg-peach!"
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Badges]"
        subtitle="Define achievement badges, 3D icons, and unlock rules evaluated on learner progress."
        actions={
          <Button type="button" variant="ink" size="md" onClick={openCreate}>
            New badge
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

      <section
        aria-label="Badge summary"
        className="grid grid-cols-3 gap-4"
      >
        <Card tone="paper" padding="md" className="rounded-card">
          <span className="text-xs font-extrabold tracking-[0.06em] text-ink-soft uppercase">
            Total badges
          </span>
          <p className="mt-2 text-3xl leading-none font-extrabold tabular-nums">
            {badges.length}
          </p>
        </Card>
        <Card tone="lav" padding="md" className="rounded-card">
          <span className="text-xs font-extrabold tracking-[0.06em] text-ink/75 uppercase">
            Total awards earned
          </span>
          <p className="mt-2 text-3xl leading-none font-extrabold tabular-nums">
            {totalAwards}
          </p>
        </Card>
        <Card tone="lime" padding="md" className="rounded-card">
          <span className="text-xs font-extrabold tracking-[0.06em] text-ink/75 uppercase">
            Badges earned by 1+ users
          </span>
          <p className="mt-2 text-3xl leading-none font-extrabold tabular-nums">
            {badges.filter((b) => b.earnedCount > 0).length}
          </p>
        </Card>
      </section>

      <AdminDataTable
        title="All badges"
        description="Keys are immutable after creation. Deleting a badge removes it from every learner who earned it."
        ariaLabel="Achievement badges"
        rows={badges}
        columns={columns}
        getRowKey={(row) => row.id}
        searchFn={(row, q) =>
          row.name.toLowerCase().includes(q) ||
          row.key.toLowerCase().includes(q) ||
          row.description.toLowerCase().includes(q) ||
          row.ruleType.toLowerCase().includes(q)
        }
        searchPlaceholder="Search badges..."
        searchLabel="Search badges"
        emptyMessage="No badges defined yet. Create the first badge to reward learners."
        noResultsMessage="No badges match your search."
      />

      <BadgeFormModal
        open={modalMode !== null}
        mode={modalMode ?? "create"}
        badge={editingBadge}
        onClose={() => {
          setModalMode(null);
          setEditingBadge(null);
        }}
        onCreate={onCreateBadge}
        onUpdate={onUpdateBadge}
        onSaved={handleSaved}
      />

      <AdminConfirmDialog
        open={deletingBadge !== null}
        onClose={() => {
          if (!deleteLoading) {
            setDeletingBadge(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title={deletingBadge ? `Delete "${deletingBadge.name}"` : "Delete badge"}
        description={
          deletingBadge ? deleteBadgeConfirmDescription(deletingBadge) : ""
        }
        confirmLabel="Delete badge"
        tone="danger"
        loading={deleteLoading}
        error={deleteError}
      />
    </main>
  );
}
