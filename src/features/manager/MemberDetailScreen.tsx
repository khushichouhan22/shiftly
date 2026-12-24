"use client";

import { MotionConfig } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import {
  Avatar,
  BracketHeadline,
  Card,
  Chip,
  MasteryRing,
  StageBadge,
  ThemeColor,
  cn,
  type RingTone,
} from "@/components/ui";
import type { ManagerMemberDetailData } from "@/lib/manager";
import type { CategoryKey } from "@/lib/types";
import { formatShortDate } from "./assignments/assignment-helpers";
import { BossChatsPanel } from "./member/BossChatsPanel";
import {
  categoryCompletionPct,
  findWeakestMemberCategoryKey,
  formatActivityStatus,
} from "./member/member-helpers";

const RING_TONE: Record<CategoryKey, RingTone> = {
  "handling-complaints": "flame",
  "customer-queries": "sky",
  "difficult-customers": "lav-ink",
  "problem-solving": "lime",
};

type AttemptSortKey = "date" | "score" | "xp";

export function MemberDetailScreen({
  data,
}: {
  data: ManagerMemberDetailData;
}) {
  const { member } = data;
  const weakestCategoryKey = findWeakestMemberCategoryKey(data.categoryScores);
  const activityLabel = formatActivityStatus(
    member.inactive,
    member.daysSinceActive,
  );

  const [attemptSort, setAttemptSort] = useState<AttemptSortKey>("date");
  const [attemptDir, setAttemptDir] = useState<"asc" | "desc">("desc");

  const sortedAttempts = [...data.recentAttempts].sort((a, b) => {
    const factor = attemptDir === "asc" ? 1 : -1;
    if (attemptSort === "score") return (a.score - b.score) * factor;
    if (attemptSort === "xp") return (a.xpEarned - b.xpEarned) * factor;
    return a.completedAt.localeCompare(b.completedAt) * factor;
  });

  function toggleAttemptSort(key: AttemptSortKey) {
    if (attemptSort === key) {
      setAttemptDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setAttemptSort(key);
      setAttemptDir("desc");
    }
  }

  function ariaSortFor(key: AttemptSortKey): "ascending" | "descending" | "none" {
    if (attemptSort !== key) return "none";
    return attemptDir === "asc" ? "ascending" : "descending";
  }

  return (
    <MotionConfig reducedMotion="user">
      <ThemeColor color="cream" />
      <main className="w-full space-y-6">
        <div>
          <Link
            href={`/manager?team=${data.teamId}`}
            className="inline-flex min-h-10 items-center gap-2 rounded-pill bg-paper px-4 text-sm font-extrabold text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
          >
            <span aria-hidden="true">←</span>
            <span>Back to {data.teamName}</span>
          </Link>
        </div>

        {/* Header band */}
        <Card tone="lav" padding="lg" className="space-y-5 rounded-[26px]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={member.name} avatarKey={member.avatarKey} size="xl" />
              <div className="min-w-0">
                <BracketHeadline size="h1">{member.name}</BracketHeadline>
                <p className="mt-1 text-sm font-semibold text-ink/80">
                  {member.email} · {data.teamName}
                  {member.lastActiveDate
                    ? ` · Last shift ${formatShortDate(member.lastActiveDate)}`
                    : ""}
                </p>
              </div>
            </div>

            <Chip tone={member.inactive ? "peach" : "lime"}>
              {activityLabel}
            </Chip>
          </div>

          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <div className="flex flex-col justify-between rounded-2xl bg-paper/85 px-3.5 py-3">
              <dt className="text-xs font-bold whitespace-nowrap text-ink-soft">
                Level
              </dt>
              <dd className="mt-1.5 text-xl leading-tight font-extrabold tabular-nums text-ink">
                {member.level}
              </dd>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-paper/85 px-3.5 py-3">
              <dt className="text-xs font-bold whitespace-nowrap text-ink-soft">
                XP this week
              </dt>
              <dd className="mt-1.5 text-xl leading-tight font-extrabold tabular-nums text-ink">
                {member.weeklyXp} XP
              </dd>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-paper/85 px-3.5 py-3">
              <dt className="text-xs font-bold whitespace-nowrap text-ink-soft">
                Average score
              </dt>
              <dd className="mt-1.5 text-xl leading-tight font-extrabold tabular-nums text-ink">
                {member.averageScore !== null
                  ? `${member.averageScore}%`
                  : "No score yet"}
              </dd>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-paper/85 px-3.5 py-3">
              <dt className="text-xs font-bold whitespace-nowrap text-ink-soft">
                Streak / best
              </dt>
              <dd className="mt-1.5">
                <span className="block text-xl leading-tight font-extrabold tabular-nums text-ink">
                  {member.currentStreak}{" "}
                  {member.currentStreak === 1 ? "day" : "days"}
                </span>
                <span className="mt-0.5 block text-xs font-bold text-ink-soft">
                  best {member.bestStreak}
                </span>
              </dd>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-paper/85 px-3.5 py-3">
              <dt className="text-xs font-bold whitespace-nowrap text-ink-soft">
                Boss wins
              </dt>
              <dd className="mt-1.5 text-xl leading-tight font-extrabold tabular-nums text-ink">
                {member.bossWins}
              </dd>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-paper/85 px-3.5 py-3">
              <dt className="text-xs font-bold whitespace-nowrap text-ink-soft">
                Scenarios done
              </dt>
              <dd className="mt-1.5 text-xl leading-tight font-extrabold tabular-nums text-ink">
                {member.scenariosCompleted}
              </dd>
            </div>
          </dl>
        </Card>

        {/* Two columns: ~3/5 left + ~2/5 right */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:items-start">
          {/* Left column (3/5): Skills and Recent training */}
          <div className="min-w-0 space-y-6 lg:col-span-3">
            {/* Skills */}
            <section aria-label="Category skills" className="space-y-3">
              <h2 className="text-xl font-extrabold tracking-tight text-ink">
                Skills
              </h2>
              {data.categoryScores.length === 0 ? (
                <Card
                  tone="paper"
                  padding="lg"
                  className="rounded-card text-sm font-medium text-ink-soft"
                >
                  No skill categories available yet.
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {data.categoryScores.map((category) => {
                    const pct = categoryCompletionPct(
                      category.completedLevels,
                      category.totalLevels,
                    );
                    const isWeakest =
                      weakestCategoryKey === category.categoryKey;
                    return (
                      <Card
                        key={category.categoryKey}
                        tone="paper"
                        padding="md"
                        className={cn(
                          "flex flex-col items-center gap-2 rounded-card text-center",
                          isWeakest && "ring-2 ring-peach",
                        )}
                      >
                        <div className="flex min-h-6 items-center justify-center">
                          {isWeakest && (
                            <span className="rounded-pill bg-peach px-2.5 py-0.5 text-xs font-extrabold text-ink">
                              Weakest area
                            </span>
                          )}
                        </div>
                        <MasteryRing
                          value={pct}
                          tone={RING_TONE[category.categoryKey]}
                          size={64}
                          strokeWidth={7}
                          label={`${category.categoryName} completion`}
                        >
                          <span className="text-xs font-extrabold">{pct}%</span>
                        </MasteryRing>
                        <p className="text-sm leading-tight font-extrabold text-ink">
                          {category.categoryName}
                        </p>
                        <p className="text-xs font-bold text-ink-soft">
                          {category.completedLevels}/{category.totalLevels}{" "}
                          levels
                        </p>
                        <p className="text-xs font-semibold text-ink-soft">
                          {category.averageScore !== null
                            ? `${category.averageScore}% avg`
                            : "No score yet"}
                        </p>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent training table */}
            <section aria-label="Recent training" className="space-y-3">
              <h2 className="text-xl font-extrabold tracking-tight text-ink">
                Recent training
              </h2>
              {data.recentAttempts.length === 0 ? (
                <Card
                  tone="paper"
                  padding="lg"
                  className="rounded-card text-sm font-medium text-ink-soft"
                >
                  No completed scenario attempts yet.
                </Card>
              ) : (
                <Card tone="paper" padding="none" className="rounded-card">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-muted bg-cream/60">
                          <th
                            scope="col"
                            className="px-4 py-3 text-xs font-bold text-ink-soft"
                          >
                            Scenario
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 text-xs font-bold text-ink-soft"
                          >
                            Category
                          </th>
                          <th
                            scope="col"
                            aria-sort={ariaSortFor("score")}
                            className="px-4 py-3 text-xs font-bold text-ink-soft"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAttemptSort("score")}
                              className="inline-flex items-center gap-1 text-xs font-bold text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                            >
                              Score
                            </button>
                          </th>
                          <th
                            scope="col"
                            className="px-4 py-3 text-xs font-bold text-ink-soft"
                          >
                            Stars
                          </th>
                          <th
                            scope="col"
                            aria-sort={ariaSortFor("xp")}
                            className="px-4 py-3 text-xs font-bold text-ink-soft"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAttemptSort("xp")}
                              className="inline-flex items-center gap-1 text-xs font-bold text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                            >
                              XP
                            </button>
                          </th>
                          <th
                            scope="col"
                            aria-sort={ariaSortFor("date")}
                            className="px-4 py-3 text-xs font-bold text-ink-soft"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAttemptSort("date")}
                              className="inline-flex items-center gap-1 text-xs font-bold text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                            >
                              Date
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedAttempts.map((attempt) => (
                          <tr
                            key={attempt.id}
                            className="border-b border-muted/80 last:border-b-0 hover:bg-cream/50"
                          >
                            <td className="px-4 py-3 font-extrabold text-ink">
                              {attempt.scenarioTitle}
                            </td>
                            <td className="px-4 py-3 text-xs font-bold text-ink-soft">
                              {attempt.categoryName}
                            </td>
                            <td className="px-4 py-3 font-extrabold tabular-nums text-ink">
                              {attempt.score}%
                            </td>
                            <td className="px-4 py-3 text-xs font-extrabold whitespace-nowrap text-ink">
                              {attempt.stars}/3
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="inline-block rounded-pill bg-lime px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap text-ink tabular-nums">
                                +{attempt.xpEarned} XP
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap text-ink-soft">
                              {formatShortDate(attempt.completedAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </section>
          </div>

          {/* Right column (2/5): Habits & Assignments */}
          <div className="min-w-0 space-y-6 lg:col-span-2">
            {/* Habits */}
            <section aria-label="Member habits" className="space-y-3">
              <h2 className="text-xl font-extrabold tracking-tight text-ink">
                Habits ({data.habits.length})
              </h2>
              {data.habits.length === 0 ? (
                <Card
                  tone="paper"
                  padding="lg"
                  className="rounded-card text-sm font-medium text-ink-soft"
                >
                  No habits formed yet (needs 3 distinct active days in 14
                  days).
                </Card>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {data.habits.map((habit) => (
                    <li
                      key={habit.key}
                      className="flex items-center justify-between gap-3 rounded-[18px] bg-paper p-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-ink">
                          {habit.title}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-ink-soft">
                          {habit.currentStreak}d streak ·{" "}
                          {Math.round(habit.consistency * 100)}% consistency
                        </p>
                      </div>
                      <div className="flex flex-none flex-wrap items-center justify-end gap-1.5">
                        <StageBadge stage={habit.stage} size="sm" />
                        <span
                          className={cn(
                            "rounded-pill px-2.5 py-1 text-xs font-extrabold",
                            habit.status === "slipping"
                              ? "bg-peach text-ink"
                              : "bg-lime text-ink",
                          )}
                        >
                          {habit.status === "slipping"
                            ? "Slipping"
                            : "On track"}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Assignments */}
            <section aria-label="Member assignments" className="space-y-3">
              <h2 className="text-xl font-extrabold tracking-tight text-ink">
                Assignments ({data.assignments.length})
              </h2>
              {data.assignments.length === 0 ? (
                <Card
                  tone="paper"
                  padding="lg"
                  className="rounded-card text-sm font-medium text-ink-soft"
                >
                  No assignments for this team yet.
                </Card>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {data.assignments.map((assignment) => (
                    <li
                      key={assignment.id}
                      className="flex items-center justify-between gap-3 rounded-[18px] bg-paper p-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-ink">
                          {assignment.scenarioTitle}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-ink-soft">
                          {assignment.categoryName} · Due{" "}
                          {formatShortDate(assignment.dueDate)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "flex-none rounded-pill px-3 py-1 text-xs font-extrabold",
                          assignment.completed
                            ? "bg-lime text-ink"
                            : assignment.isOverdue
                              ? "bg-red text-paper"
                              : "bg-muted text-ink",
                        )}
                      >
                        {assignment.completed
                          ? "Done"
                          : assignment.isOverdue
                            ? "Overdue"
                            : "Pending"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        {/* Full-width Boss chats row below the two columns */}
        <BossChatsPanel key={member.id} bossChats={data.bossChats} />
      </main>
    </MotionConfig>
  );
}
