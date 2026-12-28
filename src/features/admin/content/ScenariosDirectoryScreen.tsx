"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Card, Chip, cn } from "@/components/ui";
import {
  AdminConfirmDialog,
  AdminDataTable,
  AdminModal,
  AdminNotice,
  AdminPageHeader,
  AdminSelect,
  AdminTextInput,
  AdminTextarea,
  type AdminTableColumn,
} from "@/features/admin";
import type {
  AdminCategoryItem,
  AdminContentActionResult,
  AdminDifficulty,
  AdminScenarioListItem,
  AdminScenariosDirectoryData,
  CreateScenarioDraftInput,
  DeleteScenarioInput,
  SetScenarioPublishedInput,
} from "./types";

export interface ScenariosDirectoryScreenProps {
  data: AdminScenariosDirectoryData;
  onCreateDraft: (
    input: CreateScenarioDraftInput,
  ) => Promise<AdminContentActionResult>;
  onSetPublished: (
    input: SetScenarioPublishedInput,
  ) => Promise<AdminContentActionResult>;
  onDelete: (
    input: DeleteScenarioInput,
  ) => Promise<AdminContentActionResult>;
  onScenarioCreated?: (id: string) => void;
}

const DIFFICULTY_LABEL: Record<AdminDifficulty, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
};

const LEVEL_OPTIONS = [
  { value: "1", label: "Level 1" },
  { value: "2", label: "Level 2" },
  { value: "3", label: "Level 3" },
  { value: "4", label: "Level 4" },
];

const DIFFICULTY_OPTIONS = [
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];

function stripBrackets(title: string): string {
  return title.replace(/\[([^\]]+)\]/g, "$1");
}

