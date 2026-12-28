import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockSendNotification, mockDb } = vi.hoisted(() => ({
  mockSendNotification: vi.fn(),
  mockDb: {
    pushSubscription: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      findMany: vi.fn(),
    },
    scenario: {
      findUnique: vi.fn(),
    },
    assignment: {
      findMany: vi.fn(),
    },
    attempt: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("web-push", () => ({
  sendNotification: mockSendNotification,
}));
vi.mock("@/server/db", () => ({
  db: mockDb,
}));

import {
  buildDailyReminderPayload,
  getVapidConfig,
  isPushConfigured,
  notifyNewAssignment,
  removePushSubscription,
  resetMockPushSubscriptions,
  runDailyPushReminders,
  savePushSubscription,
  sendPushToSubscriptions,
  verifyCronSecret,
  type StoredPushSubscription,
} from "./index";

const ENV_BACKUP = { ...process.env };

function setValidPushEnv() {
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "BTestPublicKey123";
  process.env.VAPID_PRIVATE_KEY = "TestPrivateKey123";
  process.env.VAPID_SUBJECT = "mailto:ops@shiftly.demo";
}

function clearPushEnv() {
  delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
  delete process.env.VAPID_SUBJECT;
}

describe("push config & CRON_SECRET", () => {
  afterEach(() => {
    process.env = { ...ENV_BACKUP };
  });

  it("returns null when any VAPID env var is missing", () => {
    clearPushEnv();
    expect(getVapidConfig()).toBeNull();
    expect(isPushConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "pub";
    process.env.VAPID_PRIVATE_KEY = "priv";
    expect(getVapidConfig()).toBeNull();

    process.env.VAPID_SUBJECT = "mailto:a@b.com";
    expect(getVapidConfig()).toEqual({
      publicKey: "pub",
      privateKey: "priv",
      subject: "mailto:a@b.com",
    });
    expect(isPushConfigured()).toBe(true);
  });

  it("refuses cron requests when CRON_SECRET is unset and validates Bearer token", () => {
    delete process.env.CRON_SECRET;
    expect(verifyCronSecret(null)).toEqual({
      ok: false,
      status: 503,
      error: "CRON_SECRET is not configured",
    });
    expect(verifyCronSecret("Bearer anything")).toEqual({
      ok: false,
      status: 503,
      error: "CRON_SECRET is not configured",
    });

    process.env.CRON_SECRET = "super-secret-cron-token";
    expect(verifyCronSecret(null)).toEqual({
      ok: false,
      status: 401,
      error: "Unauthorized",
    });
    expect(verifyCronSecret("Bearer wrong-token")).toEqual({
      ok: false,
      status: 401,
      error: "Unauthorized",
    });
    expect(verifyCronSecret("Bearer super-secret-cron-token")).toEqual({
      ok: true,
    });
  });
});

describe("push subscriptions & sending (mocked web-push and db)", () => {
  beforeEach(() => {
    process.env = { ...ENV_BACKUP };
    process.env.DATA_SOURCE = "real";
    resetMockPushSubscriptions();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...ENV_BACKUP };
  });

  it("saves and removes subscriptions via db in real mode", async () => {
    mockDb.pushSubscription.upsert.mockResolvedValue({ id: "sub-1" });
    mockDb.pushSubscription.deleteMany.mockResolvedValue({ count: 1 });

    await savePushSubscription("user-1", {
      endpoint: "https://push.example/sub-1",
      keys: { p256dh: "p256-key", auth: "auth-key" },
    });

    expect(mockDb.pushSubscription.upsert).toHaveBeenCalledWith({
      where: { endpoint: "https://push.example/sub-1" },
      update: {
        userId: "user-1",
        p256dh: "p256-key",
        auth: "auth-key",
      },
      create: {
        userId: "user-1",
        endpoint: "https://push.example/sub-1",
        p256dh: "p256-key",
        auth: "auth-key",
      },
    });

    const removed = await removePushSubscription(
      "user-1",
      "https://push.example/sub-1",
    );
    expect(removed).toBe(1);
    expect(mockDb.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1", endpoint: "https://push.example/sub-1" },
    });
  });

  it("skips sending cleanly when VAPID keys are missing", async () => {
    clearPushEnv();
    const subs: StoredPushSubscription[] = [
      {
        id: "sub-1",
        userId: "u-1",
        endpoint: "https://push.example/1",
        p256dh: "k",
        auth: "a",
      },
    ];
    const res = await sendPushToSubscriptions(subs, {
      title: "Hello",
      body: "World",
      url: "/",
    });
    expect(res).toEqual({ sent: 0, failed: 0, removed: 0, skipped: true });
    expect(mockSendNotification).not.toHaveBeenCalled();
  });

  it("removes 404/410 dead subscriptions and keeps transient failures without throwing", async () => {
    setValidPushEnv();
    mockDb.pushSubscription.deleteMany.mockResolvedValue({ count: 2 });

    mockSendNotification
      .mockResolvedValueOnce({ statusCode: 201, body: "", headers: {} })
      .mockRejectedValueOnce({ statusCode: 404 })
      .mockRejectedValueOnce({ statusCode: 410 })
      .mockRejectedValueOnce(new Error("Temporary 500"));

    const subs: StoredPushSubscription[] = [
      { id: "s-ok", userId: "u-1", endpoint: "https://push.example/ok", p256dh: "p1", auth: "a1" },
      { id: "s-404", userId: "u-2", endpoint: "https://push.example/404", p256dh: "p2", auth: "a2" },
      { id: "s-410", userId: "u-3", endpoint: "https://push.example/410", p256dh: "p3", auth: "a3" },
      { id: "s-err", userId: "u-4", endpoint: "https://push.example/err", p256dh: "p4", auth: "a4" },
    ];

    const res = await sendPushToSubscriptions(subs, {
      title: "Shift reminder",
      body: "Test body",
      url: "/assignments",
    });

    expect(res).toEqual({ sent: 1, failed: 1, removed: 2, skipped: false });
    expect(mockSendNotification).toHaveBeenCalledTimes(4);
    expect(mockDb.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["s-404", "s-410"] } },
    });
  });

  it("notifies team members on new assignment and never throws on DB failure", async () => {
    setValidPushEnv();
    mockDb.pushSubscription.findMany.mockResolvedValue([
      {
        id: "s-1",
        userId: "u-emp",
        endpoint: "https://push.example/emp",
        p256dh: "p",
        auth: "a",
      },
    ]);
    mockSendNotification.mockResolvedValue({ statusCode: 201, body: "", headers: {} });

    const res = await notifyNewAssignment({
      assignmentId: "assign-1",
      teamId: "team-1",
      scenarioId: "sc-1",
      scenarioTitle: "Calm the [angry] caller",
      dueDate: "2026-12-30",
      excludeUserId: "u-mgr",
    });

    expect(res.sent).toBe(1);
    expect(mockDb.pushSubscription.findMany).toHaveBeenCalledWith({
      where: {
        user: { teamId: "team-1" },
        userId: { not: "u-mgr" },
      },
      select: {
        id: true,
        userId: true,
        endpoint: true,
        p256dh: true,
        auth: true,
      },
    });
    const sentPayload = JSON.parse(
      mockSendNotification.mock.calls[0]![1] as string,
    );
    expect(sentPayload).toEqual({
      title: "New assignment: Calm the angry caller",
      body: "Due 2026-12-30. Tap to open your assignments.",
      url: "/assignments",
      tag: "assignment-assign-1",
    });

    // Never breaks caller when DB throws
    mockDb.pushSubscription.findMany.mockRejectedValueOnce(new Error("DB down"));
    const safeRes = await notifyNewAssignment({
      assignmentId: "assign-2",
      teamId: "team-1",
      scenarioId: "sc-1",
      scenarioTitle: "Test",
      dueDate: "2026-12-30",
    });
    expect(safeRes.sent).toBe(0);
  });
});

