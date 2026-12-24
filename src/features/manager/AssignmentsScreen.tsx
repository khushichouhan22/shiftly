"use client";

import { MotionConfig } from "motion/react";
import Link from "next/link";
import { Fragment, useState } from "react";
import {
  Avatar,
  BracketHeadline,
  Card,
  Chip,
  GameObject,
  ThemeColor,
  cn,
} from "@/components/ui";
import type {
  ManagerAssignmentDetail,
  ManagerAssignmentsData,
  ManagerAssignmentStatus,
  ManagerScenarioOption,
} from "@/lib/manager";
import { todayISO } from "@/lib/time";
import type { CategoryKey } from "@/lib/types";
import type { CreateAssignmentFn, DeleteAssignmentFn } from "./types";
import { AssignScenarioCard } from "./assignments/AssignScenarioCard";
import {
  assignmentProgressRatio,
  countAssignmentBuckets,
  filterAssignments,
  formatDueRelative,
  formatShortDate,
  getAssignmentBucket,
  sortAssignments,
  type AssignmentBucket,
  type AssignmentFilter,
  type AssignmentSortKey,
  type SortDirection,
} from "./assignments/assignment-helpers";

export interface AssignmentsScreenProps {
  data: ManagerAssignmentsData;
  onCreateAssignment: CreateAssignmentFn;
  onDeleteAssignment: DeleteAssignmentFn;
}

const FILTER_LABELS: ReadonlyArray<{ key: AssignmentFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "overdue", label: "Overdue" },
  { key: "complete", label: "Complete" },
];

const BUCKET_STYLES: Record<
  AssignmentBucket,
  { label: string; pillClass: string }
> = {
  open: { label: "Open", pillClass: "bg-sky text-ink" },
  overdue: { label: "Overdue", pillClass: "bg-red text-paper" },
  complete: { label: "Complete", pillClass: "bg-lime text-ink" },
};

const MEMBER_STATUS_STYLES: Record<
  ManagerAssignmentStatus,
  { label: string; pillClass: string }
> = {
  done: { label: "Done", pillClass: "bg-lime text-ink" },
  pending: { label: "Pending", pillClass: "bg-muted text-ink" },
  overdue: { label: "Overdue", pillClass: "bg-red text-paper" },
};

const CATEGORY_KEY_BY_NAME: Record<string, CategoryKey> = {
  "Handling Complaints": "handling-complaints",
  "Customer Queries": "customer-queries",
  "Difficult Customers": "difficult-customers",
  "Problem Solving": "problem-solving",
};

