import { Card } from "@/components/ui";
import type { ManagerKpis } from "@/lib/manager";

export interface KpiRowProps {
  kpis: ManagerKpis;
  hasHabits: boolean;
  hasAssignments: boolean;
}

export function KpiRow({ kpis, hasHabits, hasAssignments }: KpiRowProps) {
  return (
    <section
      aria-label="Team key metrics"
      className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5"
    >
      <Card tone="paper" padding="md" className="flex flex-col justify-between rounded-card">
        <span className="text-xs font-bold tracking-[0.04em] whitespace-nowrap text-ink-soft uppercase">
          Active last 3 days
        </span>
        <p className="mt-2 text-3xl leading-none font-extrabold tracking-tight tabular-nums">
          {kpis.activeLast3Days}
          <span className="text-base font-bold text-ink-soft">
            {" "}
            of {kpis.memberCount}
          </span>
        </p>
        <p className="mt-2 text-xs font-semibold text-ink-soft">
          {kpis.weeklyTeamXp} XP earned this week
        </p>
      </Card>

      <Card tone="sky" padding="md" className="flex flex-col justify-between rounded-card">
        <span className="text-xs font-bold tracking-[0.04em] whitespace-nowrap text-ink/75 uppercase">
          Average score
        </span>
        <p
          className={
            kpis.averageScore !== null
              ? "mt-2 text-3xl leading-none font-extrabold tracking-tight tabular-nums"
              : "mt-2 text-lg leading-snug font-extrabold tracking-tight"
          }
        >
          {kpis.averageScore !== null ? `${kpis.averageScore}%` : "No score yet"}
        </p>
        <p className="mt-2 text-xs font-semibold text-ink/75">
          Across finished scenarios
        </p>
      </Card>

      <Card tone="lime" padding="md" className="flex flex-col justify-between rounded-card">
        <span className="text-xs font-bold tracking-[0.04em] whitespace-nowrap text-ink/75 uppercase">
          Habit consistency
        </span>
        <p
          className={
            hasHabits
              ? "mt-2 text-3xl leading-none font-extrabold tracking-tight tabular-nums"
              : "mt-2 text-lg leading-snug font-extrabold tracking-tight"
          }
        >
          {hasHabits ? `${kpis.habitConsistencyPct}%` : "No habits yet"}
        </p>
        <p className="mt-2 text-xs font-semibold text-ink/75">
          4-week check-in average
        </p>
      </Card>

      <Card tone="lav" padding="md" className="flex flex-col justify-between rounded-card">
        <span className="text-xs font-bold tracking-[0.04em] whitespace-nowrap text-ink/75 uppercase">
          Assignments done
        </span>
        <p
          className={
            hasAssignments
              ? "mt-2 text-3xl leading-none font-extrabold tracking-tight tabular-nums"
              : "mt-2 text-lg leading-snug font-extrabold tracking-tight"
          }
        >
          {hasAssignments ? `${kpis.assignmentCompletionPct}%` : "None yet"}
        </p>
        <p className="mt-2 text-xs font-semibold text-ink/75">
          Assigned practice finished
        </p>
      </Card>

      <Card
        tone={kpis.inactiveCount > 0 ? "peach" : "paper"}
        padding="md"
        className="flex flex-col justify-between rounded-card"
      >
        <span className="text-xs font-bold tracking-[0.04em] whitespace-nowrap text-ink/75 uppercase">
          Inactive 3+ days
        </span>
        <p className="mt-2 text-3xl leading-none font-extrabold tracking-tight tabular-nums">
          {kpis.inactiveCount}
        </p>
        <p className="mt-2 text-xs font-semibold text-ink/75">
          {kpis.inactiveCount > 0
            ? "Needs a check-in soon"
            : "Everyone active recently"}
        </p>
      </Card>
    </section>
  );
}
