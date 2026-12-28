import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import { createMockUser, resetMockPeopleStore } from "@/server/admin/mock/people";

const mockFindUnique = vi.fn();

vi.mock("server-only", () => ({}));

vi.mock("@/server/db", () => ({
  db: {
    user: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

import { getOnboardingStatus } from "./status";

describe("getOnboardingStatus", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    vi.clearAllMocks();
    resetMockPeopleStore();
    process.env.DATA_SOURCE = "mock";
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("returns mock onboarding status without touching db when DATA_SOURCE !== real", async () => {
    const created = createMockUser({
      name: "Demo User",
      email: "demo.user@shiftly.demo",
      role: Role.EMPLOYEE,
    });

    await expect(getOnboardingStatus(created.id)).resolves.toEqual({ onboarded: true });
    await expect(getOnboardingStatus("u-me")).resolves.toEqual({ onboarded: true });
    await expect(getOnboardingStatus("")).resolves.toEqual({ onboarded: false });
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("queries db when DATA_SOURCE === real", async () => {
    process.env.DATA_SOURCE = "real";
    mockFindUnique.mockResolvedValue({ onboardedAt: new Date("2026-12-01T00:00:00Z") });

    await expect(getOnboardingStatus("user-1")).resolves.toEqual({ onboarded: true });
    expect(mockFindUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { onboardedAt: true },
    });
  });
});
