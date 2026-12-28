import { BADGE_DEFS } from "@/data/mock/data";

export interface MockAdminBadge {
  id: string;
  key: string;
  name: string;
  description: string;
  objectKey: string;
  ruleType: string;
  ruleValue: number;
  earnedCount: number;
  createdAt: string;
}

export interface MockBadgesStore {
  badges: MockAdminBadge[];
  seq: number;
}

const g = globalThis as { __shiftlyMockAdminBadges?: MockBadgesStore };

const SEED_RULES: Record<string, { ruleType: string; ruleValue: number; earnedCount: number }> = {
  "first-steps": { ruleType: "scenarios_completed", ruleValue: 1, earnedCount: 14 },
  "seven-day-streak": { ruleType: "streak_days", ruleValue: 7, earnedCount: 6 },
  "perfect-score": { ruleType: "perfect_scores", ruleValue: 1, earnedCount: 9 },
  "complaint-crusher": { ruleType: "category_stars", ruleValue: 12, earnedCount: 4 },
  "team-player": { ruleType: "team_assignments", ruleValue: 5, earnedCount: 11 },
  "boss-slayer": { ruleType: "boss_wins", ruleValue: 1, earnedCount: 5 },
};

function buildSeedBadgesStore(): MockBadgesStore {
  const baseCreatedAt = "2026-11-01T09:00:00.000Z";
  const badges: MockAdminBadge[] = BADGE_DEFS.map((b) => {
    const rule = SEED_RULES[b.key] ?? {
      ruleType: "scenarios_completed",
      ruleValue: 1,
      earnedCount: 0,
    };
    return {
      id: `badge-${b.key}`,
      key: b.key,
      name: b.name,
      description: b.description,
      objectKey: b.objectKey,
      ruleType: rule.ruleType,
      ruleValue: rule.ruleValue,
      earnedCount: rule.earnedCount,
      createdAt: baseCreatedAt,
    };
  });
  return { badges, seq: 1 };
}

export function getMockBadgesStore(): MockBadgesStore {
  if (!g.__shiftlyMockAdminBadges) {
    g.__shiftlyMockAdminBadges = buildSeedBadgesStore();
  }
  return g.__shiftlyMockAdminBadges;
}

export function resetMockBadgesStore(): void {
  g.__shiftlyMockAdminBadges = undefined;
}

function nextBadgeId(): string {
  const store = getMockBadgesStore();
  store.seq += 1;
  return `badge-mock-${store.seq}`;
}

export function listMockBadges(): MockAdminBadge[] {
  return [...getMockBadgesStore().badges];
}

export function getMockBadge(id: string): MockAdminBadge | null {
  return getMockBadgesStore().badges.find((b) => b.id === id) ?? null;
}

export function createMockBadge(input: {
  key: string;
  name: string;
  description: string;
  objectKey: string;
  ruleType: string;
  ruleValue: number;
}): MockAdminBadge {
  const store = getMockBadgesStore();
  const badge: MockAdminBadge = {
    id: nextBadgeId(),
    key: input.key.trim(),
    name: input.name.trim(),
    description: input.description.trim(),
    objectKey: input.objectKey.trim(),
    ruleType: input.ruleType.trim(),
    ruleValue: input.ruleValue,
    earnedCount: 0,
    createdAt: new Date().toISOString(),
  };
  store.badges.push(badge);
  return badge;
}

export function updateMockBadge(
  id: string,
  patch: Partial<
    Pick<
      MockAdminBadge,
      "key" | "name" | "description" | "objectKey" | "ruleType" | "ruleValue"
    >
  >,
): MockAdminBadge | null {
  const store = getMockBadgesStore();
  const badge = store.badges.find((b) => b.id === id);
  if (!badge) return null;
  if (patch.key !== undefined) badge.key = patch.key.trim();
  if (patch.name !== undefined) badge.name = patch.name.trim();
  if (patch.description !== undefined) badge.description = patch.description.trim();
  if (patch.objectKey !== undefined) badge.objectKey = patch.objectKey.trim();
  if (patch.ruleType !== undefined) badge.ruleType = patch.ruleType.trim();
  if (patch.ruleValue !== undefined) badge.ruleValue = patch.ruleValue;
  return badge;
}

export function deleteMockBadge(id: string): boolean {
  const store = getMockBadgesStore();
  const idx = store.badges.findIndex((b) => b.id === id);
  if (idx === -1) return false;
  store.badges.splice(idx, 1);
  return true;
}
