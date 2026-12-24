import {
  averageOrNull,
  daysSinceIso,
  findWeakestCategory,
  isInactiveMember,
  type ManagerAssignmentSummary,
  type ManagerCategoryMetric,
  type ManagerDashboardData,
  type ManagerMemberDetailData,
  type ManagerMemberSummary,
  type ManagerScenarioOption,
  type ManagerTeamSummary,
} from "@/lib/manager";
import { todayISO } from "@/lib/time";
import type { CategoryKey } from "@/lib/types";

interface MockAssignment {
  id: string;
  teamId: string;
  scenarioId: string;
  dueDate: string;
}

const g = globalThis as { __shiftlyMockManagerAssignments?: MockAssignment[] };

function getAssignmentStore(): MockAssignment[] {
  if (!g.__shiftlyMockManagerAssignments) {
    const today = todayISO();
    const future = new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10);
    g.__shiftlyMockManagerAssignments = [
      {
        id: "assign-mock-1",
        teamId: "team-support-a",
        scenarioId: "sc-hc-1",
        dueDate: future,
      },
      {
        id: "assign-mock-2",
        teamId: "team-support-a",
        scenarioId: "sc-dc-1",
        dueDate: today,
      },
    ];
  }
  return g.__shiftlyMockManagerAssignments;
}

export function addMockAssignment(teamId: string, scenarioId: string, dueDate: string): MockAssignment {
  const row: MockAssignment = {
    id: `assign-mock-${Date.now()}`,
    teamId,
    scenarioId,
    dueDate,
  };
  getAssignmentStore().unshift(row);
  return row;
}

export function removeMockAssignment(assignmentId: string): boolean {
  const store = getAssignmentStore();
  const idx = store.findIndex((a) => a.id === assignmentId);
  if (idx === -1) return false;
  store.splice(idx, 1);
  return true;
}

export function resetMockAssignments(): void {
  g.__shiftlyMockManagerAssignments = undefined;
}

const MOCK_TEAMS: readonly ManagerTeamSummary[] = [
  { id: "team-support-a", name: "Support Team A", memberCount: 4 },
  { id: "team-support-b", name: "Support Team B", memberCount: 3 },
];

const MOCK_SCENARIOS: readonly ManagerScenarioOption[] = [
  { id: "sc-hc-1", title: "Late Delivery Apology", categoryName: "Handling Complaints", level: 1 },
  { id: "sc-hc-2", title: "Wrong Item Shipped", categoryName: "Handling Complaints", level: 2 },
  { id: "sc-cq-1", title: "Refund Policy Inquiry", categoryName: "Customer Queries", level: 1 },
  { id: "sc-dc-1", title: "Angry Repeat Caller", categoryName: "Difficult Customers", level: 1 },
  { id: "sc-ps-1", title: "Outage Workaround", categoryName: "Problem Solving", level: 1 },
];

