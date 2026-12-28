import "server-only";

import { homeRepo, leaderboardRepo } from "@/data";
import type { GamesHubSummary, TeamGoalSummary } from "@/lib/games";
import { gamesStore } from "./store";

async function loadTeamGoal(
  userId: string,
  fallbackTeamName: string,
  userWeeklyXpFallback: number,
): Promise<TeamGoalSummary> {
  try {
    const board = await leaderboardRepo.get(userId, "team", "week");
    const entries = board.entries ?? [];
    if (entries.length > 0) {
      const weeklyXp = entries.reduce((sum, e) => sum + e.xp, 0);
      const sorted = [...entries].sort((a, b) => b.xp - a.xp);
      const top = sorted[0];
      const targetXp = Math.max(500, entries.length * 150);
      return {
        teamName: board.me?.user.teamName || fallbackTeamName || "Your team",
        weeklyXp,
        targetXp,
        memberCount: entries.length,
        topContributor: top ? `${top.user.name} (${top.xp} XP)` : null,
      };
    }
  } catch {
    // Fall back gracefully if leaderboard lookup fails
  }
  return {
    teamName: fallbackTeamName || "Your team",
    weeklyXp: userWeeklyXpFallback,
    targetXp: 500,
    memberCount: 1,
    topContributor: null,
  };
}

export async function loadGamePlayState(
  userId: string,
): Promise<{ readonly streakDays: number; readonly chestClaimedToday: boolean }> {
  if (process.env.DATA_SOURCE === "real") {
    try {
      const { db } = await import("@/server/db");
      const [user, stats] = await Promise.all([
        db.user.findUnique({
          where: { id: userId },
          select: { currentStreak: true },
        }),
        gamesStore.loadStats(userId),
      ]);
      return {
        streakDays: user?.currentStreak ?? 0,
        chestClaimedToday: stats.chestClaimedToday,
      };
    } catch {
      return { streakDays: 0, chestClaimedToday: false };
    }
  }

  const [home, stats] = await Promise.all([
    homeRepo.getHome(userId),
    gamesStore.loadStats(userId),
  ]);
  return {
    streakDays: home.streak,
    chestClaimedToday: stats.chestClaimedToday,
  };
}

export async function loadGamesHub(userId: string): Promise<GamesHubSummary> {
  const [home, teamGoalResult, stats] = await Promise.all([
    homeRepo.getHome(userId),
    loadTeamGoal(userId, "", 0),
    gamesStore.loadStats(userId),
  ]);
  const teamGoal =
    teamGoalResult.teamName === "Your team" && home.user.teamName
      ? { ...teamGoalResult, teamName: home.user.teamName }
      : teamGoalResult;

  return {
    userXp: home.user.xp,
    userLevel: home.user.level,
    streakDays: home.streak,
    chestClaimedToday: stats.chestClaimedToday,
    playsToday: stats.playsToday,
    xpToday: stats.xpToday,
    teamGoal,
  };
}
