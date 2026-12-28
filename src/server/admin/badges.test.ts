import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import type { Viewer } from "@/server/auth/session";

const { mockRequireAdmin, mockRevalidatePath, mockDb } = vi.hoisted(() => ({
  mockRequireAdmin: vi.fn<() => Promise<Viewer>>(),
  mockRevalidatePath: vi.fn(),
  mockDb: {
    badge: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock("server-only", () => ({}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock("./guard", () => ({
  requireAdmin: () => mockRequireAdmin(),
}));

vi.mock("@/server/db", () => ({
  db: mockDb,
}));

import { BADGE_RULE_OPTIONS } from "@/features/admin/badges/constants";
import { evaluateBadgeRule } from "@/server/progress/award";
import {
  createBadgeAction,
  deleteBadgeAction,
  loadAdminBadges,
  updateBadgeAction,
} from "./badges";
import { resetMockBadgesStore } from "./mock/badges";

const adminViewer: Viewer = {
  id: "user-admin",
  name: "Aditya Rao",
  role: Role.ADMIN,
  teamId: null,
  avatarKey: "buddy-1",
};

describe("admin badges loader and actions", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue(adminViewer);
    resetMockBadgesStore();
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("aligns UI rule options with every case handled by evaluateBadgeRule", () => {
    const counts = {
      scenariosCompleted: 1,
      perfectScores: 1,
      streakDays: 1,
      categoryStars: 1,
      bossWins: 1,
    };

    expect(BADGE_RULE_OPTIONS.map((o) => o.value)).toEqual([
      "scenarios_completed",
      "perfect_scores",
      "streak_days",
      "category_stars",
      "boss_wins",
      "team_assignments",
    ]);

    for (const option of BADGE_RULE_OPTIONS) {
      if (option.value === "team_assignments") {
        expect(evaluateBadgeRule(option.value, 1, counts)).toBe(false);
      } else {
        expect(evaluateBadgeRule(option.value, 1, counts)).toBe(true);
      }
    }
    expect(evaluateBadgeRule("unknown_rule", 1, counts)).toBe(false);
  });

  it("propagates requireAdmin redirects on loader and all actions", async () => {
    process.env.DATA_SOURCE = "real";
    mockRequireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT:/"));

    await expect(loadAdminBadges()).rejects.toThrow("NEXT_REDIRECT:/");
    await expect(
      createBadgeAction({
        key: "quick-win",
        name: "Quick Win",
        description: "Finish 1 scenario.",
        objectKey: "medal",
        ruleType: "scenarios_completed",
        ruleValue: 1,
      }),
    ).rejects.toThrow("NEXT_REDIRECT:/");
    await expect(
      updateBadgeAction({
        id: "b-1",
        name: "Quick Win",
        description: "Finish 1 scenario.",
        objectKey: "medal",
        ruleType: "scenarios_completed",
        ruleValue: 2,
      }),
    ).rejects.toThrow("NEXT_REDIRECT:/");
    await expect(deleteBadgeAction({ id: "b-1" })).rejects.toThrow(
      "NEXT_REDIRECT:/",
    );
    expect(mockDb.badge.findMany).not.toHaveBeenCalled();
  });

  it("validates badge key format, ruleType, objectKey, and positive whole ruleValue", async () => {
    process.env.DATA_SOURCE = "mock";

    const badKey = await createBadgeAction({
      key: "Bad Key!",
      name: "Bad Key",
      description: "Valid description",
      objectKey: "medal",
      ruleType: "scenarios_completed",
      ruleValue: 1,
    });
    expect(badKey.ok).toBe(false);
    if (!badKey.ok) expect(badKey.fieldErrors?.key).toBeDefined();

    const decimalRule = await createBadgeAction({
      key: "decimal-rule",
      name: "Decimal Rule",
      description: "Valid description",
      objectKey: "medal",
      ruleType: "scenarios_completed",
      ruleValue: 2.5,
    });
    expect(decimalRule.ok).toBe(false);
    if (!decimalRule.ok) expect(decimalRule.fieldErrors?.ruleValue).toBeDefined();

    const zeroRule = await createBadgeAction({
      key: "zero-rule",
      name: "Zero Rule",
      description: "Valid description",
      objectKey: "medal",
      ruleType: "scenarios_completed",
      ruleValue: 0,
    });
    expect(zeroRule.ok).toBe(false);
    if (!zeroRule.ok) expect(zeroRule.fieldErrors?.ruleValue).toBeDefined();

    const badRuleType = await createBadgeAction({
      key: "bad-rule",
      name: "Bad Rule",
      description: "Valid description",
      objectKey: "medal",
      ruleType: "made_up_rule",
      ruleValue: 3,
    });
    expect(badRuleType.ok).toBe(false);
    if (!badRuleType.ok) expect(badRuleType.fieldErrors?.ruleType).toBeDefined();

    const badImage = await createBadgeAction({
      key: "bad-image",
      name: "Bad Image",
      description: "Valid description",
      objectKey: "not-a-game-object",
      ruleType: "scenarios_completed",
      ruleValue: 3,
    });
    expect(badImage.ok).toBe(false);
    if (!badImage.ok) expect(badImage.fieldErrors?.objectKey).toBeDefined();
  });

  it("supports full CRUD in mock mode, enforces unique & immutable key, and revalidates paths", async () => {
    process.env.DATA_SOURCE = "mock";

    const initial = await loadAdminBadges();
    expect(initial.badges).toHaveLength(6);

    const dup = await createBadgeAction({
      key: "first-steps",
      name: "Duplicate",
      description: "Duplicate key should fail",
      objectKey: "medal",
      ruleType: "scenarios_completed",
      ruleValue: 1,
    });
    expect(dup).toEqual({
      ok: false,
      error: "A badge with this key already exists",
      fieldErrors: { key: "Key must be unique" },
    });

    const created = await createBadgeAction({
      key: "speed-demon",
      name: "Speed Demon",
      description: "Win 3 live boss calls.",
      objectKey: "rocket",
      ruleType: "boss_wins",
      ruleValue: 3,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error("Expected create to succeed");
    expect(created.data.key).toBe("speed-demon");
    expect(created.data.earnedCount).toBe(0);

    // Attempt to pass `key` on update -> ignored so key stays immutable
    const updated = await updateBadgeAction({
      id: created.data.id,
      name: "Rocket Responder",
      description: "Win 5 live boss calls.",
      objectKey: "trophy",
      ruleType: "boss_wins",
      ruleValue: 5,
      ...({ key: "hijacked-key" } as Record<string, unknown>),
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) throw new Error("Expected update to succeed");
    expect(updated.data.key).toBe("speed-demon");
    expect(updated.data.name).toBe("Rocket Responder");
    expect(updated.data.ruleValue).toBe(5);

    const deleted = await deleteBadgeAction({ id: created.data.id });
    expect(deleted).toEqual({ ok: true, id: created.data.id });

    const afterDelete = await loadAdminBadges();
    expect(afterDelete.badges.find((b) => b.id === created.data.id)).toBeUndefined();

    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/badges");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/profile");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/profile/badges");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/manager");
  });

  it("loads earned counts and executes create, update (without key), and delete in real mode", async () => {
    process.env.DATA_SOURCE = "real";

    mockDb.badge.findMany.mockResolvedValue([
      {
        id: "b-1",
        key: "first-steps",
        name: "First Steps",
        description: "Finish 1 scenario.",
        objectKey: "medal",
        ruleType: "scenarios_completed",
        ruleValue: 1,
        createdAt: new Date("2026-11-01T09:00:00.000Z"),
        _count: { userBadges: 14 },
      },
    ]);

    const loaded = await loadAdminBadges();
    expect(loaded.badges).toEqual([
      {
        id: "b-1",
        key: "first-steps",
        name: "First Steps",
        description: "Finish 1 scenario.",
        objectKey: "medal",
        ruleType: "scenarios_completed",
        ruleValue: 1,
        earnedCount: 14,
        createdAt: "2026-11-01T09:00:00.000Z",
      },
    ]);

    // Create checks uniqueness and inserts into db.badge
    mockDb.badge.findUnique.mockResolvedValueOnce(null);
    mockDb.badge.create.mockResolvedValueOnce({
      id: "b-2",
      key: "gem-master",
      name: "Gem Master",
      description: "Earn 12 stars in one category.",
      objectKey: "gem",
      ruleType: "category_stars",
      ruleValue: 12,
      createdAt: new Date("2026-12-28T10:00:00.000Z"),
    });

    const created = await createBadgeAction({
      key: "gem-master",
      name: "Gem Master",
      description: "Earn 12 stars in one category.",
      objectKey: "gem",
      ruleType: "category_stars",
      ruleValue: 12,
    });
    expect(created.ok).toBe(true);
    expect(mockDb.badge.create).toHaveBeenCalledWith({
      data: {
        key: "gem-master",
        name: "Gem Master",
        description: "Earn 12 stars in one category.",
        objectKey: "gem",
        ruleType: "category_stars",
        ruleValue: 12,
      },
    });

    // Update verifies existence and never includes `key` in `data`
    mockDb.badge.findUnique.mockResolvedValueOnce({ id: "b-2" });
    mockDb.badge.update.mockResolvedValueOnce({
      id: "b-2",
      key: "gem-master",
      name: "Gem Master II",
      description: "Earn 15 stars in one category.",
      objectKey: "crown",
      ruleType: "category_stars",
      ruleValue: 15,
      createdAt: new Date("2026-12-28T10:00:00.000Z"),
      _count: { userBadges: 4 },
    });

    const updated = await updateBadgeAction({
      id: "b-2",
      name: "Gem Master II",
      description: "Earn 15 stars in one category.",
      objectKey: "crown",
      ruleType: "category_stars",
      ruleValue: 15,
      ...({ key: "mutated-key" } as Record<string, unknown>),
    });
    expect(updated.ok).toBe(true);
    const updateCall = mockDb.badge.update.mock.calls[0]?.[0];
    expect(updateCall?.data).not.toHaveProperty("key");
    if (updated.ok) {
      expect(updated.data.earnedCount).toBe(4);
    }

    // Delete verifies existence and deletes badge (cascading UserBadge rows)
    mockDb.badge.findUnique.mockResolvedValueOnce({ id: "b-2" });
    mockDb.badge.delete.mockResolvedValueOnce({ id: "b-2" });

    const deleted = await deleteBadgeAction({ id: "b-2" });
    expect(deleted).toEqual({ ok: true, id: "b-2" });
    expect(mockDb.badge.delete).toHaveBeenCalledWith({ where: { id: "b-2" } });

    // Missing badge returns error without leaking raw DB errors
    mockDb.badge.findUnique.mockResolvedValueOnce(null);
    const missingDelete = await deleteBadgeAction({ id: "missing" });
    expect(missingDelete).toEqual({ ok: false, error: "Badge not found" });
  });
});
