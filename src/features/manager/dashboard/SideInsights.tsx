import Link from "next/link";
import { Avatar, Card, cn } from "@/components/ui";
import type {
  ManagerAssignmentSummary,
  ManagerMemberSummary,
} from "@/lib/manager";
import { managerHref } from "../shell/nav";
import {
  attentionReason,
  formatDueDateWords,
  getOpenAssignmentsDue,
  memberNeedsAttention,
  sortMembers,
} from "./helpers";

export interface SideInsightsProps {
  members: readonly ManagerMemberSummary[];
  assignments: readonly ManagerAssignmentSummary[];
  teamId: string | null;
  todayIso: string;
}

export function SideInsights({
  members,
  assignments,
  teamId,
  todayIso,
}: SideInsightsProps) {
  const attentionMembers = sortMembers(
    members.filter(memberNeedsAttention),
    null,
  ).slice(0, 5);

  const openAssignments = getOpenAssignmentsDue(assignments, 4);
  const assignmentsHref = managerHref("/manager/assignments", teamId);

  return (
    <section
      aria-label="Team highlights"
      className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2"
    >
      <Card tone="paper" padding="lg" className="rounded-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold tracking-tight">
            Needs attention
          </h2>
          {attentionMembers.length > 0 && (
            <span className="rounded-pill bg-peach px-2.5 py-0.5 text-xs font-extrabold text-ink">
              {attentionMembers.length}
            </span>
          )}
        </div>

        {attentionMembers.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-cream p-5 text-center">
            <p className="text-sm font-medium text-ink-soft">
              Everyone on the team is active and on track.
            </p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-2.5">
            {attentionMembers.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/manager/members/${m.id}`}
                  className="flex items-center gap-3 rounded-2xl bg-cream p-3 transition-colors hover:bg-peach/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                >
                  <Avatar name={m.name} avatarKey={m.avatarKey} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {m.name}
                    </p>
                    <p className="truncate text-xs font-semibold text-ink-soft">
                      {attentionReason(m)}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card tone="paper" padding="lg" className="rounded-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold tracking-tight">
            Assignments due
          </h2>
          <Link
            href={assignmentsHref}
            className="rounded-pill px-2.5 py-1 text-xs font-extrabold text-lav-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
          >
            See all
          </Link>
        </div>

        {openAssignments.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-cream p-5 text-center">
            <p className="text-sm font-medium text-ink-soft">
              No open assignments due right now.
            </p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {openAssignments.map((a) => {
              const due = formatDueDateWords(a.dueDate, todayIso);
              const pct =
                a.totalMembers > 0
                  ? Math.round((a.completedCount / a.totalMembers) * 100)
                  : 0;

              return (
                <li
                  key={a.id}
                  className="rounded-2xl bg-cream p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-ink">
                      {a.scenarioTitle}
                    </p>
                    <span className="flex-none text-xs font-extrabold text-ink tabular-nums">
                      {a.completedCount}/{a.totalMembers}
                    </span>
                  </div>

                  <p
                    className={cn(
                      "mt-1 text-xs font-semibold",
                      due.isOverdue ? "text-red" : "text-ink-soft",
                    )}
                  >
                    {due.label}
                  </p>

                  <div className="mt-2.5 h-2 overflow-hidden rounded-pill bg-paper">
                    <div
                      className={cn(
                        "h-full rounded-pill transition-[width] duration-500 ease-out motion-reduce:transition-none",
                        due.isOverdue ? "bg-red" : "bg-ink",
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}