export function AssignmentsScreen({
  data,
  onCreateAssignment,
  onDeleteAssignment,
}: AssignmentsScreenProps) {
  const todayIst = todayISO();
  const [prevData, setPrevData] = useState(data);
  const [filter, setFilter] = useState<AssignmentFilter>("all");
  const [sortKey, setSortKey] = useState<AssignmentSortKey>("dueDate");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [createdItems, setCreatedItems] = useState<
    readonly ManagerAssignmentDetail[]
  >([]);
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  if (prevData !== data) {
    setPrevData(data);
    setCreatedItems([]);
    setDeletedIds(new Set());
    setConfirmDeleteId(null);
    setDeleteError(null);
  }

  const baseIds = new Set(data.assignments.map((a) => a.id));
  const mergedAssignments: ManagerAssignmentDetail[] = [
    ...data.assignments,
    ...createdItems.filter((c) => !baseIds.has(c.id)),
  ].filter((a) => !deletedIds.has(a.id));

  const counts = countAssignmentBuckets(mergedAssignments);
  const filtered = filterAssignments(mergedAssignments, filter);
  const visibleAssignments = sortAssignments(filtered, sortKey, sortDir);

  function toggleSort(nextKey: AssignmentSortKey) {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(nextKey);
      setSortDir("asc");
    }
  }

  function toggleExpanded(assignmentId: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(assignmentId)) {
        next.delete(assignmentId);
      } else {
        next.add(assignmentId);
      }
      return next;
    });
  }

  function handleCreated(created: {
    id: string;
    scenario: ManagerScenarioOption;
    dueDate: string;
  }) {
    const categoryKey: CategoryKey =
      CATEGORY_KEY_BY_NAME[created.scenario.categoryName] ??
      "handling-complaints";
    const newItem: ManagerAssignmentDetail = {
      id: created.id,
      scenarioId: created.scenario.id,
      scenarioTitle: created.scenario.title,
      categoryKey,
      categoryName: created.scenario.categoryName,
      level: created.scenario.level,
      assignedAt: todayIst,
      dueDate: created.dueDate,
      isOverdue: created.dueDate < todayIst,
      completedCount: 0,
      totalMembers: data.activeTeam.memberCount,
      members: [],
    };
    setCreatedItems((prev) => [...prev, newItem]);
  }

  async function handleConfirmDelete(assignmentId: string) {
    setDeletingId(assignmentId);
    setDeleteError(null);

    try {
      const result = await onDeleteAssignment({ assignmentId });
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      setDeletedIds((prev) => {
        const next = new Set(prev);
        next.add(assignmentId);
        return next;
      });
      setConfirmDeleteId(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Could not remove assignment. Please try again.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function ariaSortFor(
    key: AssignmentSortKey,
  ): "ascending" | "descending" | "none" {
    if (sortKey !== key) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  }

  return (
    <MotionConfig reducedMotion="user">
      <ThemeColor color="cream" />
      <main className="w-full space-y-6">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="lav">{data.activeTeam.name}</Chip>
              <span className="text-xs font-bold text-ink-soft">
                {data.activeTeam.memberCount}{" "}
                {data.activeTeam.memberCount === 1 ? "member" : "members"}
              </span>
            </div>
            <BracketHeadline size="h1" className="mt-2">
              {"Team [assignments]"}
            </BracketHeadline>
            <p className="mt-1 text-sm font-medium text-ink-soft">
              Track completion across {data.activeTeam.name} and schedule new
              scenarios.
            </p>
          </div>

          {data.teams.length > 1 && (
            <nav aria-label="Teams" className="flex flex-wrap items-center gap-2">
              {data.teams.map((team) => {
                const active = team.id === data.activeTeam.id;
                return (
                  <Link
                    key={team.id}
                    href={`/manager/assignments?team=${team.id}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-10 items-center gap-2 rounded-pill px-4 text-xs font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                      active
                        ? "bg-ink text-cream"
                        : "bg-paper text-ink hover:bg-muted",
                    )}
                  >
                    <span>{team.name}</span>
                    <span
                      className={cn(
                        "rounded-pill px-2 py-0.5 text-xs",
                        active ? "bg-lime text-ink" : "bg-muted text-ink-soft",
                      )}
                    >
                      {team.memberCount}
                    </span>
                  </Link>
                );
              })}
            </nav>
          )}
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          {/* Left column: filter pills + assignments table */}
          <section aria-label="Assignments list" className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Filter assignments by status"
              >
                {FILTER_LABELS.map((item) => {
                  const active = filter === item.key;
                  const count = counts[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(item.key)}
                      className={cn(
                        "inline-flex min-h-10 items-center gap-2 rounded-pill px-4 text-sm font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                        active
                          ? "bg-ink text-cream"
                          : "bg-paper text-ink hover:bg-muted",
                      )}
                    >
                      <span>{item.label}</span>
                      <span
                        className={cn(
                          "rounded-pill px-2 py-0.5 text-xs font-bold tabular-nums",
                          active
                            ? "bg-lime text-ink"
                            : "bg-muted text-ink-soft",
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {deleteError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-card bg-peach px-4 py-3 text-sm font-bold text-ink"
              >
                <span>{deleteError}</span>
                <button
                  type="button"
                  onClick={() => setDeleteError(null)}
                  className="rounded-pill bg-paper px-3 py-1 text-xs font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                >
                  Dismiss
                </button>
              </div>
            )}

            {mergedAssignments.length === 0 ? (
              <Card
                tone="paper"
                padding="lg"
                className="flex flex-col items-center gap-3 rounded-card text-center"
              >
                <GameObject name="calendar" size={64} />
                <h2 className="text-xl font-extrabold tracking-tight text-ink">
                  No assignments yet
                </h2>
                <p className="max-w-md text-sm font-medium text-ink-soft">
                  Pick a scenario on the right to give {data.activeTeam.name} a
                  focused goal and due date.
                </p>
              </Card>
            ) : visibleAssignments.length === 0 ? (
              <Card
                tone="paper"
                padding="lg"
                className="flex flex-col items-center gap-3 rounded-card text-center"
              >
                <h2 className="text-lg font-extrabold tracking-tight text-ink">
                  No {filter} assignments
                </h2>
                <p className="text-sm font-medium text-ink-soft">
                  There are no assignments in this view right now.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="min-h-10 rounded-pill bg-ink px-4 text-xs font-extrabold text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                >
                  Show all assignments
                </button>
              </Card>
            ) : (
              <Card tone="paper" padding="none" className="rounded-card">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-muted bg-cream/60 text-xs font-extrabold tracking-[0.04em] text-ink-soft uppercase">
                        <th scope="col" aria-sort={ariaSortFor("scenario")} className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleSort("scenario")}
                            className="inline-flex items-center gap-1 font-extrabold text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                          >
                            Scenario
                          </button>
                        </th>
                        <th scope="col" className="px-4 py-3.5">
                          Assigned
                        </th>
                        <th scope="col" aria-sort={ariaSortFor("dueDate")} className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleSort("dueDate")}
                            className="inline-flex items-center gap-1 font-extrabold text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                          >
                            Due
                          </button>
                        </th>
                        <th scope="col" aria-sort={ariaSortFor("progress")} className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleSort("progress")}
                            className="inline-flex items-center gap-1 font-extrabold text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                          >
                            Progress
                          </button>
                        </th>
                        <th scope="col" className="px-4 py-3.5">
                          Status
                        </th>
                        <th scope="col" className="px-4 py-3.5 text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleAssignments.map((assignment) => {
                        const bucket = getAssignmentBucket(assignment);
                        const statusMeta = BUCKET_STYLES[bucket];
                        const ratio = assignmentProgressRatio(assignment);
                        const pct = Math.round(ratio * 100);
                        const isExpanded = expandedIds.has(assignment.id);
                        const isConfirming = confirmDeleteId === assignment.id;
                        const isDeleting = deletingId === assignment.id;
                        const panelId = `assignment-members-${assignment.id}`;

                        return (
                          <Fragment key={assignment.id}>
                            <tr className="border-b border-muted/80 align-middle transition-colors hover:bg-cream/50">
                              <td className="px-4 py-3.5">
                                <div className="font-extrabold text-ink">
                                  {assignment.scenarioTitle}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink-soft">
                                  <span className="rounded-pill bg-muted px-2.5 py-0.5 text-ink">
                                    {assignment.categoryName}
                                  </span>
                                  <span>Level {assignment.level}</span>
                                </div>
                              </td>

                              <td className="px-4 py-3.5 text-xs font-semibold whitespace-nowrap text-ink-soft">
                                {formatShortDate(assignment.assignedAt)}
                              </td>

                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <div
                                  className={cn(
                                    "text-sm font-extrabold",
                                    bucket === "overdue"
                                      ? "text-red"
                                      : "text-ink",
                                  )}
                                >
                                  {formatDueRelative(
                                    assignment.dueDate,
                                    todayIst,
                                  )}
                                </div>
                                <div className="text-xs font-semibold text-ink-soft">
                                  {formatShortDate(assignment.dueDate)}
                                </div>
                              </td>

                              <td className="min-w-36 px-4 py-3.5">
                                <div className="flex items-center justify-between gap-2 text-xs font-extrabold tabular-nums">
                                  <span>
                                    {assignment.completedCount}/
                                    {assignment.totalMembers}
                                  </span>
                                  <span className="text-ink-soft">{pct}%</span>
                                </div>
                                <div
                                  className="mt-1.5 h-2 w-full overflow-hidden rounded-pill bg-muted"
                                  aria-hidden="true"
                                >
                                  <div
                                    className={cn(
                                      "h-full rounded-pill transition-[width] duration-500 ease-out",
                                      bucket === "complete"
                                        ? "bg-lime"
                                        : bucket === "overdue"
                                          ? "bg-red"
                                          : "bg-ink",
                                    )}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </td>

                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <span
                                  className={cn(
                                    "inline-block rounded-pill px-3 py-1 text-xs font-extrabold",
                                    statusMeta.pillClass,
                                  )}
                                >
                                  {statusMeta.label}
                                </span>
                              </td>

                              <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    aria-expanded={isExpanded}
                                    aria-controls={panelId}
                                    onClick={() =>
                                      toggleExpanded(assignment.id)
                                    }
                                    className="min-h-9 rounded-pill bg-cream px-3 text-xs font-extrabold text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                                  >
                                    {isExpanded ? "Hide members" : "Members"}
                                  </button>

                                  {isConfirming ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-pill bg-peach px-2.5 py-1 text-xs font-extrabold text-ink">
                                      <span>Remove?</span>
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() =>
                                          handleConfirmDelete(assignment.id)
                                        }
                                        className="rounded-pill bg-red px-2.5 py-1 text-xs font-extrabold text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50"
                                      >
                                        {isDeleting ? "Removing..." : "Yes"}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() =>
                                          setConfirmDeleteId(null)
                                        }
                                        className="rounded-pill bg-paper px-2.5 py-1 text-xs font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink disabled:opacity-50"
                                      >
                                        Keep
                                      </button>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDeleteError(null);
                                        setConfirmDeleteId(assignment.id);
                                      }}
                                      className="min-h-9 rounded-pill bg-muted px-3 text-xs font-extrabold text-ink transition-colors hover:bg-peach focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr id={panelId} className="border-b border-muted bg-cream/40">
                                <td colSpan={6} className="px-4 py-4">
                                  {assignment.members.length === 0 ? (
                                    <p className="rounded-xl bg-paper px-4 py-3 text-sm font-medium text-ink-soft">
                                      No member progress recorded for this
                                      assignment yet.
                                    </p>
                                  ) : (
                                    <div className="overflow-x-auto rounded-xl bg-paper p-3">
                                      <table className="w-full border-collapse text-left text-sm">
                                        <thead>
                                          <tr className="border-b border-muted text-xs font-extrabold text-ink-soft uppercase">
                                            <th scope="col" className="px-3 py-2">
                                              Member
                                            </th>
                                            <th scope="col" className="px-3 py-2">
                                              Status
                                            </th>
                                            <th scope="col" className="px-3 py-2">
                                              Finished
                                            </th>
                                            <th scope="col" className="px-3 py-2">
                                              Best score
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {assignment.members.map((member) => {
                                            const mStatus =
                                              MEMBER_STATUS_STYLES[
                                                member.status
                                              ];
                                            return (
                                              <tr
                                                key={member.id}
                                                className="border-b border-muted/60 last:border-b-0"
                                              >
                                                <td className="px-3 py-2.5">
                                                  <div className="flex items-center gap-2.5">
                                                    <Avatar
                                                      name={member.name}
                                                      avatarKey={
                                                        member.avatarKey
                                                      }
                                                      size="sm"
                                                    />
                                                    <Link
                                                      href={`/manager/members/${member.id}`}
                                                      className="font-extrabold text-ink underline-offset-2 hover:text-lav-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                                                    >
                                                      {member.name}
                                                    </Link>
                                                  </div>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                  <span
                                                    className={cn(
                                                      "inline-block rounded-pill px-2.5 py-0.5 text-xs font-extrabold",
                                                      mStatus.pillClass,
                                                    )}
                                                  >
                                                    {mStatus.label}
                                                  </span>
                                                </td>
                                                <td className="px-3 py-2.5 text-xs font-semibold text-ink-soft">
                                                  {member.completedAt
                                                    ? formatShortDate(
                                                        member.completedAt,
                                                      )
                                                    : "Not finished"}
                                                </td>
                                                <td className="px-3 py-2.5 text-sm font-extrabold tabular-nums text-ink">
                                                  {member.bestScore !== null
                                                    ? `${member.bestScore}%`
                                                    : "No score yet"}
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </section>

          {/* Right column: sticky Assign a scenario card */}
          <aside aria-label="Create new assignment">
            <AssignScenarioCard
              key={data.activeTeam.id}
              teamId={data.activeTeam.id}
              teamName={data.activeTeam.name}
              todayIso={todayIst}
              scenarios={data.scenarios}
              onCreateAssignment={onCreateAssignment}
              onCreated={handleCreated}
            />
          </aside>
        </div>
      </main>
    </MotionConfig>
  );
}
