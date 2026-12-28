"use client";

import Link from "next/link";
import { useState } from "react";
import { BracketHeadline, Card, GameObject, cn } from "@/components/ui";
import type { ManagerDashboardData } from "@/lib/manager";
import { todayISO } from "@/lib/time";
import { ActivityChart } from "./dashboard/ActivityChart";
import {
  filterMembers,
  sortMembers,
  type RosterFilter,
  type SortState,
} from "./dashboard/helpers";
import { KpiRow } from "./dashboard/KpiRow";
import { SideInsights } from "./dashboard/SideInsights";
import { SkillsPanel } from "./dashboard/SkillsPanel";
import { TeamTable } from "./dashboard/TeamTable";

export interface ManagerDashboardProps {
  data: ManagerDashboardData;
}

export function ManagerDashboard({ data }: ManagerDashboardProps) {
  const [filter, setFilter] = useState<RosterFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortState | null>(null);

  const hasTeam = data.teams.length > 0 && Boolean(data.activeTeam.id);

  if (!hasTeam) {
    return (
      <main className="w-full">
        <BracketHeadline size="h1">{"Team [overview]"}</BracketHeadline>
        <Card
          tone="paper"
          padding="lg"
          className="mt-6 flex flex-col items-center justify-center rounded-card py-14 text-center"
        >
          <GameObject name="mailbox" size={76} />
          <p className="mt-4 text-base font-extrabold text-ink">
            No team yet. Ask an admin to give you a team.
          </p>
          <p className="mt-1 text-sm font-medium text-ink-soft">
            Once a team is assigned to your account, metrics and members will appear here.
          </p>
        </Card>
      </main>
    );
  }

  const todayIso = todayISO();
  const teamId = data.activeTeam.id;
  const memberLabel =
    data.activeTeam.memberCount === 1 ? "member" : "members";

  const hasHabits = data.members.some((m) => m.activeHabitsCount > 0);
  const hasAssignments = data.assignments.length > 0;

  const filteredMembers = filterMembers(data.members, filter, search);
  const sortedMembers = sortMembers(filteredMembers, sort);

  return (
    <main className="w-full">
      {/* 1. Header row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <BracketHeadline size="h1">{"Team [overview]"}</BracketHeadline>
          <p className="mt-2 text-sm font-semibold text-ink-soft">
            {data.activeTeam.name} ({data.activeTeam.memberCount} {memberLabel})
          </p>
        </div>

        {data.teams.length > 1 && (
          <nav aria-label="Teams" className="flex flex-wrap items-center gap-2">
            {data.teams.map((t) => {
              const isActive = t.id === data.activeTeam.id;
              return (
                <Link
                  key={t.id}
                  href={`/manager?team=${encodeURIComponent(t.id)}`}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-pill px-4 text-sm font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                    isActive
                      ? "bg-ink text-cream"
                      : "bg-paper text-ink hover:bg-muted",
                  )}
                >
                  <span>{t.name}</span>
                  <span
                    className={cn(
                      "rounded-pill px-2 py-0.5 text-xs font-extrabold tabular-nums",
                      isActive ? "bg-lime text-ink" : "bg-muted text-ink-soft",
                    )}
                  >
                    {t.memberCount}
                  </span>
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      {/* 2. KPI row */}
      <KpiRow
        kpis={data.kpis}
        hasHabits={hasHabits}
        hasAssignments={hasAssignments}
      />

      {/* 3. Activity chart + Skills */}
      <div className="mt-6 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 lg:col-span-8">
          <ActivityChart
            trend={data.activityTrend}
            memberCount={data.kpis.memberCount}
            todayIso={todayIso}
          />
        </div>
        <div className="flex min-w-0 lg:col-span-4">
          <SkillsPanel
            metrics={data.categoryMetrics}
            weakestCategory={data.weakestCategory}
            teamId={teamId}
          />
        </div>
      </div>

      {/* 4. Needs attention + Assignments due (side by side) */}
      <SideInsights
        members={data.members}
        assignments={data.assignments}
        teamId={teamId}
        todayIso={todayIso}
      />

      {/* 5. Full-width Team table */}
      <div className="mt-6">
        <TeamTable
          members={sortedMembers}
          totalMemberCount={data.members.length}
          filter={filter}
          onFilterChange={setFilter}
          search={search}
          onSearchChange={setSearch}
          sort={sort}
          onSortChange={setSort}
        />
      </div>
    </main>
  );
}
