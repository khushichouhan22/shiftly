"use client";

import { useState } from "react";
import { Card, cn } from "@/components/ui";
import type { ManagerActivityDay } from "@/lib/manager";
import { formatShortDay } from "./helpers";

export interface ActivityChartProps {
  trend: readonly ManagerActivityDay[];
  memberCount: number;
  todayIso: string;
}

export function ActivityChart({
  trend,
  memberCount,
  todayIso,
}: ActivityChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const maxMembers = Math.max(
    1,
    memberCount,
    ...trend.map((day) => day.activeMembers),
  );
  const midTick = maxMembers > 1 ? Math.round(maxMembers / 2) : null;
  const activeDay = activeIndex !== null ? (trend[activeIndex] ?? null) : null;

  return (
    <Card tone="paper" padding="lg" className="flex flex-col justify-between rounded-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">Last 14 days</h2>
          <p className="mt-0.5 text-xs font-semibold text-ink-soft">
            Active members per day (team size {memberCount})
          </p>
        </div>

        <div
          aria-live="polite"
          className="min-h-8 rounded-pill bg-cream px-3.5 py-1.5 text-xs font-bold text-ink"
        >
          {activeDay ? (
            <span>
              {activeDay.date === todayIso ? "Today" : formatShortDay(activeDay.date)}
              {": "}
              {activeDay.activeMembers} of {memberCount} active, {activeDay.xp} XP
            </span>
          ) : (
            <span className="text-ink-soft">
              Hover or focus a bar for details
            </span>
          )}
        </div>
      </div>

      {trend.length === 0 ? (
        <div className="mt-6 flex min-h-52 items-center justify-center rounded-2xl bg-cream p-6 text-center">
          <p className="text-sm font-medium text-ink-soft">
            No daily activity recorded for the last 14 days yet.
          </p>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex gap-3">
            {/* Y-axis labels */}
            <div
              aria-hidden="true"
              className="flex h-44 flex-col justify-between pb-1 text-right text-xs font-bold text-ink-soft tabular-nums"
            >
              <span>{maxMembers}</span>
              {midTick !== null && midTick < maxMembers ? (
                <span>{midTick}</span>
              ) : (
                <span />
              )}
              <span>0</span>
            </div>

            {/* Bars area */}
            <div className="relative flex-1">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 bottom-0 flex flex-col justify-between"
              >
                <span className="block border-t border-dashed border-muted" />
                <span className="block border-t border-dashed border-muted" />
                <span className="block border-t border-muted" />
              </div>

              <div
                role="group"
                aria-label="Daily active members over the last 14 days"
                className="relative z-10 grid h-44 items-end gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${trend.length}, minmax(0, 1fr))`,
                }}
              >
                {trend.map((day, index) => {
                  const isToday = day.date === todayIso;
                  const isSelected = activeIndex === index;
                  const heightPct =
                    day.activeMembers <= 0
                      ? 4
                      : Math.max(8, Math.round((day.activeMembers / maxMembers) * 100));
                  const dayLabel = isToday ? "Today" : formatShortDay(day.date);

                  return (
                    <div
                      key={day.date}
                      className="relative flex h-full flex-col items-center justify-end"
                    >
                      {isSelected && (
                        <div
                          role="tooltip"
                          className="pointer-events-none absolute -top-11 z-20 rounded-xl bg-ink px-2.5 py-1 text-center text-xs font-bold whitespace-nowrap text-cream shadow-sm"
                        >
                          {day.activeMembers} active, {day.xp} XP
                        </div>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onMouseLeave={() =>
                          setActiveIndex((prev) => (prev === index ? null : prev))
                        }
                        onFocus={() => setActiveIndex(index)}
                        onBlur={() =>
                          setActiveIndex((prev) => (prev === index ? null : prev))
                        }
                        aria-label={`${dayLabel}: ${day.activeMembers} active members, ${day.xp} XP`}
                        className="group flex h-full w-full items-end justify-center rounded-t-lg px-0.5 pt-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                      >
                        <span
                          className={cn(
                            "block w-full max-w-8 rounded-t-xl transition-[height,background-color] duration-300 ease-out motion-reduce:transition-none",
                            day.activeMembers === 0
                              ? "bg-muted group-hover:bg-ink/25 group-focus-visible:bg-ink/25"
                              : isToday
                                ? "bg-lav-ink group-hover:bg-ink group-focus-visible:bg-ink"
                                : "bg-ink group-hover:bg-lav-ink group-focus-visible:bg-lav-ink",
                          )}
                          style={{ height: `${heightPct}%` }}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* X-axis day labels */}
          <div
            aria-hidden="true"
            className="mt-2 flex gap-3"
          >
            <div className="w-5 flex-none" />
            <div
              className="grid flex-1 gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${trend.length}, minmax(0, 1fr))`,
              }}
            >
              {trend.map((day, index) => {
                const isToday = day.date === todayIso;
                const showTick =
                  isToday || index === 0 || index === trend.length - 1 || index % 3 === 0;
                return (
                  <span
                    key={day.date}
                    className={cn(
                      "truncate text-center text-xs font-semibold",
                      isToday ? "font-extrabold text-lav-ink" : "text-ink-soft",
                    )}
                  >
                    {isToday ? "Today" : showTick ? formatShortDay(day.date) : ""}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Accessible sr-only data table */}
          <table className="sr-only">
            <caption>Daily active members and XP for the last 14 days</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Active members</th>
                <th scope="col">XP</th>
              </tr>
            </thead>
            <tbody>
              {trend.map((day) => (
                <tr key={day.date}>
                  <td>{day.date === todayIso ? `${day.date} (Today)` : day.date}</td>
                  <td>{day.activeMembers}</td>
                  <td>{day.xp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
