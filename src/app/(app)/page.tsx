import HomeLoading from "./loading";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { homeRepo, leaderboardRepo } from "@/data";
import { HomeScreen } from "@/features/home";
import { todayISO } from "@/lib/time";
import { loadMyAssignments } from "@/server/assignments/load";
import { requireViewer } from "@/server/auth/session";
import { getOnboardingStatus } from "@/server/onboarding/status";
import type { LeaderboardEntry } from "@/lib/types";

async function HomeContent() {
  const viewer = await requireViewer();
  const { onboarded } = await getOnboardingStatus(viewer.id);
  if (!onboarded) {
    redirect("/setup");
  }

  const [homeData, assignments] = await Promise.all([
    homeRepo.getHome(viewer.id),
    loadMyAssignments(viewer.id),
  ]);

  let myRank: LeaderboardEntry | null = null;
  try {
    const leaderboard = await leaderboardRepo.get(viewer.id, "team", "week");
    myRank = leaderboard.me ?? null;
  } catch {
    myRank = null;
  }

  return (
    <HomeScreen
      data={homeData}
      myRank={myRank}
      assignments={assignments}
      todayIso={todayISO()}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <HomeContent />
    </Suspense>
  );
}