describe("daily reminder payload & cron execution", () => {
  beforeEach(() => {
    process.env = { ...ENV_BACKUP };
    process.env.DATA_SOURCE = "real";
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...ENV_BACKUP };
  });

  it("builds payloads accurately for streak at risk, due/overdue assignments, and combined cases", () => {
    // Active today -> no notification
    expect(
      buildDailyReminderPayload({
        today: "2026-12-28",
        currentStreak: 5,
        lastActiveDate: "2026-12-28",
        dueAssignments: [],
      }),
    ).toBeNull();

    // Streak already lost (>1 day ago) -> no notification
    expect(
      buildDailyReminderPayload({
        today: "2026-12-28",
        currentStreak: 5,
        lastActiveDate: "2026-12-26",
        dueAssignments: [],
      }),
    ).toBeNull();

    // Streak at risk (active yesterday) -> opens /
    expect(
      buildDailyReminderPayload({
        today: "2026-12-28",
        currentStreak: 5,
        lastActiveDate: "2026-12-27",
        dueAssignments: [],
      }),
    ).toMatchObject({
      title: "Keep your 5-day streak alive",
      url: "/",
    });

    // Overdue assignment only -> opens /assignments
    expect(
      buildDailyReminderPayload({
        today: "2026-12-28",
        currentStreak: 0,
        lastActiveDate: null,
        dueAssignments: [
          { title: "Fix [refund] issue", dueDate: "2026-12-27", status: "overdue" },
        ],
      }),
    ).toMatchObject({
      title: "Assignment overdue",
      url: "/assignments",
    });

    // Combined streak at risk + assignment due today -> opens /assignments
    expect(
      buildDailyReminderPayload({
        today: "2026-12-28",
        currentStreak: 4,
        lastActiveDate: "2026-12-27",
        dueAssignments: [
          { title: "Calm [caller]", dueDate: "2026-12-28", status: "pending" },
        ],
      }),
    ).toMatchObject({
      title: "Assignment due today & 4-day streak",
      url: "/assignments",
    });
  });

  it("evaluates subscribed users in runDailyPushReminders and cleans dead subscriptions", async () => {
    setValidPushEnv();
    // 2026-12-28T13:00:00Z = 2026-12-28 18:30 IST
    const now = new Date("2026-12-28T13:00:00.000Z");

    mockDb.pushSubscription.findMany.mockResolvedValue([
      {
        id: "sub-streak",
        userId: "u-streak",
        endpoint: "https://push.example/u-streak",
        p256dh: "p1",
        auth: "a1",
        user: {
          id: "u-streak",
          teamId: "team-a",
          currentStreak: 6,
          // 2026-12-27 15:00 IST
          lastActiveDate: new Date("2026-12-27T09:30:00.000Z"),
        },
      },
      {
        id: "sub-done",
        userId: "u-done",
        endpoint: "https://push.example/u-done",
        p256dh: "p2",
        auth: "a2",
        user: {
          id: "u-done",
          teamId: "team-a",
          currentStreak: 2,
          // Active today (2026-12-28 10:00 IST)
          lastActiveDate: new Date("2026-12-28T04:30:00.000Z"),
        },
      },
    ]);

    mockDb.assignment.findMany.mockResolvedValue([
      {
        id: "assign-1",
        teamId: "team-a",
        scenarioId: "sc-1",
        dueDate: new Date("2026-12-28T18:29:59.000Z"),
        createdAt: new Date("2026-12-25T06:00:00.000Z"),
        scenario: { title: "Handle [refund]" },
      },
    ]);

    // u-done already completed sc-1 after assignment was created; u-streak has not
    mockDb.attempt.findMany.mockResolvedValue([
      {
        userId: "u-done",
        scenarioId: "sc-1",
        finishedAt: new Date("2026-12-26T10:00:00.000Z"),
      },
    ]);

    mockDb.pushSubscription.deleteMany.mockResolvedValue({ count: 1 });
    mockSendNotification.mockRejectedValueOnce({ statusCode: 410 });

    const res = await runDailyPushReminders(now);

    expect(res).toEqual({
      sent: 0,
      failed: 0,
      removed: 1,
      usersEvaluated: 2,
      usersNotified: 0,
      skipped: false,
    });
    expect(mockSendNotification).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(mockSendNotification.mock.calls[0]![1] as string);
    expect(payload.url).toBe("/assignments");
    expect(payload.title).toContain("6-day streak");
    expect(mockDb.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["sub-streak"] } },
    });
  });
});
