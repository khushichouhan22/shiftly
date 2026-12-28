import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/session", () => ({
  requireViewer: vi.fn(),
}));
vi.mock("@/data", () => ({
  bossRepo: {
    startSession: vi.fn(),
    getSession: vi.fn(),
    finishSession: vi.fn(),
  },
}));

import { bossRepo } from "@/data";
import { requireViewer } from "@/server/auth/session";
import { finishBossAction } from "./actions";

describe("finishBossAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireViewer).mockResolvedValue({
      id: "u-1",
      name: "Test User",
      role: "EMPLOYEE",
      teamId: "t-1",
      avatarKey: "buddy-1",
    });
  });

  it("returns celebrations including habit stage-ups from bossRepo.finishSession", async () => {
    vi.mocked(bossRepo.finishSession).mockResolvedValue({
      sessionId: "s-1",
      categoryKey: "handling-complaints",
      status: "won",
      stars: 3,
      xpEarned: 80,
      averageScores: { empathy: 9, ownership: 9, clarity: 9, solution: 9, tone: 9 },
      weakestReply: null,
      leveledUp: { newLevel: 2 },
      newBadges: [],
      questsCompleted: [],
      stageUps: [{ habitKey: "boss-fights", title: "Takes on boss customers", stage: "forming", xpBonus: 5 }],
    });

    const res = await finishBossAction("s-1");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.celebrations).toEqual([
        { type: "habit-stage", habitTitle: "Takes on boss customers", stage: "forming", xpReward: 5 },
        { type: "level-up", level: 2 },
      ]);
    }
  });
});
