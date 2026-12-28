"use client";

import Link from "next/link";
import { Avatar, Card, cn } from "@/components/ui";
import type { ManagerMemberSummary } from "@/lib/manager";
import {
  formatLastActiveWords,
  nextSortState,
  type RosterFilter,
  type SortKey,
  type SortState,
} from "./helpers";

export interface TeamTableProps {
  members: readonly ManagerMemberSummary[];
  totalMemberCount: number;
  filter: RosterFilter;
  onFilterChange: (filter: RosterFilter) => void;
  search: string;
  onSearchChange: (search: string) => void;
  sort: SortState | null;
  onSortChange: (sort: SortState) => void;
}

const COLUMNS: readonly { key: SortKey; label: string; alignRight?: boolean }[] = [
  { key: "member", label: "Member" },
  { key: "level", label: "Level", alignRight: true },
  { key: "weeklyXp", label: "XP this week", alignRight: true },
  { key: "averageScore", label: "Average score", alignRight: true },
  { key: "streak", label: "Streak", alignRight: true },
  { key: "habits", label: "Habits" },
  { key: "lastActive", label: "Last active" },
  { key: "status", label: "Status" },
];

const FILTERS: readonly { key: RosterFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "attention", label: "Needs attention" },
  { key: "active", label: "Active" },
];

function SortIndicator({ active, dir }: { active: boolean; dir: "asc" | "desc" | null }) {
  if (!active || !dir) {
    return (
      <span aria-hidden="true" className="ml-1 text-ink-soft/60">
        ↕
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="ml-1 text-ink">
      {dir === "asc" ? "↑" : "↓"}
    </span>
  );
}

export function TeamTable({
  members,
  totalMemberCount,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  sort,
  onSortChange,
}: TeamTableProps) {
  return (
    <Card tone="paper" padding="lg" className="rounded-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">
            Team members ({members.length})
          </h2>
          <p className="mt-0.5 text-xs font-semibold text-ink-soft">
            Click a member to inspect scores, habits, and boss chats
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter team members">
            {FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onFilterChange(f.key)}
                  className={cn(
                    "min-h-9 rounded-pill px-3.5 text-xs font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                    active
                      ? "bg-ink text-cream"
                      : "bg-cream text-ink-soft hover:bg-muted hover:text-ink",
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <label htmlFor="team-member-search" className="sr-only">
              Search team members
            </label>
            <input
              id="team-member-search"
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name or email"
              className="min-h-9 w-56 rounded-pill bg-cream px-4 text-sm font-semibold text-ink placeholder:text-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            />
          </div>
        </div>
      </div>

      {totalMemberCount === 0 ? (
        <div className="mt-5 rounded-2xl bg-cream p-8 text-center">
          <p className="text-sm font-medium text-ink-soft">
            This team has no members yet.
          </p>
        </div>
      ) : members.length === 0 ? (
        <div className="mt-5 rounded-2xl bg-cream p-8 text-center">
          <p className="text-sm font-medium text-ink-soft">
            No team members match your filter.
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <table aria-label="Team members" className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-muted text-xs font-bold text-ink-soft">
                {COLUMNS.map((col) => {
                  const isSorted = sort?.key === col.key;
                  const ariaSort: "ascending" | "descending" | "none" = isSorted
                    ? sort.dir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none";

                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={ariaSort}
                      className={cn(
                        "px-2.5 py-3 align-middle whitespace-nowrap",
                        col.alignRight && "text-right",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => onSortChange(nextSortState(sort, col.key))}
                        className={cn(
                          "inline-flex items-center rounded-md px-1 py-0.5 text-left text-xs font-extrabold whitespace-nowrap transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                          isSorted ? "text-ink" : "text-ink-soft",
                          col.alignRight && "justify-end",
                        )}
                      >
                        <span>{col.label}</span>
                        <SortIndicator
                          active={isSorted}
                          dir={isSorted ? sort.dir : null}
                        />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-muted">
              {members.map((m) => {
                const statusTone = m.inactive
                  ? "bg-peach text-ink"
                  : m.slippingHabitsCount > 0
                    ? "bg-peach text-ink"
                    : "bg-lime text-ink";
                const statusLabel = m.inactive
                  ? "Inactive"
                  : m.slippingHabitsCount > 0
                    ? "Slipping"
                    : "Active";

                return (
                  <tr
                    key={m.id}
                    className="transition-colors hover:bg-cream"
                  >
                    <td className="px-2.5 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={m.name} avatarKey={m.avatarKey} size="sm" />
                        <div className="min-w-0">
                          <Link
                            href={`/manager/members/${m.id}`}
                            className="block truncate font-extrabold text-ink underline-offset-2 hover:text-lav-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                          >
                            {m.name}
                          </Link>
                          <p className="max-w-[200px] truncate text-xs font-medium text-ink-soft">
                            {m.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-2.5 py-3 text-right font-bold whitespace-nowrap tabular-nums">
                      Lv {m.level}
                    </td>

                    <td className="px-2.5 py-3 text-right font-bold whitespace-nowrap tabular-nums">
                      {m.weeklyXp} XP
                    </td>

                    <td className="px-2.5 py-3 text-right font-bold whitespace-nowrap tabular-nums">
                      {m.averageScore !== null ? (
                        `${m.averageScore}%`
                      ) : (
                        <span className="text-xs font-semibold text-ink-soft">
                          No score yet
                        </span>
                      )}
                    </td>

                    <td className="px-2.5 py-3 text-right font-bold whitespace-nowrap tabular-nums">
                      {m.currentStreak}d
                    </td>

                    <td className="px-2.5 py-3 whitespace-nowrap">
                      {m.slippingHabitsCount > 0 ? (
                        <span className="inline-block rounded-pill bg-peach px-2.5 py-0.5 text-xs font-extrabold text-ink">
                          {m.slippingHabitsCount} slipping
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-ink-soft">
                          {m.activeHabitsCount} active
                        </span>
                      )}
                    </td>

                    <td className="px-2.5 py-3 text-xs font-semibold whitespace-nowrap text-ink-soft">
                      {formatLastActiveWords(m.daysSinceActive)}
                    </td>

                    <td className="px-2.5 py-3 whitespace-nowrap">
                      <span
                        className={cn(
                          "inline-block rounded-pill px-2.5 py-1 text-xs font-extrabold",
                          statusTone,
                        )}
                      >
                        {statusLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
