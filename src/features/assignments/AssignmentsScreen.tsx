import Link from "next/link";
import {
  BracketHeadline,
  Card,
  GameObject,
  Rise,
  Stagger,
  Sticker,
  ThemeColor,
  cn,
} from "@/components/ui";
import type { MyAssignment, MyAssignmentsView } from "@/lib/assignments";
import { todayISO } from "@/lib/time";
import {
  formatAssignmentDue,
  getCategoryVisual,
  lockedLevelHint,
  partitionAssignments,
  stripTitleBrackets,
} from "./helpers";

export interface AssignmentsScreenProps {
  view: MyAssignmentsView;
  /** YYYY-MM-DD in Asia/Kolkata; defaults to todayISO(). */
  todayIso?: string;
}

const STATUS_STYLE = {
  overdue: { label: "Overdue", cls: "bg-red text-paper" },
  todo: { label: "To do", cls: "bg-lav text-ink" },
  done: { label: "Done", cls: "bg-lime text-ink" },
} as const;

function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={16}
      height={16}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="5" y="11" width="14" height="9" rx="2.5" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </svg>
  );
}

function BackArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

function AssignmentCard({
  item,
  todayIso,
}: {
  item: MyAssignment;
  todayIso: string;
}) {
  const visual = getCategoryVisual(item.categoryKey);
  const statusBadge = STATUS_STYLE[item.status];
  const dueText = formatAssignmentDue(item.dueDate, todayIso, item.status);
  const isDueToday = dueText === "Due today" && item.status !== "done";

  const content = (
    <>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "grid size-12 flex-none place-items-center rounded-[16px]",
            item.locked ? "bg-muted text-ink-soft" : visual.tileClass,
          )}
        >
          {item.locked ? (
            <LockIcon className="size-5" />
          ) : (
            <GameObject name={visual.object} size={36} />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-ink-soft">
              {item.categoryName} · Level {item.level}
            </p>
            <span
              className={cn(
                "inline-flex flex-none items-center rounded-pill px-2.5 py-1 text-[11px] leading-none font-extrabold tracking-[0.04em] uppercase",
                statusBadge.cls,
              )}
            >
              {statusBadge.label}
            </span>
          </div>

          <BracketHeadline as="h3" size="h3" className="mt-1.5 break-words">
            {item.title}
          </BracketHeadline>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-muted/70 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "text-xs",
              item.status === "overdue"
                ? "font-extrabold text-red"
                : isDueToday
                  ? "font-extrabold text-ink"
                  : "font-bold text-ink-soft",
            )}
          >
            {dueText}
          </span>
          {item.status === "done" && item.scorePct !== null && (
            <span className="rounded-pill bg-cream px-2.5 py-1 text-xs font-extrabold text-ink tabular-nums">
              Score {Math.round(item.scorePct)}%
            </span>
          )}
        </div>

        {item.locked ? (
          <span className="inline-flex min-h-9 items-center gap-1.5 rounded-pill bg-muted px-3.5 text-xs font-bold text-ink-soft">
            <LockIcon className="size-3.5" />
            {lockedLevelHint(item)}
          </span>
        ) : (
          <span
            className={cn(
              "inline-flex min-h-9 items-center rounded-pill px-4 text-[13px] font-extrabold transition-colors",
              item.status === "done"
                ? "bg-muted text-ink group-hover:bg-ink group-hover:text-cream"
                : "bg-ink text-cream group-hover:bg-ink/85",
            )}
          >
            {item.status === "done" ? "Replay" : "Start"}
          </span>
        )}
      </div>
    </>
  );

  if (item.locked) {
    return (
      <article
        aria-label={`${stripTitleBrackets(item.title)}, locked`}
        className="flex h-full flex-col justify-between rounded-card bg-paper/80 p-4 ring-1 ring-muted lg:p-5"
      >
        {content}
      </article>
    );
  }

  return (
    <Link
      href={`/training/${item.categoryKey}/${item.level}`}
      className={cn(
        "group flex h-full flex-col justify-between rounded-card bg-paper p-4 transition-transform duration-300 ease-spring hover:-translate-y-0.5 active:scale-[0.98]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink lg:p-5",
        item.status === "overdue"
          ? "ring-2 ring-red/30 hover:ring-red/60"
          : "hover:ring-2 hover:ring-ink/15",
      )}
    >
      {content}
    </Link>
  );
}

