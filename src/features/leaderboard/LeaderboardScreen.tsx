"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { BracketHeadline, Card, GameObject, Rise, ThemeColor, cn } from "@/components/ui";
import type { Leaderboard, LeaderboardPeriod, LeaderboardScope } from "@/lib/types";
import { Podium } from "./Podium";
import { RankRow } from "./RankRow";
import { SegmentedControl } from "./SegmentedControl";

export interface LeaderboardScreenProps {
  leaderboard: Leaderboard;
  /** Selected tabs (may run ahead of `leaderboard` while the next one loads). */
  scope: LeaderboardScope;
  period: LeaderboardPeriod;
  /** Formatted countdown such as "2d 4h"; null for all-time. */
  resetsIn: string | null;
  pending?: boolean;
  onChange: (next: { scope: LeaderboardScope; period: LeaderboardPeriod }) => void;
}

const SCOPES = [
  { value: "team", label: "Team" },
  { value: "company", label: "Company" },
] as const;
const PERIODS = [
  { value: "week", label: "This week" },
  { value: "all", label: "All time" },
] as const;

const LIST_VARIANTS = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035, delayChildren: 0.05 } },
} as const;

export function LeaderboardScreen({
  leaderboard,
  scope,
  period,
  resetsIn,
  pending = false,
  onChange,
}: LeaderboardScreenProps) {
  const { entries, me } = leaderboard;
  const top = entries.slice(0, 3);
  const rest = entries.slice(3);

  const [meEl, setMeEl] = useState<HTMLElement | null>(null);
  const [meVisible, setMeVisible] = useState(false);
  const meRef = useCallback((el: HTMLElement | null) => setMeEl(el), []);

  useEffect(() => {
    if (!meEl) return;
    const io = new IntersectionObserver(([e]) => setMeVisible(e?.isIntersecting ?? false), {
      rootMargin: "0px 0px -110px 0px",
    });
    io.observe(meEl);
    return () => {
      io.disconnect();
      setMeVisible(false);
    };
  }, [meEl]);

  const showPinned = entries.length > 0 && (!meEl || !meVisible);
  const key = `${leaderboard.scope}-${leaderboard.period}`;
  const busy = pending || leaderboard.scope !== scope || leaderboard.period !== period;
  const twoColumn = rest.length > 0;

  return (
    <MotionConfig reducedMotion="user">
      <ThemeColor color="cream" />
      <main className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12">
        <header className="lg:flex lg:items-end lg:justify-between lg:gap-6">
          <div>
            <p className="text-[13px] font-bold tracking-[0.06em] text-ink-soft uppercase">Leaderboard</p>
            <BracketHeadline size="h1" className="mt-1.5 lg:text-[42px]">
              {"Climb the\n[board]"}
            </BracketHeadline>
          </div>

          <div className="mt-5 flex flex-col gap-2 lg:mt-0 lg:w-[260px] lg:flex-none xl:w-auto xl:flex-row xl:items-center xl:gap-2.5">
            <SegmentedControl
              label="Scope"
              value={scope}
              options={SCOPES}
              onChange={(v) => onChange({ scope: v, period })}
              className="xl:w-[260px]"
            />
            <SegmentedControl
              label="Period"
              size="sm"
              value={period}
              options={PERIODS}
              onChange={(v) => onChange({ scope, period: v })}
              className="xl:h-12 xl:w-[260px]"
            />
          </div>
        </header>

        <div className="mt-3 flex min-h-8 items-center gap-2 text-[13px] font-bold text-ink-soft lg:mt-5" aria-live="polite">
          {period === "week" ? (
            <>
              <GameObject name="calendar" size={24} />
              <span>{resetsIn ? `Resets in ${resetsIn}` : "Resets every Monday"}</span>
            </>
          ) : (
            <>
              <GameObject name="trophy" size={24} />
              <span>Every XP you ever earned</span>
            </>
          )}
        </div>

        <div className={cn("mt-3 transition-opacity duration-200 lg:mt-4", busy && "opacity-50")} aria-busy={busy}>
          {entries.length === 0 ? (
            <Rise>
              <Card tone="lav" padding="lg" className="flex flex-col items-center gap-3 text-center lg:mx-auto lg:max-w-lg">
                <GameObject name="rocket" size={96} float />
                <h2 className="text-[22px] leading-tight font-extrabold tracking-tight">
                  {leaderboard.period === "week" ? "A fresh week" : "Nobody here yet"}
                </h2>
                <p className="text-sm font-medium text-ink/75">
                  {leaderboard.period === "week"
                    ? "No XP yet this week. Finish a scenario or check in a habit and take the lead."
                    : "Earn some XP and you will show up here."}
                </p>
              </Card>
            </Rise>
          ) : (
            <div
              key={key}
              className={cn(
                twoColumn
                  ? "lg:grid lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)]"
                  : "lg:mx-auto lg:mt-4 lg:max-w-[520px]",
              )}
            >
              <div
                className={cn(
                  twoColumn && "lg:sticky lg:top-8",
                  top.length === 1 && "lg:mx-auto lg:max-w-[180px]",
                  top.length === 2 && "lg:mx-auto lg:max-w-[350px]",
                )}
              >
                <Podium top={top} meId={me.user.id} meRef={meRef} />
              </div>
              {twoColumn && (
                <motion.ul
                  className="mt-4 flex flex-col gap-2 lg:mt-0"
                  variants={LIST_VARIANTS}
                  initial="hidden"
                  animate="show"
                >
                  {rest.map((e) => (
                    <RankRow
                      key={e.user.id}
                      entry={e}
                      scope={leaderboard.scope}
                      isMe={e.user.id === me.user.id}
                      rowRef={e.user.id === me.user.id ? meRef : undefined}
                    />
                  ))}
                </motion.ul>
              )}
            </div>
          )}
        </div>
      </main>

      <AnimatePresence>
        {showPinned && (
          <motion.div
            key="pinned"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ type: "spring", stiffness: 340, damping: 26 }}
            className="pointer-events-none fixed inset-x-3.5 bottom-24 z-30 mx-auto max-w-md md:inset-x-0 md:max-w-2xl md:px-gutter lg:bottom-6 lg:max-w-none lg:px-0 lg:pl-[248px]"
          >
            <div className="lg:mx-auto lg:w-full lg:max-w-[1280px] lg:px-8">
              <div
                className={cn(
                  twoColumn
                    ? "lg:grid lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)]"
                    : "lg:mx-auto lg:max-w-[520px]",
                )}
              >
                <ul
                  aria-label="Your rank"
                  className={cn("pointer-events-auto", twoColumn && "lg:col-start-2")}
                >
                  <RankRow entry={me} scope={leaderboard.scope} isMe pinned />
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
