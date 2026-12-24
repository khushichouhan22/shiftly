import Link from "next/link";
import { Card, cn } from "@/components/ui";
import type { ManagerCategoryMetric } from "@/lib/manager";
import type { ColorToken } from "@/lib/types";
import { managerHref } from "../shell/nav";

const TONE_ACCENT: Record<ColorToken, string> = {
  peach: "bg-peach",
  sky: "bg-sky",
  lav: "bg-lav",
  lime: "bg-lime",
};

const WEAKEST_THRESHOLD = 80;

export interface SkillsPanelProps {
  metrics: readonly ManagerCategoryMetric[];
  weakestCategory: ManagerCategoryMetric | null;
  teamId: string | null;
}

export function SkillsPanel({
  metrics,
  weakestCategory,
  teamId,
}: SkillsPanelProps) {
  const assignHref = managerHref("/manager/assignments", teamId);

  return (
    <Card tone="paper" padding="lg" className="flex w-full flex-1 flex-col rounded-card">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight">Skills</h2>
        <p className="mt-0.5 text-xs font-semibold text-ink-soft">
          Average score and team participation
        </p>
      </div>

      {metrics.length === 0 ? (
        <div className="mt-4 flex flex-1 items-center justify-center rounded-2xl bg-cream p-6 text-center">
          <p className="text-sm font-medium text-ink-soft">
            No skill categories available yet.
          </p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {metrics.map((cat) => {
            const needsWork =
              weakestCategory !== null &&
              weakestCategory.categoryKey === cat.categoryKey &&
              weakestCategory.averageScore !== null &&
              weakestCategory.averageScore < WEAKEST_THRESHOLD;
            const barWidth = cat.averageScore ?? 0;
            const triedPct = Math.round(cat.completionRate * 100);

            return (
              <li
                key={cat.categoryKey}
                className={cn(
                  "rounded-2xl px-3 py-2.5",
                  needsWork ? "bg-peach/45" : "bg-cream",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-block size-2.5 flex-none rounded-full",
                        TONE_ACCENT[cat.colorToken],
                      )}
                    />
                    <span className="truncate text-sm font-extrabold text-ink">
                      {cat.categoryName}
                    </span>
                  </div>

                  <span className="flex-none text-sm font-extrabold whitespace-nowrap text-ink tabular-nums">
                    {cat.averageScore !== null
                      ? `${cat.averageScore}%`
                      : "No score yet"}
                  </span>
                </div>

                <div className="mt-1.5 h-2 overflow-hidden rounded-pill bg-paper">
                  <div
                    className="h-full rounded-pill bg-ink transition-[width] duration-500 ease-out motion-reduce:transition-none"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {needsWork && (
                      <span className="flex-none rounded-pill bg-ink px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-lime">
                        Needs work
                      </span>
                    )}
                    <p className="text-xs font-semibold whitespace-nowrap text-ink-soft">
                      {needsWork ? `${triedPct}% tried` : `${triedPct}% of team tried`}
                    </p>
                  </div>
                  {needsWork && (
                    <Link
                      href={assignHref}
                      aria-label={`Assign practice for ${cat.categoryName}`}
                      className="text-xs font-extrabold whitespace-nowrap text-lav-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                    >
                      Assign
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
