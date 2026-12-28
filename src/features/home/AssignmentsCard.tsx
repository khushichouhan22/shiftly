import Link from "next/link";
import { BracketHeadline } from "@/components/ui/BracketHeadline";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { GameObject } from "@/components/ui/GameObject";
import {
  formatAssignmentDue,
  stripTitleBrackets,
} from "@/features/assignments/helpers";
import type { MyAssignmentsView } from "@/lib/assignments";
import { todayISO } from "@/lib/time";

export interface AssignmentsCardProps {
  assignments?: MyAssignmentsView;
  todayIso?: string;
}

/** Clear Home card when the employee has open or overdue assignments; renders nothing otherwise. */
export function AssignmentsCard({
  assignments,
  todayIso = todayISO(),
}: AssignmentsCardProps) {
  const openItems =
    assignments?.items.filter((item) => item.status !== "done") ?? [];
  if (openItems.length === 0) return null;

  const top = openItems[0];
  if (!top) return null;

  const overdueCount = openItems.filter(
    (item) => item.status === "overdue",
  ).length;
  const dueText = formatAssignmentDue(top.dueDate, todayIso, top.status);

  return (
    <section aria-label="Assigned training">
      <Link
        href="/assignments"
        className={cn(
          "group flex items-center gap-3.5 rounded-card bg-paper p-3.5 transition-transform duration-300 ease-spring hover:-translate-y-0.5 active:scale-[0.98]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink lg:p-4",
          overdueCount > 0
            ? "ring-2 ring-red/35 hover:ring-red/60"
            : "ring-2 ring-lav hover:ring-lav-ink/60",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "grid size-12 flex-none place-items-center rounded-[16px]",
            overdueCount > 0 ? "bg-peach" : "bg-lav",
          )}
        >
          <GameObject name="calendar" size={34} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {overdueCount > 0 ? (
              <span className="inline-block rounded-pill bg-red px-2.5 py-[5px] text-[11px] leading-none font-bold tracking-[0.06em] text-paper uppercase">
                {overdueCount} overdue
              </span>
            ) : (
              <Chip tone="lav">Assigned</Chip>
            )}
            <span className="text-xs font-bold text-ink-soft">
              {openItems.length === 1
                ? "1 open"
                : `${openItems.length} open`}
            </span>
          </div>

          <BracketHeadline as="h2" size="h3" className="mt-1.5">
            {openItems.length === 1
              ? "Assigned [training]"
              : `${openItems.length} [assignments] waiting`}
          </BracketHeadline>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs lg:text-[13px]">
            <span className="max-w-full truncate font-semibold text-ink-soft">
              {stripTitleBrackets(top.title)}
            </span>
            <span
              className={
                top.status === "overdue"
                  ? "flex-none font-extrabold text-red"
                  : "flex-none font-extrabold text-ink"
              }
            >
              · {dueText}
            </span>
          </div>
        </div>

        <span className="inline-flex min-h-10 flex-none items-center rounded-pill bg-ink px-4 text-[13px] font-extrabold text-cream transition-colors group-hover:bg-ink/85">
          View
        </span>
      </Link>
    </section>
  );
}