export function ScenariosDirectoryScreen({
  data,
  onCreateDraft,
  onSetPublished,
  onDelete,
  onScenarioCreated,
}: ScenariosDirectoryScreenProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [publishedFilter, setPublishedFilter] = useState<string>("all");

  const [notice, setNotice] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Create draft modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(data.categories[0]?.id ?? "");
  const [level, setLevel] = useState("1");
  const [difficulty, setDifficulty] = useState<AdminDifficulty>("BEGINNER");
  const [xpReward, setXpReward] = useState("40");
  const [situation, setSituation] = useState("");

  // Publish modal state
  const [publishTarget, setPublishTarget] = useState<AdminScenarioListItem | null>(
    null,
  );
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<AdminScenarioListItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const publishedBySlot = useMemo(() => {
    const map = new Map<string, AdminScenarioListItem>();
    for (const sc of data.scenarios) {
      if (sc.isPublished) {
        map.set(`${sc.categoryId}:${sc.level}`, sc);
      }
    }
    return map;
  }, [data.scenarios]);

  const filteredScenarios = useMemo(() => {
    return data.scenarios.filter((sc) => {
      if (categoryFilter !== "all" && sc.categoryId !== categoryFilter) {
        return false;
      }
      if (difficultyFilter !== "all" && sc.difficulty !== difficultyFilter) {
        return false;
      }
      if (publishedFilter === "published" && !sc.isPublished) {
        return false;
      }
      if (publishedFilter === "draft" && sc.isPublished) {
        return false;
      }
      return true;
    });
  }, [data.scenarios, categoryFilter, difficultyFilter, publishedFilter]);

  function openCreateModal() {
    setCreateError(null);
    setFieldErrors({});
    setTitle("");
    setCategoryId(
      categoryFilter !== "all" ? categoryFilter : (data.categories[0]?.id ?? ""),
    );
    setLevel("1");
    setDifficulty("BEGINNER");
    setXpReward("40");
    setSituation("");
    setCreateOpen(true);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    setFieldErrors({});

    try {
      const res = await onCreateDraft({
        title,
        categoryId,
        level: Number(level),
        difficulty,
        xpReward: Number(xpReward),
        situation,
      });

      if (!res.ok) {
        setCreateError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }

      setCreateOpen(false);
      setNotice({
        tone: "success",
        message: "Draft scenario created.",
      });
      if (res.id) {
        onScenarioCreated?.(res.id);
      }
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Could not create draft scenario.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmPublish() {
    if (!publishTarget) return;
    setPublishing(true);
    setPublishError(null);

    try {
      const res = await onSetPublished({
        id: publishTarget.id,
        isPublished: true,
      });
      if (!res.ok) {
        setPublishError(res.error);
        return;
      }
      setNotice({
        tone: "success",
        message: `Published "${stripBrackets(publishTarget.title)}" for ${publishTarget.categoryName} Level ${publishTarget.level}.`,
      });
      setPublishTarget(null);
    } catch (err) {
      setPublishError(
        err instanceof Error ? err.message : "Could not publish scenario.",
      );
    } finally {
      setPublishing(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await onDelete({ id: deleteTarget.id });
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      setNotice({
        tone: "success",
        message: `Deleted "${stripBrackets(deleteTarget.title)}".`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete scenario.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const columns: AdminTableColumn<AdminScenarioListItem>[] = [
    {
      key: "title",
      header: "Scenario",
      sortValue: (row) => stripBrackets(row.title),
      cell: (row) => (
        <div className="min-w-[220px] max-w-[360px]">
          <Link
            href={`/admin/scenarios/${row.id}`}
            className="font-extrabold text-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
          >
            {stripBrackets(row.title)}
          </Link>
          <p className="mt-0.5 truncate text-xs font-medium text-ink-soft">
            {row.situation}
          </p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      sortValue: (row) => row.categoryName,
      cell: (row) => (
        <Chip tone={row.categoryColorToken}>{row.categoryName}</Chip>
      ),
    },
    {
      key: "level",
      header: "Level",
      sortValue: (row) => row.level,
      cell: (row) => (
        <span className="font-bold text-ink whitespace-nowrap">
          Level {row.level}
        </span>
      ),
    },
    {
      key: "difficulty",
      header: "Difficulty",
      sortValue: (row) => row.difficulty,
      cell: (row) => (
        <span className="font-semibold text-ink-soft whitespace-nowrap">
          {DIFFICULTY_LABEL[row.difficulty]}
        </span>
      ),
    },
    {
      key: "steps",
      header: "Steps",
      align: "right",
      sortValue: (row) => row.stepCount,
      cell: (row) => (
        <span className="font-bold tabular-nums text-ink">{row.stepCount}</span>
      ),
    },
    {
      key: "xp",
      header: "XP",
      align: "right",
      sortValue: (row) => row.xpReward,
      cell: (row) => (
        <span className="font-bold tabular-nums text-ink">{row.xpReward}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => (row.isPublished ? 1 : 0),
      cell: (row) => (
        <div className="flex flex-col items-start gap-1">
          <Chip tone={row.isPublished ? "lime" : "paper"} className={cn(!row.isPublished && "border border-muted")}>
            {row.isPublished ? "Published" : "Draft"}
          </Chip>
          {row.attemptCount > 0 && (
            <span className="text-[11px] font-semibold text-ink-soft">
              {row.attemptCount} attempt{row.attemptCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-2 whitespace-nowrap">
          <Link
            href={`/admin/scenarios/${row.id}`}
            className="inline-flex min-h-9 items-center justify-center rounded-pill border border-muted bg-cream px-3.5 text-[13px] font-extrabold text-ink transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
          >
            Edit
          </Link>
          {!row.isPublished && (
            <Button
              size="sm"
              variant="lime"
              onClick={() => {
                setPublishError(null);
                setPublishTarget(row);
              }}
            >
              Publish
            </Button>
          )}
          <Button
            size="sm"
            variant="paper"
            className="border border-muted text-red!"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(row);
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const publishConflict = publishTarget
    ? publishedBySlot.get(`${publishTarget.categoryId}:${publishTarget.level}`)
    : undefined;

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Scenarios]"
        subtitle="Author, organize, and publish guided customer service training scenarios. Exactly one published scenario is active per category and level."
        actions={
          <Button variant="ink" size="md" onClick={openCreateModal}>
            New draft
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

      {/* Level slot coverage strip */}
      <section aria-label="Published slot coverage" className="grid grid-cols-4 gap-3">
        {data.categories.map((cat: AdminCategoryItem) => (
          <Card key={cat.id} tone="paper" padding="md" className="rounded-[22px]">
            <div className="flex items-center justify-between gap-2">
              <Chip tone={cat.colorToken}>{cat.name}</Chip>
              <span className="text-xs font-extrabold text-ink-soft tabular-nums">
                {cat.publishedCount}/4 live
              </span>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((lvl) => {
                const active = publishedBySlot.get(`${cat.id}:${lvl}`);
                return active ? (
                  <Link
                    key={lvl}
                    href={`/admin/scenarios/${active.id}`}
                    title={`Level ${lvl}: ${stripBrackets(active.title)}`}
                    className="rounded-xl bg-lime/60 px-2 py-1.5 text-center text-xs font-extrabold text-ink transition-colors hover:bg-lime"
                  >
                    L{lvl}
                  </Link>
                ) : (
                  <span
                    key={lvl}
                    title={`Level ${lvl}: missing published scenario`}
                    className="rounded-xl bg-peach px-2 py-1.5 text-center text-xs font-extrabold text-red"
                  >
                    L{lvl}!
                  </span>
                );
              })}
            </div>
          </Card>
        ))}
      </section>

      <AdminDataTable
        title="All scenarios"
        description="Search or filter by category, difficulty, or publish status."
        ariaLabel="Scenarios directory"
        rows={filteredScenarios}
        columns={columns}
        getRowKey={(row) => row.id}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search title, situation, or ID..."
        searchLabel="Search scenarios"
        searchFn={(row, query) =>
          row.title.toLowerCase().includes(query) ||
          row.situation.toLowerCase().includes(query) ||
          row.id.toLowerCase().includes(query) ||
          row.categoryName.toLowerCase().includes(query)
        }
        emptyMessage="No scenarios match the selected filters."
        noResultsMessage="No scenarios match your search."
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-10 rounded-pill border border-muted bg-cream px-3 text-xs font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              <option value="all">All categories</option>
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="min-h-10 rounded-pill border border-muted bg-cream px-3 text-xs font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              <option value="all">All difficulties</option>
              {DIFFICULTY_OPTIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by publish status"
              value={publishedFilter}
              onChange={(e) => setPublishedFilter(e.target.value)}
              className="min-h-10 rounded-pill border border-muted bg-cream px-3 text-xs font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              <option value="all">All statuses</option>
              <option value="published">Published only</option>
              <option value="draft">Drafts only</option>
            </select>
          </div>
        }
      />

      {/* Create Draft Modal */}
      <AdminModal
        open={createOpen}
        onClose={() => {
          if (!creating) setCreateOpen(false);
        }}
        title="New draft scenario"
        description="Drafts stay hidden from employees until you add steps and publish them."
        size="md"
        closeDisabled={creating}
        footer={
          <>
            <Button
              type="button"
              variant="paper"
              size="md"
              className="border border-muted"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-scenario-draft-form"
              variant="ink"
              size="md"
              loading={creating}
            >
              Create draft
            </Button>
          </>
        }
      >
        <form
          id="create-scenario-draft-form"
          onSubmit={(e) => void handleCreateSubmit(e)}
          className="space-y-4"
        >
          {createError && <AdminNotice tone="error" message={createError} />}

          <AdminTextInput
            label="Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. The [damaged] speaker return"
            error={fieldErrors.title}
          />

          <div className="grid grid-cols-2 gap-4">
            <AdminSelect
              label="Category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              options={data.categories.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
              error={fieldErrors.categoryId}
            />

            <AdminSelect
              label="Level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              options={LEVEL_OPTIONS}
              error={fieldErrors.level}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <AdminSelect
              label="Difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as AdminDifficulty)}
              options={DIFFICULTY_OPTIONS}
              error={fieldErrors.difficulty}
            />

            <AdminTextInput
              label="XP reward"
              type="number"
              min={5}
              max={5000}
              required
              value={xpReward}
              onChange={(e) => setXpReward(e.target.value)}
              error={fieldErrors.xpReward}
            />
          </div>

          <AdminTextarea
            label="Situation"
            required
            rows={3}
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            placeholder="Describe the customer context and what happened..."
            error={fieldErrors.situation}
          />
        </form>
      </AdminModal>

      {/* Publish Confirmation Dialog */}
      <AdminConfirmDialog
        open={Boolean(publishTarget)}
        onClose={() => {
          if (!publishing) {
            setPublishTarget(null);
            setPublishError(null);
          }
        }}
        onConfirm={handleConfirmPublish}
        title="Publish scenario"
        description={
          publishTarget
            ? publishConflict && publishConflict.id !== publishTarget.id
              ? `Publishing "${stripBrackets(publishTarget.title)}" will automatically unpublish "${stripBrackets(publishConflict.title)}" so employees play this scenario at ${publishTarget.categoryName} Level ${publishTarget.level}.`
              : `Publish "${stripBrackets(publishTarget.title)}" for ${publishTarget.categoryName} Level ${publishTarget.level}?`
            : ""
        }
        confirmLabel="Publish now"
        tone="ink"
        loading={publishing}
        error={publishError}
      />

      {/* Delete Confirmation Dialog */}
      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title="Delete scenario"
        description={
          deleteTarget
            ? `Delete "${stripBrackets(deleteTarget.title)}"? This permanently removes the scenario and its steps.`
            : ""
        }
        confirmLabel="Delete scenario"
        tone="danger"
        loading={deleting}
        error={deleteError}
      />
    </main>
  );
}
