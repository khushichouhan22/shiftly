import { state as mockEmployeeState } from "@/data/mock/state";
import { Role } from "@/generated/prisma/client";
import { addDays } from "@/lib/gamification";
import {
  attemptScorePct,
  averageOrNull,
  buildActivityTrend,
  daysSinceIso,
  evaluateMemberAssignment,
  evaluateTeamAssignment,
  findWeakestCategory,
  isInactiveMember,
  plainTitle,
  type ActivityTrendEventInput,
  type AssignmentAttemptInput,
  type ManagerActivityDay,
  type ManagerAssignmentDetail,
  type ManagerAssignmentsData,
  type ManagerAssignmentSummary,
  type ManagerBossChat,
  type ManagerCategoryMetric,
  type ManagerDashboardData,
  type ManagerMemberDetailData,
  type ManagerMemberSummary,
  type ManagerScenarioOption,
  type ManagerTeamSummary,
  type XpTrendEventInput,
} from "@/lib/manager";
import { todayISO } from "@/lib/time";
import type { CategoryKey } from "@/lib/types";
import {
  getMockCategory as getMockAdminCategory,
  getMockScenario as getMockAdminScenario,
} from "@/server/admin/mock/content";
import type { Viewer } from "@/server/auth/session";

interface MockAssignment {
  id: string;
  teamId: string;
  scenarioId: string;
  dueDate: string;
  createdAt: string;
}

interface MockTeamDef {
  id: string;
  name: string;
  managerId: string;
}

interface MockScenarioDef extends ManagerScenarioOption {
  categoryKey: CategoryKey;
}

const g = globalThis as {
  __shiftlyMockManagerAssignments?: MockAssignment[];
  __shiftlyMockManagerAssignSeq?: number;
};

function getAssignmentStore(): MockAssignment[] {
  if (!g.__shiftlyMockManagerAssignments) {
    const today = todayISO();
    g.__shiftlyMockManagerAssignments = [
      {
        id: "assign-mock-1",
        teamId: "team-support-a",
        scenarioId: "sc-hc-1",
        dueDate: addDays(today, 4),
        createdAt: `${addDays(today, -5)}T09:00:00+05:30`,
      },
      {
        id: "assign-mock-2",
        teamId: "team-support-a",
        scenarioId: "sc-dc-1",
        dueDate: addDays(today, -1),
        createdAt: `${addDays(today, -6)}T09:00:00+05:30`,
      },
      {
        id: "assign-mock-3",
        teamId: "team-support-a",
        scenarioId: "sc-cq-1",
        dueDate: today,
        createdAt: `${addDays(today, -7)}T09:00:00+05:30`,
      },
      {
        id: "assign-mock-b1",
        teamId: "team-support-b",
        scenarioId: "sc-ps-1",
        dueDate: addDays(today, 3),
        createdAt: `${addDays(today, -4)}T09:00:00+05:30`,
      },
      {
        id: "assign-mock-b2",
        teamId: "team-support-b",
        scenarioId: "sc-hc-2",
        dueDate: addDays(today, -1),
        createdAt: `${addDays(today, -5)}T09:00:00+05:30`,
      },
    ];
  }
  return g.__shiftlyMockManagerAssignments;
}

export function getMockAssignment(assignmentId: string): MockAssignment | null {
  return getAssignmentStore().find((a) => a.id === assignmentId) ?? null;
}

export function hasMockActiveAssignment(
  teamId: string,
  scenarioId: string,
  todayIso: string,
): boolean {
  return getAssignmentStore().some(
    (a) =>
      a.teamId === teamId &&
      a.scenarioId === scenarioId &&
      a.dueDate >= todayIso,
  );
}

