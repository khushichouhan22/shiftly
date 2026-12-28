import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAMES_DAILY_XP_CAP } from "@/lib/games";

vi.mock("server-only", () => ({}));

// Simulated Postgres state with row-level FOR UPDATE lock per userId.
const sim = vi.hoisted(() => ({
  xp: 1000,
  level: 3,
  currentStreak: 4,
  runs: new Map<
    string,
    {
      id: string;
      userId: string;
      game: string;
      startedAt: Date;
      finishedAt: Date | null;
      score: number;
      xp: number;
    }
  >(),
  xpEvents: [] as Array<{ id: string; userId: string; source: string; amount: number; refId: string | null }>,
  lockTail: Promise.resolve(),
}));

function resetSim() {
  sim.xp = 1000;
  sim.level = 3;
  sim.currentStreak = 4;
  sim.runs.clear();
  sim.xpEvents = [];
  sim.lockTail = Promise.resolve();
}

const mockDb = vi.hoisted(() => ({
  $transaction: vi.fn(async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
    let releaseLock!: () => void;
    const lockHeld = new Promise<void>((res) => {
      releaseLock = res;
    });
    const prevLock = sim.lockTail;
    let locked = false;

    const tx = {
      $queryRaw: vi.fn(async () => {
        // Simulate Postgres row lock (`SELECT "id" FROM "User" ... FOR UPDATE`)
        sim.lockTail = prevLock.then(() => lockHeld);
        await prevLock;
        locked = true;
        return [{ id: "u-1" }];
      }),
      user: {
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
          if (where.id !== "u-1") return null;
          return { xp: sim.xp, level: sim.level, currentStreak: sim.currentStreak };
        }),
        update: vi.fn(async ({ data }: { data: { xp: number; level: number } }) => {
          sim.xp = data.xp;
          sim.level = data.level;
          return { xp: sim.xp, level: sim.level };
        }),
      },
      gameRun: {
        findFirst: vi.fn(async ({ where }: { where: { id: string; userId: string } }) => {
          const r = sim.runs.get(where.id);
          return r && r.userId === where.userId ? r : null;
        }),
        aggregate: vi.fn(async ({ where }: { where: { userId: string; finishedAt: { gte: Date } } }) => {
          const sum = [...sim.runs.values()]
            .filter(
              (r) =>
                r.userId === where.userId &&
                r.finishedAt !== null &&
                r.finishedAt >= where.finishedAt.gte,
            )
            .reduce((acc, r) => acc + r.xp, 0);
          return { _sum: { xp: sum } };
        }),
        update: vi.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string };
            data: { finishedAt: Date; score: number; xp: number };
          }) => {
            const r = sim.runs.get(where.id);
            if (r) {
              r.finishedAt = data.finishedAt;
              r.score = data.score;
              r.xp = data.xp;
            }
            return r;
          },
        ),
      },
      xpEvent: {
        findFirst: vi.fn(async ({ where }: { where: { userId: string; source: string; refId: string } }) => {
          // Async yield to expose race bugs if FOR UPDATE lock were missing
          await Promise.resolve();
          return (
            sim.xpEvents.find(
              (e) =>
                e.userId === where.userId &&
                e.source === where.source &&
                e.refId === where.refId,
            ) ?? null
          );
        }),
        create: vi.fn(
          async ({
            data,
          }: {
            data: { userId: string; source: string; amount: number; refId: string | null };
          }) => {
            const row = { id: `ev-${sim.xpEvents.length + 1}`, ...data };
            sim.xpEvents.push(row);
            return row;
          },
        ),
      },
    };

    try {
      return await fn(tx);
    } finally {
      if (locked) {
        releaseLock();
      }
    }
  }),
  gameRun: {
    deleteMany: vi.fn(async ({ where }: { where: { userId: string; game: string; finishedAt: null } }) => {
      for (const [id, r] of sim.runs.entries()) {
        if (r.userId === where.userId && r.game === where.game && r.finishedAt === null) {
          sim.runs.delete(id);
        }
      }
    }),
    create: vi.fn(async ({ data }: { data: { userId: string; game: string } }) => {
      const id = `run-${sim.runs.size + 1}`;
      sim.runs.set(id, {
        id,
        userId: data.userId,
        game: data.game,
        startedAt: new Date(),
        finishedAt: null,
        score: 0,
        xp: 0,
      });
      return { id };
    }),
  },
}));

vi.mock("@/server/db", () => ({ db: mockDb }));

import { realGamesStore } from "./store";

describe("realGamesStore (DB transaction & locking)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T06:00:00Z"));
    resetSim();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("serializes concurrent chest claims via FOR UPDATE so only one awards XP", async () => {
    const [a, b] = await Promise.all([
      realGamesStore.claimChest("u-1"),
      realGamesStore.claimChest("u-1"),
    ]);

    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;

    const claimed = [a, b].filter((x) => !x.result.alreadyClaimed);
    const already = [a, b].filter((x) => x.result.alreadyClaimed);

    expect(claimed).toHaveLength(1);
    expect(already).toHaveLength(1);
    expect(sim.xpEvents).toHaveLength(1);
    expect(sim.xp).toBe(1000 + claimed[0]!.result.xpEarned);
  });

  it("decides XP on server, caps daily XP, and blocks replay in real store", async () => {
    const r1 = await realGamesStore.startRun("u-1", "ticket-blitz");
    vi.advanceTimersByTime(30_000);
    const out1 = await realGamesStore.finishRun("u-1", r1, 200);
    expect(out1).toMatchObject({ ok: true, result: { xpEarned: 35, capReached: false } });

    // Replaying the finished run returns saved result without adding XP
    const replay = await realGamesStore.finishRun("u-1", r1, 200);
    expect(replay).toMatchObject({ ok: true, result: { xpEarned: 35 } });
    expect(sim.xp).toBe(1035);

    // Second run is capped at remaining daily cap (60 - 35 = 25)
    const r2 = await realGamesStore.startRun("u-1", "calm-the-meter");
    vi.advanceTimersByTime(20_000);
    const out2 = await realGamesStore.finishRun("u-1", r2, 100);
    expect(out2).toMatchObject({ ok: true, result: { xpEarned: 25, capReached: true } });
    expect(sim.xp).toBe(1000 + GAMES_DAILY_XP_CAP);
  });
});
