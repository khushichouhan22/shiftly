import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { XpSource } from "@/generated/prisma/client";
import { ARCADE_GAMES, ARCADE_XP } from "@/lib/arcade";

vi.mock("server-only", () => ({}));

const mockAwardXp = vi.fn();
vi.mock("@/server/progress/award", () => ({
  awardXp: (...args: unknown[]) => mockAwardXp(...args),
}));

const mockTx = {
  $queryRaw: vi.fn().mockResolvedValue([]),
  gameRun: {
    deleteMany: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    aggregate: vi.fn(),
    update: vi.fn(),
    groupBy: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
};

vi.mock("@/server/db", () => ({
  db: {
    ...mockTx,
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
  },
}));

describe("realArcadeStore", () => {
  const prevSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATA_SOURCE = "real";
    mockAwardXp.mockResolvedValue({ xp: 100, level: 1 });
    mockTx.user.findUnique.mockResolvedValue({ teamId: "team-1" });
    mockTx.user.findMany.mockResolvedValue([]);
    mockTx.gameRun.groupBy.mockResolvedValue([]);
    mockTx.gameRun.deleteMany.mockResolvedValue({ count: 0 });
    mockTx.gameRun.create.mockResolvedValue({ id: "run-1" });
    mockTx.gameRun.update.mockResolvedValue({});
  });

  afterAll(() => {
    process.env.DATA_SOURCE = prevSource;
  });

  it("starts a run inside a transaction locking the user and clearing unfinished runs", async () => {
    vi.resetModules();
    const { arcadeStore } = await import("./store");

    const runId = await arcadeStore.start("u-1", "parcel-tower");
    expect(runId).toBe("run-1");
    expect(mockTx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mockTx.gameRun.deleteMany).toHaveBeenCalledWith({
      where: { userId: "u-1", game: "parcel-tower", finishedAt: null },
    });
    expect(mockTx.gameRun.create).toHaveBeenCalledWith({
      data: { userId: "u-1", game: "parcel-tower" },
      select: { id: true },
    });
  });

  it("preserves capReached on retry when a finished run is re-submitted", async () => {
    vi.resetModules();
    const { arcadeStore } = await import("./store");
    const topScore = ARCADE_GAMES["parcel-tower"].stars[2];

    mockTx.gameRun.findFirst.mockResolvedValue({
      id: "run-1",
      userId: "u-1",
      game: "parcel-tower",
      startedAt: new Date(Date.now() - 60_000),
      finishedAt: new Date(),
      score: topScore,
      xp: 0,
    });
    mockTx.gameRun.aggregate.mockResolvedValue({ _max: { score: topScore } });

    const out = await arcadeStore.finish("u-1", "run-1", topScore);
    expect(out).toMatchObject({
      ok: true,
      result: {
        score: topScore,
        xpEarned: 0,
        capReached: true,
        isNewBest: false,
      },
    });
    expect(mockAwardXp).not.toHaveBeenCalled();
  });

  it("awards XP once on finish and checks run bounds", async () => {
    vi.resetModules();
    const { arcadeStore } = await import("./store");
    const score = ARCADE_GAMES["parcel-tower"].stars[1];

    mockTx.gameRun.findFirst.mockResolvedValue({
      id: "run-2",
      userId: "u-1",
      game: "parcel-tower",
      startedAt: new Date(Date.now() - 60_000),
      finishedAt: null,
      score: 0,
      xp: 0,
    });
    mockTx.gameRun.aggregate
      .mockResolvedValueOnce({ _max: { score: 0 } })
      .mockResolvedValueOnce({ _sum: { xp: 0 } });
    mockAwardXp.mockResolvedValue({ xp: 260, level: 2, leveledUp: { newLevel: 2 } });

    const out = await arcadeStore.finish("u-1", "run-2", score);
    expect(out).toMatchObject({
      ok: true,
      leveledUp: { newLevel: 2 },
      result: {
        score,
        stars: 2,
        xpEarned: ARCADE_XP[2],
        capReached: false,
        isNewBest: true,
      },
    });
    expect(mockAwardXp).toHaveBeenCalledWith(mockTx, "u-1", {
      source: XpSource.CHALLENGE,
      amount: ARCADE_XP[2],
      refId: "arcade:parcel-tower:run-2",
    });
  });
});