const MOCK_MEMBERS: readonly (Omit<ManagerMemberSummary, "daysSinceActive" | "inactive"> & {
  teamId: string;
  daysAgo: number | null;
})[] = [
  {
    id: "u-aarohi",
    teamId: "team-support-a",
    name: "Aarohi Deshmukh",
    email: "aarohi@shiftly.demo",
    avatarKey: "buddy-1",
    level: 4,
    xp: 1240,
    weeklyXp: 230,
    currentStreak: 6,
    bestStreak: 12,
    lastActiveDate: null,
    daysAgo: 0,
    scenariosCompleted: 7,
    averageScore: 88,
    bossWins: 1,
    activeHabitsCount: 3,
    solidHabitsCount: 1,
    slippingHabitsCount: 0,
  },
  {
    id: "u-vikram",
    teamId: "team-support-a",
    name: "Vikram Singh",
    email: "vikram@shiftly.demo",
    avatarKey: "buddy-2",
    level: 4,
    xp: 1420,
    weeklyXp: 190,
    currentStreak: 7,
    bestStreak: 14,
    lastActiveDate: null,
    daysAgo: 1,
    scenariosCompleted: 9,
    averageScore: 82,
    bossWins: 2,
    activeHabitsCount: 2,
    solidHabitsCount: 1,
    slippingHabitsCount: 1,
  },
  {
    id: "u-ananya",
    teamId: "team-support-a",
    name: "Ananya Iyer",
    email: "ananya@shiftly.demo",
    avatarKey: "buddy-3",
    level: 2,
    xp: 320,
    weeklyXp: 40,
    currentStreak: 0,
    bestStreak: 5,
    lastActiveDate: null,
    daysAgo: 5,
    scenariosCompleted: 2,
    averageScore: 64,
    bossWins: 0,
    activeHabitsCount: 1,
    solidHabitsCount: 0,
    slippingHabitsCount: 1,
  },
  {
    id: "u-kavya",
    teamId: "team-support-a",
    name: "Kavya Nair",
    email: "kavya@shiftly.demo",
    avatarKey: "buddy-4",
    level: 5,
    xp: 1980,
    weeklyXp: 310,
    currentStreak: 11,
    bestStreak: 22,
    lastActiveDate: null,
    daysAgo: 0,
    scenariosCompleted: 12,
    averageScore: 93,
    bossWins: 3,
    activeHabitsCount: 4,
    solidHabitsCount: 2,
    slippingHabitsCount: 0,
  },
];

function hydrateMember(
  m: (typeof MOCK_MEMBERS)[number],
  today: string,
): ManagerMemberSummary {
  const days = m.daysAgo;
  const lastDate =
    days === null
      ? null
      : new Date(new Date(`${today}T00:00:00Z`).getTime() - days * 86_400_000)
          .toISOString()
          .slice(0, 10);
  const computedDays = daysSinceIso(lastDate, today);
  return {
    id: m.id,
    name: m.name,
    email: m.email,
    avatarKey: m.avatarKey,
    level: m.level,
    xp: m.xp,
    weeklyXp: m.weeklyXp,
    currentStreak: m.currentStreak,
    bestStreak: m.bestStreak,
    lastActiveDate: lastDate,
    daysSinceActive: computedDays,
    inactive: isInactiveMember(computedDays),
    scenariosCompleted: m.scenariosCompleted,
    averageScore: m.averageScore,
    bossWins: m.bossWins,
    activeHabitsCount: m.activeHabitsCount,
    solidHabitsCount: m.solidHabitsCount,
    slippingHabitsCount: m.slippingHabitsCount,
  };
}

