import { PEOPLE } from "@/data/mock/data";
import { Role } from "@/generated/prisma/client";
import { levelForXp } from "@/lib/gamification";

export interface MockAdminTeam {
  id: string;
  name: string;
  managerId: string | null;
  createdAt: string;
}

export interface MockAdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarKey: string;
  teamId: string | null;
  xp: number;
  level: number;
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  onboardedAt: string | null;
  createdAt: string;
}

export interface MockAdminAssignment {
  id: string;
  teamId: string;
  assignedById: string;
}

export interface MockPeopleStore {
  teams: MockAdminTeam[];
  users: MockAdminUser[];
  assignments: MockAdminAssignment[];
  passwordHashes: Record<string, string>;
  seq: number;
}

const g = globalThis as {
  __shiftlyMockAdminPeople?: MockPeopleStore;
  __shiftlyMockManagerAssignments?: Array<{ id: string; teamId: string }>;
};

function teamSlugToId(teamName: string): string {
  return `team-${teamName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

function personEmail(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
  return `${slug}@shiftly.demo`;
}

function buildSeedPeopleStore(): MockPeopleStore {
  const baseCreatedAt = "2026-11-01T09:00:00.000Z";

  const teamNames = Array.from(new Set(PEOPLE.map((p) => p.teamName)));
  const managers: MockAdminUser[] = [
    {
      id: "user-mgr-support-a",
      name: "Aarav Sharma",
      email: "manager.a@shiftly.demo",
      role: Role.MANAGER,
      avatarKey: "buddy-2",
      teamId: teamSlugToId("Support Team A"),
      xp: 1800,
      level: levelForXp(1800),
      currentStreak: 8,
      bestStreak: 20,
      lastActiveDate: baseCreatedAt,
      onboardedAt: baseCreatedAt,
      createdAt: baseCreatedAt,
    },
    {
      id: "user-mgr-support-b",
      name: "Priya Patel",
      email: "manager.b@shiftly.demo",
      role: Role.MANAGER,
      avatarKey: "buddy-3",
      teamId: teamSlugToId("Support Team B"),
      xp: 1650,
      level: levelForXp(1650),
      currentStreak: 6,
      bestStreak: 18,
      lastActiveDate: baseCreatedAt,
      onboardedAt: baseCreatedAt,
      createdAt: baseCreatedAt,
    },
    {
      id: "user-mgr-escalations",
      name: "Neha Verma",
      email: "manager.escalations@shiftly.demo",
      role: Role.MANAGER,
      avatarKey: "buddy-5",
      teamId: teamSlugToId("Escalations"),
      xp: 2350,
      level: levelForXp(2350),
      currentStreak: 15,
      bestStreak: 30,
      lastActiveDate: baseCreatedAt,
      onboardedAt: baseCreatedAt,
      createdAt: baseCreatedAt,
    },
  ];

  const teams: MockAdminTeam[] = teamNames.map((name) => {
    const id = teamSlugToId(name);
    const manager = managers.find((m) => m.teamId === id);
    return {
      id,
      name,
      managerId: manager?.id ?? null,
      createdAt: baseCreatedAt,
    };
  });

  const adminUser: MockAdminUser = {
    id: "user-admin",
    name: "Aditya Rao",
    email: "admin@shiftly.demo",
    role: Role.ADMIN,
    avatarKey: "buddy-1",
    teamId: null,
    xp: 1200,
    level: levelForXp(1200),
    currentStreak: 5,
    bestStreak: 14,
    lastActiveDate: baseCreatedAt,
    onboardedAt: baseCreatedAt,
    createdAt: baseCreatedAt,
  };

  const employees: MockAdminUser[] = PEOPLE.map((p, index) => ({
    id: p.id,
    name: p.name,
    email: personEmail(p.name),
    role: Role.EMPLOYEE,
    avatarKey: p.avatarKey,
    teamId: teamSlugToId(p.teamName),
    xp: p.xp,
    level: levelForXp(p.xp),
    currentStreak: (index % 7) + 1,
    bestStreak: (index % 7) + 6,
    lastActiveDate: baseCreatedAt,
    onboardedAt: baseCreatedAt,
    createdAt: baseCreatedAt,
  }));

  const assignments: MockAdminAssignment[] = [
    { id: "assign-mock-1", teamId: teamSlugToId("Support Team A"), assignedById: "user-mgr-support-a" },
    { id: "assign-mock-2", teamId: teamSlugToId("Support Team A"), assignedById: "user-mgr-support-a" },
    { id: "assign-mock-3", teamId: teamSlugToId("Support Team A"), assignedById: "user-mgr-support-a" },
    { id: "assign-mock-b1", teamId: teamSlugToId("Support Team B"), assignedById: "user-mgr-support-b" },
    { id: "assign-mock-b2", teamId: teamSlugToId("Support Team B"), assignedById: "user-mgr-support-b" },
  ];

  return {
    teams,
    users: [adminUser, ...managers, ...employees],
    assignments,
    passwordHashes: {},
    seq: 1,
  };
}

export function getMockPeopleStore(): MockPeopleStore {
  if (!g.__shiftlyMockAdminPeople) {
    g.__shiftlyMockAdminPeople = buildSeedPeopleStore();
  }
  return g.__shiftlyMockAdminPeople;
}

export function resetMockPeopleStore(): void {
  g.__shiftlyMockAdminPeople = undefined;
}

function nextPeopleId(prefix: string): string {
  const store = getMockPeopleStore();
  store.seq += 1;
  return `${prefix}-${store.seq}`;
}

export function listMockUsers(): MockAdminUser[] {
  return [...getMockPeopleStore().users];
}

export function getMockUser(id: string): MockAdminUser | null {
  return getMockPeopleStore().users.find((u) => u.id === id) ?? null;
}

export function setMockUserPasswordHash(id: string, passwordHash: string): void {
  const store = getMockPeopleStore();
  store.passwordHashes[id] = passwordHash;
}

export function getMockUserPasswordHash(id: string): string | null {
  return getMockPeopleStore().passwordHashes[id] ?? null;
}

export function createMockUser(input: {
  name: string;
  email: string;
  role: Role;
  avatarKey?: string;
  teamId?: string | null;
  passwordHash?: string;
}): MockAdminUser {
  const store = getMockPeopleStore();
  const user: MockAdminUser = {
    id: nextPeopleId("user-mock"),
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    role: input.role,
    avatarKey: input.avatarKey ?? "buddy-1",
    teamId: input.teamId ?? null,
    xp: 0,
    level: 1,
    currentStreak: 0,
    bestStreak: 0,
    lastActiveDate: null,
    onboardedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  if (input.passwordHash) {
    store.passwordHashes[user.id] = input.passwordHash;
  }
  return user;
}

export function updateMockUser(
  id: string,
  patch: Partial<Pick<MockAdminUser, "name" | "email" | "role" | "avatarKey" | "teamId">>,
): MockAdminUser | null {
  const store = getMockPeopleStore();
  const user = store.users.find((u) => u.id === id);
  if (!user) return null;
  if (patch.name !== undefined) user.name = patch.name.trim();
  if (patch.email !== undefined) user.email = patch.email.trim().toLowerCase();
  if (patch.role !== undefined) {
    user.role = patch.role;
    if (patch.role === Role.EMPLOYEE) {
      for (const team of store.teams) {
        if (team.managerId === id) {
          team.managerId = null;
        }
      }
    }
  }
  if (patch.avatarKey !== undefined) user.avatarKey = patch.avatarKey;
  if (patch.teamId !== undefined) user.teamId = patch.teamId;
  return user;
}

export function deleteMockUser(id: string, reassignToUserId?: string): boolean {
  const store = getMockPeopleStore();
  const idx = store.users.findIndex((u) => u.id === id);
  if (idx === -1) return false;
  store.users.splice(idx, 1);
  delete store.passwordHashes[id];
  for (const team of store.teams) {
    if (team.managerId === id) {
      team.managerId = null;
    }
  }
  if (reassignToUserId) {
    for (const assignment of store.assignments) {
      if (assignment.assignedById === id) {
        assignment.assignedById = reassignToUserId;
      }
    }
  }
  return true;
}

export function listMockTeams(): MockAdminTeam[] {
  return [...getMockPeopleStore().teams];
}

export function getMockTeam(id: string): MockAdminTeam | null {
  return getMockPeopleStore().teams.find((t) => t.id === id) ?? null;
}

export function listMockAssignments(): MockAdminAssignment[] {
  return [...getMockPeopleStore().assignments];
}

export function countMockTeamMembers(teamId: string): number {
  return getMockPeopleStore().users.filter((u) => u.teamId === teamId).length;
}

function matchesMockTeamId(assignmentTeamId: string, adminTeamId: string): boolean {
  // Manager mock store uses `team-support-a` / `team-support-b`, while admin
  // team slugs produce `team-support-team-a` / `team-support-team-b`.
  return (
    assignmentTeamId === adminTeamId ||
    assignmentTeamId === adminTeamId.replace("-team-", "-")
  );
}

export function countMockTeamAssignments(teamId: string): number {
  if (g.__shiftlyMockManagerAssignments) {
    return g.__shiftlyMockManagerAssignments.filter((a) =>
      matchesMockTeamId(a.teamId, teamId),
    ).length;
  }
  return getMockPeopleStore().assignments.filter((a) => a.teamId === teamId).length;
}

export function createMockTeam(input: {
  name: string;
  managerId?: string | null;
}): MockAdminTeam {
  const store = getMockPeopleStore();
  const team: MockAdminTeam = {
    id: nextPeopleId("team-mock"),
    name: input.name.trim(),
    managerId: input.managerId ?? null,
    createdAt: new Date().toISOString(),
  };
  store.teams.push(team);
  return team;
}

export function updateMockTeam(
  id: string,
  patch: Partial<Pick<MockAdminTeam, "name" | "managerId">>,
): MockAdminTeam | null {
  const store = getMockPeopleStore();
  const team = store.teams.find((t) => t.id === id);
  if (!team) return null;
  if (patch.name !== undefined) team.name = patch.name.trim();
  if (patch.managerId !== undefined) team.managerId = patch.managerId;
  return team;
}

export function deleteMockTeam(id: string): boolean {
  const store = getMockPeopleStore();
  const idx = store.teams.findIndex((t) => t.id === id);
  if (idx === -1) return false;
  store.teams.splice(idx, 1);
  for (const user of store.users) {
    if (user.teamId === id) {
      user.teamId = null;
    }
  }
  store.assignments = store.assignments.filter((a) => a.teamId !== id);
  if (g.__shiftlyMockManagerAssignments) {
    g.__shiftlyMockManagerAssignments = g.__shiftlyMockManagerAssignments.filter(
      (a) => !matchesMockTeamId(a.teamId, id),
    );
  }
  return true;
}
