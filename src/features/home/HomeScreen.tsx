"use client";

import { Rise, Stagger } from "@/components/ui/Motion";
import { ThemeColor } from "@/components/ui/ThemeColor";
import { ArcadeTeaser } from "@/features/arcade/ArcadeTeaser";
import type { MyAssignmentsView } from "@/lib/assignments";
import type { HomeData, LeaderboardEntry } from "@/lib/types";
import { AssignmentsCard } from "./AssignmentsCard";
import { CategoryGrid } from "./CategoryGrid";
import { HabitStrip } from "./HabitStrip";
import { HomeHeader } from "./HomeHeader";
import { LeaderboardTeaser } from "./LeaderboardTeaser";
import { QuestList } from "./QuestList";
import { TodayCard } from "./TodayCard";

export interface HomeScreenProps {
  data: HomeData;
  myRank: LeaderboardEntry | null;
  assignments?: MyAssignmentsView;
  todayIso?: string;
}

export function HomeScreen({ data, myRank, assignments, todayIso }: HomeScreenProps) {
  const hasOpenAssignments =
    assignments?.items.some((item) => item.status !== "done") ?? false;

  return (
    <main className="mx-auto w-full max-w-md overflow-x-clip px-4 pt-[18px] md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12">
      <ThemeColor color="cream" />
      <Stagger
        className="flex flex-col gap-[22px] lg:grid lg:grid-cols-12 lg:items-start lg:gap-6"
        gap={0.07}
      >
        <Rise className="lg:col-span-12 lg:col-start-1 lg:row-start-1">
          <HomeHeader
            user={data.user}
            streak={data.streak}
            xpProgress={data.xpProgress}
            xpToNext={data.xpToNext}
          />
        </Rise>
        {hasOpenAssignments && (
          <Rise className="lg:col-span-12 lg:col-start-1 lg:row-start-2">
            <AssignmentsCard assignments={assignments} todayIso={todayIso} />
          </Rise>
        )}
        <Rise
          className={
            hasOpenAssignments
              ? "lg:col-span-7 lg:col-start-1 lg:row-start-3 xl:col-span-8"
              : "lg:col-span-7 lg:col-start-1 lg:row-start-2 xl:col-span-8"
          }
        >
          <TodayCard
            challenge={data.challenge}
            continueTraining={data.continueTraining}
          />
        </Rise>
        <Rise
          className={
            hasOpenAssignments
              ? "lg:col-span-5 lg:col-start-8 lg:row-start-3 xl:col-span-4 xl:col-start-9"
              : "lg:col-span-5 lg:col-start-8 lg:row-start-2 xl:col-span-4 xl:col-start-9"
          }
        >
          <QuestList quests={data.quests} />
        </Rise>
        <Rise
          className={
            hasOpenAssignments
              ? "lg:col-span-12 lg:col-start-1 lg:row-start-5"
              : "lg:col-span-12 lg:col-start-1 lg:row-start-4"
          }
        >
          <ArcadeTeaser />
        </Rise>
        <Rise
          className={
            hasOpenAssignments
              ? "lg:col-span-7 lg:col-start-1 lg:row-start-4 xl:col-span-8"
              : "lg:col-span-7 lg:col-start-1 lg:row-start-3 xl:col-span-8"
          }
        >
          <CategoryGrid categories={data.categories} />
        </Rise>
        <Rise
          className={
            hasOpenAssignments
              ? "lg:col-span-12 lg:col-start-1 lg:row-start-6"
              : "lg:col-span-12 lg:col-start-1 lg:row-start-5"
          }
        >
          <HabitStrip habits={data.habits} />
        </Rise>
        <Rise
          className={
            hasOpenAssignments
              ? "lg:col-span-5 lg:col-start-8 lg:row-start-4 xl:col-span-4 xl:col-start-9"
              : "lg:col-span-5 lg:col-start-8 lg:row-start-3 xl:col-span-4 xl:col-start-9"
          }
        >
          <LeaderboardTeaser myRank={myRank} />
        </Rise>
      </Stagger>
    </main>
  );
}