export function getMockManagerDashboard(
  viewerRole: "manager" | "admin",
  viewerName: string,
  requestedTeamId?: string,
): ManagerDashboardData {
  const today = todayISO();
  const availableTeams = viewerRole === "admin" ? MOCK_TEAMS : [MOCK_TEAMS[0]!];
  const activeTeam =
    availableTeams.find((t) => t.id === requestedTeamId) ?? availableTeams[0]!;

  const members = MOCK_MEMBERS.map((m) => hydrateMember(m, today));
  const categoryMetrics: readonly ManagerCategoryMetric[] = [
    {
      categoryKey: "handling-complaints",
      categoryName: "Handling Complaints",
      colorToken: "peach",
      objectKey: "megaphone",
      averageScore: 86,
      attemptsCount: 14,
      completionRate: 1,
    },
    {
      categoryKey: "customer-queries",
      categoryName: "Customer Queries",
      colorToken: "sky",
      objectKey: "bubble",
      averageScore: 81,
      attemptsCount: 10,
      completionRate: 0.75,
    },
    {
      categoryKey: "difficult-customers",
      categoryName: "Difficult Customers",
      colorToken: "lav",
      objectKey: "cloud",
      averageScore: 68,
      attemptsCount: 8,
      completionRate: 0.5,
    },
    {
      categoryKey: "problem-solving",
      categoryName: "Problem Solving",
      colorToken: "lime",
      objectKey: "puzzle",
      averageScore: 79,
      attemptsCount: 6,
      completionRate: 0.5,
    },
  ];

  const assignments: ManagerAssignmentSummary[] = getAssignmentStore()
    .filter((a) => a.teamId === activeTeam.id || viewerRole === "manager")
    .map((a) => {
      const sc = MOCK_SCENARIOS.find((s) => s.id === a.scenarioId) ?? MOCK_SCENARIOS[0]!;
      return {
        id: a.id,
        scenarioId: a.scenarioId,
        scenarioTitle: sc.title,
        categoryKey: "handling-complaints" as CategoryKey,
        categoryName: sc.categoryName,
        dueDate: a.dueDate,
        isOverdue: a.dueDate < today,
        completedCount: 3,
        totalMembers: members.length,
      };
    });

  const avgScores = members
    .map((m) => m.averageScore)
    .filter((s): s is number => s !== null);

  return {
    viewerRole,
    viewerName,
    teams: availableTeams,
    activeTeam,
    kpis: {
      memberCount: members.length,
      activeLast3Days: members.filter((m) => !m.inactive).length,
      inactiveCount: members.filter((m) => m.inactive).length,
      averageScore: averageOrNull(avgScores),
      weeklyTeamXp: members.reduce((s, m) => s + m.weeklyXp, 0),
      habitConsistencyPct: 78,
      assignmentCompletionPct: 75,
    },
    categoryMetrics,
    weakestCategory: findWeakestCategory(categoryMetrics),
    members,
    assignments,
    scenarios: MOCK_SCENARIOS,
    activityTrend: [], // TODO(worker A)
  };
}

export function getMockMemberDetail(memberId: string): ManagerMemberDetailData | null {
  const today = todayISO();
  const raw = MOCK_MEMBERS.find((m) => m.id === memberId);
  if (!raw) return null;
  const member = hydrateMember(raw, today);
  return {
    teamId: raw.teamId,
    teamName: "Support Team A",
    member,
    categoryScores: [
      {
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        colorToken: "peach",
        averageScore: 90,
        completedLevels: 4,
        totalLevels: 5,
      },
      {
        categoryKey: "customer-queries",
        categoryName: "Customer Queries",
        colorToken: "sky",
        averageScore: 84,
        completedLevels: 3,
        totalLevels: 5,
      },
      {
        categoryKey: "difficult-customers",
        categoryName: "Difficult Customers",
        colorToken: "lav",
        averageScore: 72,
        completedLevels: 2,
        totalLevels: 5,
      },
      {
        categoryKey: "problem-solving",
        categoryName: "Problem Solving",
        colorToken: "lime",
        averageScore: null,
        completedLevels: 0,
        totalLevels: 5,
      },
    ],
    recentAttempts: [
      {
        id: "att-1",
        scenarioTitle: "Late Delivery Apology",
        categoryName: "Handling Complaints",
        score: 92,
        stars: 3,
        xpEarned: 40,
        completedAt: today,
      },
      {
        id: "att-2",
        scenarioTitle: "Angry Repeat Caller",
        categoryName: "Difficult Customers",
        score: 74,
        stars: 2,
        xpEarned: 25,
        completedAt: today,
      },
    ],
    habits: [
      {
        key: "trains",
        title: "Trains on weekday evenings",
        stage: "solid",
        status: "on_track",
        currentStreak: 6,
        consistency: 0.88,
      },
      {
        key: "clocks-in",
        title: "Clocks in daily",
        stage: "building",
        status: "on_track",
        currentStreak: 6,
        consistency: 0.75,
      },
    ],
    assignments: getAssignmentStore().map((a) => {
      const sc = MOCK_SCENARIOS.find((s) => s.id === a.scenarioId) ?? MOCK_SCENARIOS[0]!;
      return {
        id: a.id,
        scenarioTitle: sc.title,
        categoryName: sc.categoryName,
        dueDate: a.dueDate,
        completed: true,
        isOverdue: a.dueDate < today,
      };
    }),
    bossChats: [], // TODO(worker A)
  };
}
