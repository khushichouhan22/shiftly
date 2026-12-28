import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockRunDailyPushReminders } = vi.hoisted(() => ({
  mockRunDailyPushReminders: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/push", async () => {
  const actual = await vi.importActual<typeof import("@/server/push/config")>(
    "@/server/push/config",
  );
  return {
    verifyCronSecret: actual.verifyCronSecret,
    runDailyPushReminders: mockRunDailyPushReminders,
  };
});

import { GET } from "./route";

const ENV_BACKUP = { ...process.env };

describe("GET /api/cron/push-reminders", () => {
  beforeEach(() => {
    process.env = { ...ENV_BACKUP };
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...ENV_BACKUP };
  });

  it("refuses with 503 when CRON_SECRET is unset", async () => {
    delete process.env.CRON_SECRET;
    const req = new NextRequest("http://localhost:3000/api/cron/push-reminders", {
      headers: { authorization: "Bearer test" },
    });
    const res = await GET(req);
    expect(res.status).toBe(503);
    expect(mockRunDailyPushReminders).not.toHaveBeenCalled();
  });

  it("refuses with 401 when Authorization header is missing or invalid", async () => {
    process.env.CRON_SECRET = "cron-secret-123";
    const missing = await GET(
      new NextRequest("http://localhost:3000/api/cron/push-reminders"),
    );
    expect(missing.status).toBe(401);

    const wrong = await GET(
      new NextRequest("http://localhost:3000/api/cron/push-reminders", {
        headers: { authorization: "Bearer wrong" },
      }),
    );
    expect(wrong.status).toBe(401);
    expect(mockRunDailyPushReminders).not.toHaveBeenCalled();
  });

  it("runs daily reminders and returns no-store JSON when authorized", async () => {
    process.env.CRON_SECRET = "cron-secret-123";
    mockRunDailyPushReminders.mockResolvedValue({
      sent: 2,
      failed: 0,
      removed: 1,
      usersEvaluated: 3,
      usersNotified: 2,
      skipped: false,
    });

    const req = new NextRequest("http://localhost:3000/api/cron/push-reminders", {
      headers: { authorization: "Bearer cron-secret-123" },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      ok: true,
      sent: 2,
      failed: 0,
      removed: 1,
      usersEvaluated: 3,
      usersNotified: 2,
      skipped: false,
    });
  });
});