export function addMockAssignment(
  teamId: string,
  scenarioId: string,
  dueDate: string,
): MockAssignment {
  g.__shiftlyMockManagerAssignSeq = (g.__shiftlyMockManagerAssignSeq ?? 0) + 1;
  const row: MockAssignment = {
    id: `assign-mock-${Date.now()}-${g.__shiftlyMockManagerAssignSeq}`,
    teamId,
    scenarioId,
    dueDate,
    createdAt: new Date().toISOString(),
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

const MOCK_TEAM_DEFS: readonly MockTeamDef[] = [
  { id: "team-support-a", name: "Support Team A", managerId: "user-mgr-support-a" },
  { id: "team-support-b", name: "Support Team B", managerId: "user-mgr-support-b" },
];

const MOCK_SCENARIOS: readonly MockScenarioDef[] = [
  {
    id: "sc-hc-1",
    title: "Late Delivery Apology",
    categoryKey: "handling-complaints",
    categoryName: "Handling Complaints",
    level: 1,
  },
  {
    id: "sc-hc-2",
    title: "Wrong Item Shipped",
    categoryKey: "handling-complaints",
    categoryName: "Handling Complaints",
    level: 2,
  },
  {
    id: "sc-cq-1",
    title: "Refund Policy Inquiry",
    categoryKey: "customer-queries",
    categoryName: "Customer Queries",
    level: 1,
  },
  {
    id: "sc-dc-1",
    title: "Angry Repeat Caller",
    categoryKey: "difficult-customers",
    categoryName: "Difficult Customers",
    level: 1,
  },
  {
    id: "sc-ps-1",
    title: "Outage Workaround",
    categoryKey: "problem-solving",
    categoryName: "Problem Solving",
    level: 1,
  },
];

export function sameMockTeamId(a: string, b: string): boolean {
  return a === b || a.replace("-team-", "-") === b.replace("-team-", "-");
}

function canonicalMockTeamId(teamId: string): string {
  return teamId.replace("-team-", "-");
}

export function listMockAssignmentsForTeam(teamId: string): MockAssignment[] {
  return getAssignmentStore()
    .filter((a) => sameMockTeamId(a.teamId, teamId))
    .map((a) => ({ ...a }));
}

export function reassignActiveMockAssignments(
  fromScenarioIds: readonly string[],
  toScenarioId: string,
  todayIso: string,
): void {
  if (fromScenarioIds.length === 0) return;
  const fromSet = new Set(fromScenarioIds);
  const store = getAssignmentStore();

  const groups = new Map<string, MockAssignment[]>();
  for (const item of store) {
    if (item.dueDate < todayIso) continue;
    if (!fromSet.has(item.scenarioId) && item.scenarioId !== toScenarioId) {
      continue;
    }
    const key = canonicalMockTeamId(item.teamId);
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }

  const deleteIds = new Set<string>();
  for (const group of groups.values()) {
    if (group.length === 0) continue;
    const sorted = [...group].sort(
      (a, b) =>
        b.dueDate.localeCompare(a.dueDate) ||
        a.createdAt.localeCompare(b.createdAt),
    );
    const keep =
      sorted.find((item) => item.scenarioId === toScenarioId) ?? sorted[0]!;
    keep.scenarioId = toScenarioId;
    for (const item of group) {
      if (item.id !== keep.id) {
        deleteIds.add(item.id);
      }
    }
  }

  if (deleteIds.size > 0) {
    for (let i = store.length - 1; i >= 0; i -= 1) {
      if (deleteIds.has(store[i]!.id)) {
        store.splice(i, 1);
      }
    }
  }
}

export function getMockScenario(scenarioId: string): MockScenarioDef | null {
  const adminSc = getMockAdminScenario(scenarioId);
  if (adminSc && !adminSc.isPublished) {
    return null;
  }
  const builtin = MOCK_SCENARIOS.find((s) => s.id === scenarioId);
  if (builtin) return builtin;
  if (!adminSc) return null;
  const cat = getMockAdminCategory(adminSc.categoryId);
  if (!cat) return null;
  return {
    id: adminSc.id,
    title: plainTitle(adminSc.title),
    categoryKey: cat.slug as CategoryKey,
    categoryName: cat.name,
    level: adminSc.level,
  };
}

function resolveMockScenarioMeta(scenarioId: string): MockScenarioDef {
  const builtin = MOCK_SCENARIOS.find((s) => s.id === scenarioId);
  if (builtin) return builtin;
  const adminSc = getMockAdminScenario(scenarioId);
  if (adminSc) {
    const cat = getMockAdminCategory(adminSc.categoryId);
    if (cat) {
      return {
        id: adminSc.id,
        title: plainTitle(adminSc.title),
        categoryKey: cat.slug as CategoryKey,
        categoryName: cat.name,
        level: adminSc.level,
      };
    }
  }
  return MOCK_SCENARIOS[0]!;
}

export function getMockTeamNameById(teamId: string): string | null {
  return MOCK_TEAM_DEFS.find((t) => sameMockTeamId(t.id, teamId))?.name ?? null;
}

export function getMockMemberTeamId(userId: string): string | null {
  return MOCK_MEMBERS.find((m) => m.id === userId)?.teamId ?? null;
}

const MOCK_MEMBERS: readonly (Omit<
  ManagerMemberSummary,
  "daysSinceActive" | "inactive"
> & {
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
    bossWins: 2,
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
  {
    id: "u-karan",
    teamId: "team-support-b",
    name: "Karan Malhotra",
    email: "karan@shiftly.demo",
    avatarKey: "buddy-2",
    level: 5,
    xp: 2240,
    weeklyXp: 340,
    currentStreak: 9,
    bestStreak: 18,
    lastActiveDate: null,
    daysAgo: 0,
    scenariosCompleted: 11,
    averageScore: 91,
    bossWins: 3,
    activeHabitsCount: 3,
    solidHabitsCount: 2,
    slippingHabitsCount: 0,
  },
  {
    id: "u-sneha",
    teamId: "team-support-b",
    name: "Sneha Kulkarni",
    email: "sneha@shiftly.demo",
    avatarKey: "buddy-1",
    level: 4,
    xp: 1510,
    weeklyXp: 205,
    currentStreak: 4,
    bestStreak: 11,
    lastActiveDate: null,
    daysAgo: 2,
    scenariosCompleted: 8,
    averageScore: 79,
    bossWins: 1,
    activeHabitsCount: 2,
    solidHabitsCount: 1,
    slippingHabitsCount: 0,
  },
  {
    id: "u-arjun",
    teamId: "team-support-b",
    name: "Arjun Patel",
    email: "arjun@shiftly.demo",
    avatarKey: "buddy-5",
    level: 3,
    xp: 890,
    weeklyXp: 65,
    currentStreak: 0,
    bestStreak: 6,
    lastActiveDate: null,
    daysAgo: 4,
    scenariosCompleted: 4,
    averageScore: 67,
    bossWins: 0,
    activeHabitsCount: 1,
    solidHabitsCount: 0,
    slippingHabitsCount: 1,
  },
];

export function getMockAccessibleTeams(viewer: Viewer): ManagerTeamSummary[] {
  if (viewer.role !== Role.ADMIN && viewer.role !== Role.MANAGER) {
    return [];
  }

  const visibleDefs =
    viewer.role === Role.ADMIN
      ? MOCK_TEAM_DEFS
      : MOCK_TEAM_DEFS.filter(
          (t) =>
            t.managerId === viewer.id ||
            (viewer.teamId !== null && t.id === viewer.teamId),
        );

  return visibleDefs.map((t) => ({
    id: t.id,
    name: t.name,
    memberCount: MOCK_MEMBERS.filter((m) => m.teamId === t.id).length,
  }));
}

function hydrateMember(
  m: (typeof MOCK_MEMBERS)[number],
  today: string,
): ManagerMemberSummary {
  const days = m.daysAgo;
  const lastDate = days === null ? null : addDays(today, -days);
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

function getMockAttempts(today: string): AssignmentAttemptInput[] {
  return [
    // Team A - sc-hc-1 (assigned -5d, due +4d): Aarohi & Kavya done, Vikram & Ananya pending
    {
      userId: "u-aarohi",
      scenarioId: "sc-hc-1",
      finishedAt: `${addDays(today, -3)}T11:20:00+05:30`,
      scorePct: attemptScorePct(92, 100),
    },
    {
      userId: "u-kavya",
      scenarioId: "sc-hc-1",
      finishedAt: `${addDays(today, -2)}T15:10:00+05:30`,
      scorePct: attemptScorePct(96, 100),
    },
    // An older attempt BEFORE sc-hc-1 was assigned must NOT count for the assignment
    {
      userId: "u-vikram",
      scenarioId: "sc-hc-1",
      finishedAt: `${addDays(today, -10)}T10:00:00+05:30`,
      scorePct: attemptScorePct(80, 100),
    },
    // Team A - sc-dc-1 (assigned -6d, due -1d): Aarohi & Kavya done, Ananya & Vikram overdue
    {
      userId: "u-aarohi",
      scenarioId: "sc-dc-1",
      finishedAt: `${addDays(today, -2)}T18:05:00+05:30`,
      scorePct: attemptScorePct(74, 100),
    },
    {
      userId: "u-kavya",
      scenarioId: "sc-dc-1",
      finishedAt: `${addDays(today, -1)}T14:40:00+05:30`,
      scorePct: attemptScorePct(90, 100),
    },
    // Team A - sc-cq-1 (assigned -7d, due today): everyone done
    {
      userId: "u-aarohi",
      scenarioId: "sc-cq-1",
      finishedAt: `${addDays(today, -4)}T10:15:00+05:30`,
      scorePct: attemptScorePct(88, 100),
    },
    {
      userId: "u-kavya",
      scenarioId: "sc-cq-1",
      finishedAt: `${addDays(today, -3)}T12:30:00+05:30`,
      scorePct: attemptScorePct(94, 100),
    },
    {
      userId: "u-vikram",
      scenarioId: "sc-cq-1",
      finishedAt: `${addDays(today, -2)}T16:45:00+05:30`,
      scorePct: attemptScorePct(85, 100),
    },
    {
      userId: "u-ananya",
      scenarioId: "sc-cq-1",
      finishedAt: `${addDays(today, -5)}T19:00:00+05:30`,
      scorePct: attemptScorePct(70, 100),
    },
    // Team B - sc-ps-1 (assigned -4d, due +3d): Karan done, Arjun & Sneha pending
    {
      userId: "u-karan",
      scenarioId: "sc-ps-1",
      finishedAt: `${addDays(today, -1)}T11:00:00+05:30`,
      scorePct: attemptScorePct(90, 100),
    },
    // Team B - sc-hc-2 (assigned -5d, due -1d): Karan & Sneha done, Arjun overdue
    {
      userId: "u-karan",
      scenarioId: "sc-hc-2",
      finishedAt: `${addDays(today, -2)}T09:45:00+05:30`,
      scorePct: attemptScorePct(88, 100),
    },
    {
      userId: "u-sneha",
      scenarioId: "sc-hc-2",
      finishedAt: `${addDays(today, -1)}T17:20:00+05:30`,
      scorePct: attemptScorePct(78, 100),
    },
    ...Array.from(mockEmployeeState.attempts.values())
      .filter((att) => att.result !== null && Boolean(att.finishedAt))
      .map((att) => ({
        userId: att.userId,
        scenarioId: att.scenarioId,
        finishedAt: att.finishedAt!,
        scorePct: attemptScorePct(att.result!.score, att.result!.maxScore),
      })),
  ];
}

export function getMockTeamAssignmentAttempts(
  today: string,
): AssignmentAttemptInput[] {
  return getMockAttempts(today);
}

function buildMockActivityTrend(
  teamId: string,
  teamMembers: readonly ManagerMemberSummary[],
  today: string,
): ManagerActivityDay[] {
  const activityEvents: ActivityTrendEventInput[] = [];
  const xpEvents: XpTrendEventInput[] = [];

  // Realistic 14-day pattern: weekday peaks, weekend dips, quiet day mid-streak
  const activePattern =
    teamId === "team-support-a"
      ? [2, 3, 4, 3, 1, 0, 3, 4, 3, 2, 4, 3, 2, 3]
      : [1, 2, 3, 2, 1, 0, 2, 3, 2, 2, 3, 2, 1, 2];
  const xpPerMemberPattern = [75, 95, 110, 85, 45, 0, 90, 115, 80, 70, 105, 95, 65, 100];

  for (let i = 0; i < 14; i += 1) {
    const day = addDays(today, -(13 - i));
    const count = Math.min(teamMembers.length, activePattern[i] ?? 0);
    const xpEach = xpPerMemberPattern[i] ?? 60;
    for (let m = 0; m < count; m += 1) {
      const member = teamMembers[m];
      if (!member) continue;
      activityEvents.push({
        userId: member.id,
        createdAt: `${day}T10:${String(10 + m * 12).padStart(2, "0")}:00+05:30`,
      });
      xpEvents.push({
        userId: member.id,
        amount: xpEach + m * 15,
        createdAt: `${day}T14:${String(15 + m * 10).padStart(2, "0")}:00+05:30`,
      });
    }
  }

  return buildActivityTrend(activityEvents, xpEvents, today, 14);
}

function getMockBossChats(memberId: string, today: string): ManagerBossChat[] {
  if (memberId === "u-aarohi") {
    return [
      {
        id: "boss-mock-aarohi-1",
        personaName: "Rhea Kapoor",
        categoryName: "Handling Complaints",
        status: "won",
        stars: 3,
        xpEarned: 60,
        startedAt: today,
        turns: [
          {
            id: "turn-a1-1",
            employeeMessage:
              "Namaste Rhea ji, I am really sorry your brother's birthday smartwatch is still showing at the Bhiwandi hub. Let me check the courier scan right now.",
            customerReply:
              "Please check properly. I ordered five days ago for Pune delivery and today is his birthday!",
            moodAfter: 48,
            feedback: "Warm opening with clear ownership of the courier check.",
            scores: { empathy: 9, ownership: 9, clarity: 8, solution: 7, tone: 9 },
          },
          {
            id: "turn-a1-2",
            employeeMessage:
              "I spoke with our Pune hub lead and the parcel missed the morning van. I have booked a same-day hyperlocal rider to deliver it before 6 PM today.",
            customerReply:
              "Are you sure it will arrive before 6 PM? The party starts at 7.",
            moodAfter: 66,
            feedback: "Concrete recovery action with a specific time promise.",
            scores: { empathy: 8, ownership: 9, clarity: 9, solution: 9, tone: 9 },
          },
          {
            id: "turn-a1-3",
            employeeMessage:
              "Yes, I have shared your number with the hub supervisor and sent you the live tracking link on WhatsApp. I will also ping you once it leaves the hub.",
            customerReply:
              "Okay, I just got the link. That helps a lot, thank you for taking this seriously.",
            moodAfter: 79,
            feedback: "Proactive follow-through builds confidence.",
            scores: { empathy: 9, ownership: 10, clarity: 9, solution: 9, tone: 9 },
          },
          {
            id: "turn-a1-4",
            employeeMessage:
              "And for the stress today, I have added a Rs 300 store voucher to your account with no minimum spend. Please let me know if anything changes.",
            customerReply:
              "Thank you so much Aarohi, I really appreciate how quickly you sorted this out!",
            moodAfter: 92,
            feedback: "Thoughtful goodwill gesture closes the call on a high note.",
            scores: { empathy: 9, ownership: 9, clarity: 9, solution: 10, tone: 10 },
          },
        ],
      },
      {
        id: "boss-mock-aarohi-2",
        personaName: "Suresh Nair",
        categoryName: "Difficult Customers",
        status: "lost",
        stars: 0,
        xpEarned: 10,
        startedAt: addDays(today, -2),
        turns: [
          {
            id: "turn-a2-1",
            employeeMessage:
              "Sir, please calm down. Duplicate UPI charges happen sometimes and our policy takes 5 to 7 working days.",
            customerReply:
              "Do not tell me to calm down! Rs 4,999 was deducted twice from my HDFC account and your app shows order failed!",
            moodAfter: 24,
            feedback: "Avoid telling an upset customer to calm down or leading with policy.",
            scores: { empathy: 3, ownership: 4, clarity: 6, solution: 4, tone: 3 },
          },
          {
            id: "turn-a2-2",
            employeeMessage:
              "I understand, but our system cannot speed up bank settlement. You have to wait until Friday.",
            customerReply:
              "Why did you transfer me twice if all you can say is wait until Friday?",
            moodAfter: 18,
            feedback: "Sounds dismissive; acknowledge the double debit and check the UTR.",
            scores: { empathy: 4, ownership: 3, clarity: 6, solution: 3, tone: 4 },
          },
          {
            id: "turn-a2-3",
            employeeMessage:
              "Let me check the transaction ID. One payment was captured and the second is pending auto-reversal at NPCI.",
            customerReply:
              "Then send me written proof right now so I can show my bank!",
            moodAfter: 22,
            feedback: "Better technical clarity, though tone still feels defensive.",
            scores: { empathy: 5, ownership: 6, clarity: 8, solution: 6, tone: 5 },
          },
          {
            id: "turn-a2-4",
            employeeMessage:
              "As per rules I can only raise a ticket and you will receive an email update in 24 hours.",
            customerReply:
              "Forget it, I am raising a chargeback with my bank and posting this online.",
            moodAfter: 5,
            feedback: "Ending on 'as per rules' escalated the frustration.",
            scores: { empathy: 3, ownership: 3, clarity: 6, solution: 4, tone: 4 },
          },
        ],
      },
      {
        id: "boss-mock-aarohi-3",
        personaName: "Meera Kulkarni",
        categoryName: "Customer Queries",
        status: "ended",
        stars: null,
        xpEarned: null,
        startedAt: addDays(today, -4),
        turns: [
          {
            id: "turn-a3-1",
            employeeMessage:
              "Hello Meera ji, I can help update the GSTIN on your business order invoice right away.",
            customerReply:
              "Thanks, our accounts team rejected the PDF because our company GST number was missing.",
            moodAfter: 58,
            feedback: "Direct and helpful opening.",
            scores: { empathy: 8, ownership: 8, clarity: 8, solution: 8, tone: 8 },
          },
          {
            id: "turn-a3-2",
            employeeMessage:
              "Please confirm the 15-digit GSTIN and registered business name so I can regenerate the credit note and revised tax invoice.",
            customerReply:
              "It is 27AABCU9603R1ZM for Kulkarni Office Supplies Pvt Ltd.",
            moodAfter: 65,
            feedback: "Clear request for exact billing details.",
            scores: { empathy: 7, ownership: 8, clarity: 9, solution: 8, tone: 8 },
          },
          {
            id: "turn-a3-3",
            employeeMessage:
              "Thank you. I have submitted the revision request and the updated PDF will hit your registered email within 2 hours.",
            customerReply:
              "Got it, will the HSN code on the laptop bag also be updated?",
            moodAfter: 70,
            feedback: "Sets accurate expectations for delivery time.",
            scores: { empathy: 8, ownership: 8, clarity: 8, solution: 8, tone: 8 },
          },
          {
            id: "turn-a3-4",
            employeeMessage:
              "Yes, HSN 4202 is already mapped on the revised invoice template.",
            customerReply: "Great, thank you for confirming that.",
            moodAfter: 74,
            feedback: "Accurate product-tax knowledge.",
            scores: { empathy: 7, ownership: 8, clarity: 9, solution: 9, tone: 8 },
          },
        ],
      },
    ];
  }

  if (memberId === "u-karan") {
    return [
      {
        id: "boss-mock-karan-1",
        personaName: "Devendra Joshi",
        categoryName: "Problem Solving",
        status: "won",
        stars: 3,
        xpEarned: 60,
        startedAt: addDays(today, -1),
        turns: [
          {
            id: "turn-k1-1",
            employeeMessage:
              "Hi Devendra ji, I see our payment page timed out during the checkout outage. Let me verify if your order went through.",
            customerReply: "Money left my wallet but there is no order number!",
            moodAfter: 50,
            feedback: "Good immediate reassurance and check.",
            scores: { empathy: 8, ownership: 9, clarity: 8, solution: 8, tone: 9 },
          },
          {
            id: "turn-k1-2",
            employeeMessage:
              "I found the wallet reference and manually synced the order. Your booking ID is SHF-88412.",
            customerReply: "Oh, so it will still ship on time?",
            moodAfter: 72,
            feedback: "Fast root-cause resolution.",
            scores: { empathy: 8, ownership: 9, clarity: 9, solution: 10, tone: 9 },
          },
          {
            id: "turn-k1-3",
            employeeMessage:
              "Yes, it is queued for today's 4 PM dispatch from Delhi NCR and I have emailed your receipt.",
            customerReply: "Awesome, received the email just now.",
            moodAfter: 86,
            feedback: "Clear timeline and confirmation.",
            scores: { empathy: 8, ownership: 9, clarity: 9, solution: 9, tone: 9 },
          },
          {
            id: "turn-k1-4",
            employeeMessage:
              "Happy to help! Reach out anytime if you need tracking updates.",
            customerReply: "Thanks Karan, smooth fix!",
            moodAfter: 90,
            feedback: "Polite wrap-up.",
            scores: { empathy: 9, ownership: 9, clarity: 9, solution: 9, tone: 10 },
          },
        ],
      },
    ];
  }

  return [];
}

function toScenarioOptions(): ManagerScenarioOption[] {
  return MOCK_SCENARIOS.map(({ id, title, categoryName, level }) => ({
    id,
    title,
    categoryName,
    level,
  }));
}

export function getMockManagerDashboard(
  viewer: Viewer,
  requestedTeamId?: string,
): ManagerDashboardData {
  const viewerRole = viewer.role === Role.ADMIN ? "admin" : "manager";
  const today = todayISO();
  const availableTeams = getMockAccessibleTeams(viewer);

  if (availableTeams.length === 0) {
    return {
      viewerRole,
      viewerName: viewer.name,
      teams: [],
      activeTeam: { id: "", name: "No assigned team", memberCount: 0 },
      kpis: {
        memberCount: 0,
        activeLast3Days: 0,
        inactiveCount: 0,
        averageScore: null,
        weeklyTeamXp: 0,
        habitConsistencyPct: 0,
        assignmentCompletionPct: 0,
      },
      categoryMetrics: [],
      weakestCategory: null,
      members: [],
      assignments: [],
      scenarios: [],
      activityTrend: buildActivityTrend([], [], today, 14),
    };
  }

  const activeTeam =
    availableTeams.find((t) => t.id === requestedTeamId) ?? availableTeams[0]!;

  const members = MOCK_MEMBERS.filter((m) => m.teamId === activeTeam.id).map(
    (m) => hydrateMember(m, today),
  );

  const categoryMetrics: readonly ManagerCategoryMetric[] =
    activeTeam.id === "team-support-a"
      ? [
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
        ]
      : [
          {
            categoryKey: "handling-complaints",
            categoryName: "Handling Complaints",
            colorToken: "peach",
            objectKey: "megaphone",
            averageScore: 83,
            attemptsCount: 9,
            completionRate: 1,
          },
          {
            categoryKey: "customer-queries",
            categoryName: "Customer Queries",
            colorToken: "sky",
            objectKey: "bubble",
            averageScore: 84,
            attemptsCount: 7,
            completionRate: 0.67,
          },
          {
            categoryKey: "difficult-customers",
            categoryName: "Difficult Customers",
            colorToken: "lav",
            objectKey: "cloud",
            averageScore: 71,
            attemptsCount: 5,
            completionRate: 0.67,
          },
          {
            categoryKey: "problem-solving",
            categoryName: "Problem Solving",
            colorToken: "lime",
            objectKey: "puzzle",
            averageScore: 76,
            attemptsCount: 6,
            completionRate: 0.67,
          },
        ];

  const attempts = getMockAttempts(today);
  const memberInputs = members.map((m) => ({
    id: m.id,
    name: m.name,
    avatarKey: m.avatarKey,
  }));

  const assignments: ManagerAssignmentSummary[] = getAssignmentStore()
    .filter((a) => a.teamId === activeTeam.id)
    .map((a) => {
      const sc = resolveMockScenarioMeta(a.scenarioId);
      const evalResult = evaluateTeamAssignment(
        { scenarioId: a.scenarioId, dueDate: a.dueDate, createdAt: a.createdAt },
        memberInputs,
        attempts,
        today,
      );
      return {
        id: a.id,
        scenarioId: a.scenarioId,
        scenarioTitle: sc.title,
        categoryKey: sc.categoryKey,
        categoryName: sc.categoryName,
        dueDate: a.dueDate,
        isOverdue: evalResult.isOverdue,
        completedCount: evalResult.completedCount,
        totalMembers: evalResult.totalMembers,
      };
    });

  const avgScores = members
    .map((m) => m.averageScore)
    .filter((s): s is number => s !== null);

  const assignmentCompletionPct =
    assignments.length === 0 || members.length === 0
      ? 0
      : Math.round(
          (assignments.reduce((s, a) => s + a.completedCount, 0) /
            (assignments.length * members.length)) *
            100,
        );

  return {
    viewerRole,
    viewerName: viewer.name,
    teams: availableTeams,
    activeTeam,
    kpis: {
      memberCount: members.length,
      activeLast3Days: members.filter((m) => !m.inactive).length,
      inactiveCount: members.filter((m) => m.inactive).length,
      averageScore: averageOrNull(avgScores),
      weeklyTeamXp: members.reduce((s, m) => s + m.weeklyXp, 0),
      habitConsistencyPct: activeTeam.id === "team-support-a" ? 78 : 74,
      assignmentCompletionPct,
    },
    categoryMetrics,
    weakestCategory: findWeakestCategory(categoryMetrics),
    members,
    assignments,
    scenarios: toScenarioOptions(),
    activityTrend: buildMockActivityTrend(activeTeam.id, members, today),
  };
}

export function getMockManagerAssignments(
  viewer: Viewer,
  requestedTeamId?: string,
): ManagerAssignmentsData {
  const viewerRole = viewer.role === Role.ADMIN ? "admin" : "manager";
  const today = todayISO();
  const availableTeams = getMockAccessibleTeams(viewer);

  if (availableTeams.length === 0) {
    return {
      viewerRole,
      teams: [],
      activeTeam: { id: "", name: "No assigned team", memberCount: 0 },
      assignments: [],
      scenarios: [],
    };
  }

  const activeTeam =
    availableTeams.find((t) => t.id === requestedTeamId) ?? availableTeams[0]!;
  const members = MOCK_MEMBERS.filter((m) => m.teamId === activeTeam.id).map(
    (m) => ({ id: m.id, name: m.name, avatarKey: m.avatarKey }),
  );
  const attempts = getMockAttempts(today);

  const details: ManagerAssignmentDetail[] = getAssignmentStore()
    .filter((a) => a.teamId === activeTeam.id)
    .map((a) => {
      const sc = resolveMockScenarioMeta(a.scenarioId);
      const evalResult = evaluateTeamAssignment(
        { scenarioId: a.scenarioId, dueDate: a.dueDate, createdAt: a.createdAt },
        members,
        attempts,
        today,
      );
      return {
        id: a.id,
        scenarioId: a.scenarioId,
        scenarioTitle: sc.title,
        categoryKey: sc.categoryKey,
        categoryName: sc.categoryName,
        dueDate: a.dueDate,
        isOverdue: evalResult.isOverdue,
        completedCount: evalResult.completedCount,
        totalMembers: evalResult.totalMembers,
        assignedAt: a.createdAt.slice(0, 10),
        level: sc.level,
        members: evalResult.members,
      };
    });

  details.sort((a, b) => {
    const aDone = a.totalMembers > 0 && a.completedCount === a.totalMembers;
    const bDone = b.totalMembers > 0 && b.completedCount === b.totalMembers;
    if (aDone !== bDone) return aDone ? 1 : -1;
    const dueDiff = a.dueDate.localeCompare(b.dueDate);
    if (dueDiff !== 0) return dueDiff;
    return a.assignedAt.localeCompare(b.assignedAt);
  });

  return {
    viewerRole,
    teams: availableTeams,
    activeTeam,
    assignments: details,
    scenarios: toScenarioOptions(),
  };
}

export function getMockMemberDetail(
  viewer: Viewer,
  memberId: string,
): ManagerMemberDetailData | null {
  const today = todayISO();
  const raw = MOCK_MEMBERS.find((m) => m.id === memberId);
  if (!raw) return null;

  const allowedTeamIds = new Set(
    getMockAccessibleTeams(viewer).map((t) => t.id),
  );
  if (!allowedTeamIds.has(raw.teamId)) {
    return null;
  }

  const teamName =
    MOCK_TEAM_DEFS.find((t) => t.id === raw.teamId)?.name ?? "Team";
  const member = hydrateMember(raw, today);
  const attempts = getMockAttempts(today);

  return {
    teamId: raw.teamId,
    teamName,
    member,
    categoryScores: [
      {
        categoryKey: "handling-complaints",
        categoryName: "Handling Complaints",
        colorToken: "peach",
        averageScore: 90,
        completedLevels: 3,
        totalLevels: 4,
      },
      {
        categoryKey: "customer-queries",
        categoryName: "Customer Queries",
        colorToken: "sky",
        averageScore: 84,
        completedLevels: 2,
        totalLevels: 4,
      },
      {
        categoryKey: "difficult-customers",
        categoryName: "Difficult Customers",
        colorToken: "lav",
        averageScore: 72,
        completedLevels: 2,
        totalLevels: 4,
      },
      {
        categoryKey: "problem-solving",
        categoryName: "Problem Solving",
        colorToken: "lime",
        averageScore: null,
        completedLevels: 0,
        totalLevels: 4,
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
    assignments: getAssignmentStore()
      .filter((a) => a.teamId === raw.teamId)
      .map((a) => {
        const sc = resolveMockScenarioMeta(a.scenarioId);
        const progress = evaluateMemberAssignment(
          { scenarioId: a.scenarioId, dueDate: a.dueDate, createdAt: a.createdAt },
          raw.id,
          attempts,
          today,
        );
        return {
          id: a.id,
          scenarioTitle: sc.title,
          categoryName: sc.categoryName,
          dueDate: a.dueDate,
          completed: progress.status === "done",
          isOverdue: progress.status === "overdue",
        };
      }),
    bossChats: getMockBossChats(raw.id, today),
  };
}
