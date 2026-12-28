import { beforeEach, describe, expect, it } from "vitest";
import { Difficulty, Role } from "@/generated/prisma/client";
import {
  createMockBadge,
  deleteMockBadge,
  getMockBadge,
  listMockBadges,
  resetMockBadgesStore,
  updateMockBadge,
} from "./badges";
import {
  createMockCategory,
  createMockScenario,
  deleteMockCategory,
  deleteMockScenario,
  getMockCategory,
  getMockScenario,
  listMockBossPersonas,
  listMockCategories,
  listMockScenarios,
  resetMockContentStore,
  updateMockCategory,
  updateMockScenario,
} from "./content";
import {
  countMockTeamAssignments,
  createMockTeam,
  createMockUser,
  deleteMockTeam,
  deleteMockUser,
  getMockTeam,
  getMockUser,
  listMockTeams,
  listMockUsers,
  resetMockPeopleStore,
  updateMockTeam,
  updateMockUser,
} from "./people";

describe("admin mock stores", () => {
  beforeEach(() => {
    resetMockPeopleStore();
    resetMockContentStore();
    resetMockBadgesStore();
  });

  it("seeds people and teams from existing mock data and supports CRUD with referential cleanup", () => {
    const teams = listMockTeams();
    const users = listMockUsers();
    expect(teams.length).toBeGreaterThanOrEqual(4);
    expect(users.some((u) => u.role === Role.ADMIN)).toBe(true);
    expect(users.some((u) => u.role === Role.MANAGER)).toBe(true);
    expect(users.some((u) => u.role === Role.EMPLOYEE)).toBe(true);

    const newTeam = createMockTeam({ name: "Night Shift" });
    const newUser = createMockUser({
      name: "Meera Test",
      email: "MEERA.TEST@shiftly.demo",
      role: Role.MANAGER,
      teamId: newTeam.id,
    });
    expect(newUser.email).toBe("meera.test@shiftly.demo");
    updateMockTeam(newTeam.id, { managerId: newUser.id });
    expect(getMockTeam(newTeam.id)?.managerId).toBe(newUser.id);

    updateMockUser(newUser.id, { name: "Meera Updated" });
    expect(getMockUser(newUser.id)?.name).toBe("Meera Updated");

    // Deleting manager clears managerId on their team
    expect(deleteMockUser(newUser.id)).toBe(true);
    expect(getMockTeam(newTeam.id)?.managerId).toBeNull();

    // Deleting team clears teamId on its members
    const member = createMockUser({
      name: "Member One",
      email: "m1@shiftly.demo",
      role: Role.EMPLOYEE,
      teamId: newTeam.id,
    });
    expect(deleteMockTeam(newTeam.id)).toBe(true);
    expect(getMockUser(member.id)?.teamId).toBeNull();
  });

  it("seeds categories, guided scenarios, and boss personas and supports CRUD", () => {
    const categories = listMockCategories();
    const scenarios = listMockScenarios();
    const bosses = listMockBossPersonas();

    expect(categories).toHaveLength(4);
    expect(scenarios).toHaveLength(16);
    expect(bosses).toHaveLength(4);
    expect(scenarios.every((s) => s.steps.length >= 1)).toBe(true);

    const newCat = createMockCategory({
      slug: "upselling",
      name: "Upselling",
      colorToken: "lime",
      objectKey: "sparkles",
      description: "Recommend relevant upgrades clearly.",
      order: 5,
    });
    const newSc = createMockScenario({
      categoryId: newCat.id,
      level: 1,
      title: "Helpful add-on",
      situation: "Customer asks about warranty.",
      difficulty: Difficulty.BEGINNER,
      xpReward: 40,
    });
    updateMockCategory(newCat.id, { name: "Helpful Upselling" });
    updateMockScenario(newSc.id, { isPublished: false });

    expect(getMockCategory(newCat.id)?.name).toBe("Helpful Upselling");
    expect(getMockScenario(newSc.id)?.isPublished).toBe(false);

    // Deleting a category cascades to its scenarios
    expect(deleteMockCategory(newCat.id)).toBe(true);
    expect(getMockScenario(newSc.id)).toBeNull();
    expect(deleteMockScenario("non-existent")).toBe(false);
  });

  it("seeds badges from BADGE_DEFS and supports CRUD", () => {
    const badges = listMockBadges();
    expect(badges).toHaveLength(6);

    const created = createMockBadge({
      key: "mentor",
      name: "Mentor",
      description: "Helped a teammate.",
      objectKey: "heart",
      ruleType: "scenarios_completed",
      ruleValue: 20,
    });
    expect(getMockBadge(created.id)?.name).toBe("Mentor");

    updateMockBadge(created.id, { ruleValue: 25 });
    expect(getMockBadge(created.id)?.ruleValue).toBe(25);

    expect(deleteMockBadge(created.id)).toBe(true);
    expect(getMockBadge(created.id)).toBeNull();
  });

  it("counts manager mock assignments for Support Team A/B even after manager store initializes", () => {
    const g = globalThis as {
      __shiftlyMockManagerAssignments?: Array<{ id: string; teamId: string }>;
    };
    const prev = g.__shiftlyMockManagerAssignments;
    try {
      g.__shiftlyMockManagerAssignments = [
        { id: "a1", teamId: "team-support-a" },
        { id: "a2", teamId: "team-support-a" },
        { id: "a3", teamId: "team-support-b" },
      ];
      expect(countMockTeamAssignments("team-support-team-a")).toBe(2);
      expect(countMockTeamAssignments("team-support-team-b")).toBe(1);
    } finally {
      g.__shiftlyMockManagerAssignments = prev;
    }
  });
});
