"use client";

import Link from "next/link";
import { Avatar, Card, Chip, GameObject, cn } from "@/components/ui";
import type { GameObjectName, SurfaceTone } from "@/components/ui";
import { AdminPageHeader } from "@/features/admin";
import type { AdminOverviewData } from "./types";

export interface AdminOverviewScreenProps {
  data: AdminOverviewData;
}

interface QuickLinkItem {
  readonly label: string;
  readonly description: string;
  readonly href: string;
  readonly icon: GameObjectName;
  readonly tone: SurfaceTone;
  readonly meta?: string;
}

function formatAttemptTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function StarsDisplay({ stars }: { stars: number }) {
  const filled = Math.max(0, Math.min(3, stars));
  return (
    <span
      aria-label={`${filled} of 3 stars`}
      className="inline-flex items-center gap-0.5 text-sm font-extrabold text-ink"
    >
      {[1, 2, 3].map((idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className={idx <= filled ? "text-ink" : "text-ink-soft/35"}
        >
          ★
        </span>
      ))}
    </span>
  );
}

export function AdminOverviewScreen({ data }: AdminOverviewScreenProps) {
  const quickLinks: readonly QuickLinkItem[] = [
    {
      label: "Users",
      description: "Manage accounts, roles, and team placement",
      href: "/admin/users",
      icon: "headset",
      tone: "paper",
      meta: `${data.usersByRole.total} total`,
    },
    {
      label: "Teams",
      description: "Create teams and assign team managers",
      href: "/admin/teams",
      icon: "calendar",
      tone: "sky",
      meta: `${data.teamsCount} teams`,
    },
    {
      label: "Scenarios",
      description: "Author guided steps, choices, and publish status",
      href: "/admin/scenarios",
      icon: "rocket",
      tone: "lime",
      meta: `${data.scenarios.published} live`,
    },
    {
      label: "Categories",
      description: "Organize skill tracks and boss personas",
      href: "/admin/categories",
      icon: "puzzle",
      tone: "peach",
      meta: `${data.categoriesCount} tracks`,
    },
    {
      label: "Badges",
      description: "Configure achievement rules and icons",
      href: "/admin/badges",
      icon: "medal",
      tone: "lav",
      meta: `${data.badgesCount} badges`,
    },
  ];

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="Admin [overview]"
        subtitle="Directory counts, 7-day training pulse, team snapshots, and quick links."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/manager"
              className="inline-flex min-h-10 items-center rounded-pill bg-paper px-4 text-sm font-extrabold text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              Team dashboards &rarr;
            </Link>
            <Link
              href="/admin/badges"
              className="inline-flex min-h-10 items-center rounded-pill bg-ink px-4 text-sm font-extrabold text-cream transition-colors hover:bg-ink/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              Manage badges
            </Link>
          </div>
        }
      />

      {/* Primary KPI summary */}
      <section
        aria-label="System directory and activity counts"
        className="grid grid-cols-2 gap-4 xl:grid-cols-4"
      >
        <Card tone="paper" padding="lg" className="flex flex-col justify-between rounded-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-[0.06em] text-ink-soft uppercase">
              Users by role
            </span>
            <Chip tone="paper">{data.usersByRole.total} total</Chip>
          </div>
          <p className="mt-3 text-4xl leading-none font-extrabold tracking-tight tabular-nums">
            {data.usersByRole.total}
          </p>
          <dl className="mt-4 flex justify-between gap-2 border-t border-muted pt-3 text-xs">
            <div>
              <dt className="font-semibold text-ink-soft">Employees</dt>
              <dd className="mt-0.5 text-base font-extrabold tabular-nums">
                {data.usersByRole.employee}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink-soft">Managers</dt>
              <dd className="mt-0.5 text-base font-extrabold tabular-nums">
                {data.usersByRole.manager}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink-soft">Admins</dt>
              <dd className="mt-0.5 text-base font-extrabold tabular-nums">
                {data.usersByRole.admin}
              </dd>
            </div>
          </dl>
        </Card>

        <Card tone="sky" padding="lg" className="flex flex-col justify-between rounded-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-[0.06em] text-ink/75 uppercase">
              Teams
            </span>
            <Chip tone="paper">Active org</Chip>
          </div>
          <p className="mt-3 text-4xl leading-none font-extrabold tracking-tight tabular-nums">
            {data.teamsCount}
          </p>
          <p className="mt-4 border-t border-ink/10 pt-3 text-xs font-bold text-ink/80">
            {data.teamsAtAGlance.filter((t) => t.managerName !== null).length} of{" "}
            {data.teamsCount} teams have an assigned manager
          </p>
        </Card>

        <Card tone="lime" padding="lg" className="flex flex-col justify-between rounded-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-[0.06em] text-ink/75 uppercase">
              Scenarios
            </span>
            <Chip tone="paper">{data.categoriesCount} categories</Chip>
          </div>
          <p className="mt-3 text-4xl leading-none font-extrabold tracking-tight tabular-nums">
            {data.scenarios.published}
            <span className="ml-1.5 text-base font-bold text-ink/75">
              published
            </span>
          </p>
          <div className="mt-4 flex items-center justify-between border-t border-ink/10 pt-3 text-xs font-bold text-ink/80">
            <span>{data.scenarios.draft} draft</span>
            <span>{data.scenarios.total} total</span>
          </div>
        </Card>

        <Card tone="lav" padding="lg" className="flex flex-col justify-between rounded-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-[0.06em] text-ink/75 uppercase">
              Activity (7 days)
            </span>
            <Chip tone="paper" className="whitespace-nowrap">Last 7d</Chip>
          </div>
          <p className="mt-3 text-4xl leading-none font-extrabold tracking-tight tabular-nums">
            {data.activityLast7Days.activeUsers}
            <span className="ml-1.5 text-base font-bold text-ink/75">
              active users
            </span>
          </p>
          <div className="mt-4 flex items-center justify-between border-t border-ink/10 pt-3 text-xs font-bold text-ink/80">
            <span className="tabular-nums">
              {data.activityLast7Days.attempts} attempts
            </span>
            <span className="tabular-nums">
              {data.activityLast7Days.bossChats} boss chats
            </span>
          </div>
        </Card>
      </section>

      {/* Quick links */}
      <section aria-label="Quick links">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold tracking-tight text-ink">
            Quick links
          </h2>
          <Link
            href="/manager/assignments"
            className="text-xs font-extrabold text-ink-soft underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
          >
            Manager assignments &rarr;
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              <Card
                tone={item.tone}
                padding="md"
                className="flex h-full flex-col justify-between rounded-card transition-transform duration-200 group-hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <GameObject name={item.icon} size={36} />
                  {item.meta && (
                    <span className="rounded-pill bg-cream/85 px-2.5 py-1 text-[11px] font-extrabold text-ink tabular-nums">
                      {item.meta}
                    </span>
                  )}
                </div>
                <div className="mt-3">
                  <p className="text-base font-extrabold text-ink">
                    {item.label}{" "}
                    <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-0.5">
                      &rarr;
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-ink/75">
                    {item.description}
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent attempts + Teams at a glance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card tone="paper" padding="lg" className="rounded-card lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-ink">
                Recent attempts
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-ink-soft">
                Latest completed guided scenarios across all teams
              </p>
            </div>
            <Chip tone="lime">{data.activityLast7Days.attempts} in 7d</Chip>
          </div>

          {data.recentAttempts.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-cream p-8 text-center">
              <p className="text-sm font-medium text-ink-soft">
                No completed scenario attempts recorded yet.
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table
                aria-label="Recent scenario attempts"
                className="w-full border-collapse text-left text-sm"
              >
                <thead>
                  <tr className="border-b border-muted text-xs font-extrabold text-ink-soft">
                    <th scope="col" className="py-2.5 pr-3">
                      Learner
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Scenario
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right">
                      Score
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right">
                      Stars
                    </th>
                    <th scope="col" className="py-2.5 pl-3 text-right">
                      Finished
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-muted">
                  {data.recentAttempts.map((attempt) => (
                    <tr key={attempt.id} className="transition-colors hover:bg-cream">
                      <td className="py-3 pr-3 align-middle">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            name={attempt.userName}
                            avatarKey={attempt.userAvatarKey}
                            size="sm"
                          />
                          <span className="font-bold text-ink">
                            {attempt.userName}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <p className="font-bold text-ink">
                          {attempt.scenarioTitle.replace(/[\[\]]/g, "")}
                        </p>
                        <p className="text-xs font-semibold text-ink-soft">
                          {attempt.categoryName}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right align-middle font-extrabold tabular-nums">
                        <span className="whitespace-nowrap">{attempt.score} pts</span>
                        <span className="block text-[11px] font-bold text-ink-soft">
                          +{attempt.xpEarned} XP
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right align-middle">
                        <StarsDisplay stars={attempt.stars} />
                      </td>
                      <td className="py-3 pl-3 text-right align-middle text-xs font-semibold whitespace-nowrap text-ink-soft tabular-nums">
                        {formatAttemptTime(attempt.completedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card tone="paper" padding="lg" className="rounded-card lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-ink">
                Teams at a glance
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-ink-soft">
                Managers, headcount, and active assignments
              </p>
            </div>
            <Link
              href="/admin/teams"
              className="rounded-pill bg-cream px-3 py-1.5 text-xs font-extrabold text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              <span className="whitespace-nowrap">All teams &rarr;</span>
            </Link>
          </div>

          {data.teamsAtAGlance.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-cream p-8 text-center">
              <p className="text-sm font-medium text-ink-soft">
                No teams created yet.
              </p>
            </div>
          ) : (
            <ul className="mt-4 flex flex-col gap-2.5">
              {data.teamsAtAGlance.map((team) => (
                <li key={team.id}>
                  <Link
                    href={`/manager?team=${encodeURIComponent(team.id)}`}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-cream px-4 py-3 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-ink">
                        {team.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs font-semibold text-ink-soft">
                        {team.managerName
                          ? `Manager: ${team.managerName}`
                          : "No manager assigned"}
                      </p>
                    </div>
                    <div className="flex flex-none items-center gap-2">
                      <span
                        className={cn(
                          "rounded-pill px-2.5 py-1 text-xs font-extrabold tabular-nums",
                          team.memberCount > 0
                            ? "bg-sky text-ink"
                            : "bg-paper text-ink-soft",
                        )}
                      >
                        {team.memberCount}{" "}
                        {team.memberCount === 1 ? "member" : "members"}
                      </span>
                      <span className="rounded-pill bg-paper px-2.5 py-1 text-xs font-bold text-ink-soft tabular-nums">
                        {team.assignmentCount} tasks
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}
