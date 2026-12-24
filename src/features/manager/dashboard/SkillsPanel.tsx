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
    <Card tone="paper" padding="lg" className="flex flex-col rounded-card">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">Skills</h2>
          <p className="mt-0.5 text-xs font-semibold text-ink-soft">
            Average score and team participation
          </p>
        </div>
      </div>

      {metrics.length === 0 ? (
        <div className="mt-5 flex flex-1 items-center justify-center rounded-2xl bg-cream p-6 text-center">
          <p className="text-sm font-medium text-ink-soft">
            No skill categories available yet.
          </p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {metrics.map((cat) => {
            const isWeakest = weakestCategory?.categoryKey === cat.categoryKey;
            const barWidth = cat.averageScore ?? 0;
            const triedPct = Math.round(cat.completionRate * 100);

            return (
              <li
                key={cat.categoryKey}
                className={cn(
                  "rounded-2xl p-3.5",
                  isWeakest ? "bg-peach/45" : "bg-cream",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "inline-block size-2.5 flex-none rounded-full",
                          TONE_ACCENT[cat.colorToken],
                        )}
                      />
                      <span className="text-sm font-extrabold text-ink">
                        {cat.categoryName}
                      </span>
                      {isWeakest && (
                        <span className="rounded-pill bg-ink px-2.5 py-0.5 text-xs font-extrabold text-lime">
                          Needs work
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-ink-soft">
                      {triedPct}% of team tried
                    </p>
                  </div>

                  <span className="flex-none text-sm font-extrabold text-ink tabular-nums">
                    {cat.averageScore !== null
                      ? `${cat.averageScore}%`
                      : "No score yet"}
                  </span>
                </div>

                <div className="mt-2.5 h-2 overflow-hidden rounded-pill bg-paper">
                  <div
                    className="h-full rounded-pill bg-ink transition-[width] duration-500 ease-out motion-reduce:transition-none"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                {isWeakest && (
                  <div className="mt-2.5 flex justify-end">
                    <Link
                      href={assignHref}
                      className="inline-flex min-h-8 items-center rounded-pill bg-ink px-3.5 text-xs font-extrabold text-cream transition-colors hover:bg-lav-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                    >
                      Assign practice
                    </Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
