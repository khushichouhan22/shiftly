export interface AdminOverviewUserCounts {
  readonly total: number;
  readonly employee: number;
  readonly manager: number;
  readonly admin: number;
}

export interface AdminOverviewScenarioCounts {
  readonly total: number;
  readonly published: number;
  readonly draft: number;
}

export interface AdminOverviewActivity7d {
  readonly attempts: number;
  readonly bossChats: number;
  readonly activeUsers: number;
}

export interface AdminOverviewRecentAttempt {
  readonly id: string;
  readonly userId: string;
  readonly userName: string;
  readonly userAvatarKey: string;
  readonly scenarioId: string;
  readonly scenarioTitle: string;
  readonly categoryName: string;
  readonly score: number;
  readonly stars: number;
  readonly xpEarned: number;
  readonly completedAt: string;
}

export interface AdminOverviewTeamRow {
  readonly id: string;
  readonly name: string;
  readonly managerName: string | null;
  readonly memberCount: number;
  readonly assignmentCount: number;
}

export interface AdminOverviewData {
  readonly usersByRole: AdminOverviewUserCounts;
  readonly teamsCount: number;
  readonly scenarios: AdminOverviewScenarioCounts;
  readonly categoriesCount: number;
  readonly badgesCount: number;
  readonly activityLast7Days: AdminOverviewActivity7d;
  readonly recentAttempts: readonly AdminOverviewRecentAttempt[];
  readonly teamsAtAGlance: readonly AdminOverviewTeamRow[];
}