function EmptyState({
  teamName,
}: {
  teamName: string | null;
}) {
  const noTeam = teamName === null;
  return (
    <Card
      tone="paper"
      padding="lg"
      className="mt-6 flex flex-col items-center px-5 py-8 text-center lg:mt-8 lg:py-12"
    >
      {noTeam ? (
        <Sticker pose="think" size={88} />
      ) : (
        <GameObject name="trophy" size={80} float />
      )}
      <BracketHeadline as="h2" size="h2" className="mt-4">
        {noTeam ? "You are not on a [team] yet" : "No [assignments] yet"}
      </BracketHeadline>
      <p className="mt-2.5 max-w-[44ch] text-sm leading-relaxed font-medium text-ink-soft lg:text-[15px]">
        {noTeam
          ? "Ask your manager or admin to add you to a team. Your assigned training scenarios will appear right here."
          : `Nothing is assigned to ${teamName} right now. Pick any skill in training mode to keep sharpening.`}
      </p>
      <Link
        href="/training"
        className="mt-5 inline-flex min-h-11 items-center rounded-pill bg-ink px-6 text-sm font-extrabold text-cream transition-transform hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink active:scale-95"
      >
        Browse training
      </Link>
    </Card>
  );
}

export function AssignmentsScreen({
  view,
  todayIso = todayISO(),
}: AssignmentsScreenProps) {
  const { open, done, overdueCount, todoCount } = partitionAssignments(view.items);

  return (
    <main className="px-gutter pt-8 pb-6 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12">
      <ThemeColor color="cream" />

      <div className="flex items-center gap-3">
        <Link
          href="/training"
          aria-label="Back to training"
          className="grid size-10 flex-none place-items-center rounded-full bg-paper transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
        >
          <BackArrowIcon />
        </Link>
        <p className="text-[13px] font-bold tracking-[0.06em] text-ink-soft uppercase">
          {view.teamName ? `Assigned · ${view.teamName}` : "Assigned training"}
        </p>
      </div>

      <div className="mt-3 lg:flex lg:items-end lg:justify-between lg:gap-6">
        <BracketHeadline size="h1" className="lg:text-[44px]">
          {"Your [assignments]"}
        </BracketHeadline>

        {view.items.length > 0 && (
          <div
            aria-label="Assignment summary"
            className="mt-3.5 flex flex-wrap gap-2 lg:mt-0"
          >
            {overdueCount > 0 && (
              <span className="inline-flex min-h-9 items-center rounded-pill bg-red px-3.5 text-xs font-extrabold text-paper tabular-nums">
                {overdueCount} overdue
              </span>
            )}
            <span className="inline-flex min-h-9 items-center rounded-pill bg-paper px-3.5 text-xs font-extrabold text-ink tabular-nums">
              {todoCount} to do
            </span>
            <span className="inline-flex min-h-9 items-center rounded-pill bg-lime px-3.5 text-xs font-extrabold text-ink tabular-nums">
              {done.length} done
            </span>
          </div>
        )}
      </div>

      {view.teamName === null || view.items.length === 0 ? (
        <EmptyState teamName={view.teamName} />
      ) : (
        <div className="mt-6 flex flex-col gap-7 lg:mt-8 lg:gap-9">
          {open.length > 0 && (
            <section aria-label="Open assignments">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <BracketHeadline as="h2" size="h3">
                  {"To [complete]"}
                </BracketHeadline>
                <span className="text-xs font-semibold text-ink-soft tabular-nums">
                  {open.length} open
                </span>
              </div>
              <Stagger className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4" gap={0.05}>
                {open.map((item) => (
                  <Rise key={item.id} className="h-full">
                    <AssignmentCard item={item} todayIso={todayIso} />
                  </Rise>
                ))}
              </Stagger>
            </section>
          )}

          {done.length > 0 && (
            <section aria-label="Completed assignments">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <BracketHeadline as="h2" size="h3">
                  Completed
                </BracketHeadline>
                <span className="text-xs font-semibold text-ink-soft tabular-nums">
                  {done.length} done
                </span>
              </div>
              <Stagger className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4" gap={0.05}>
                {done.map((item) => (
                  <Rise key={item.id} className="h-full">
                    <AssignmentCard item={item} todayIso={todayIso} />
                  </Rise>
                ))}
              </Stagger>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
