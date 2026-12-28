import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import type { Viewer } from "@/server/auth/session";

const { mockGetViewer, mockSaveSub, mockRemoveSub } = vi.hoisted(() => ({
  mockGetViewer: vi.fn<() => Promise<Viewer | null>>(),
  mockSaveSub: vi.fn(),
  mockRemoveSub: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/session", () => ({
  getViewer: mockGetViewer,
}));
vi.mock("@/server/push", async () => {
  const actualConfig = await vi.importActual<typeof import("@/server/push/config")>(
    "@/server/push/config",
  );
  const actualSubs = await vi.importActual<
    typeof import("@/server/push/subscriptions")
  >("@/server/push/subscriptions");
  return {
    isPushConfigured: actualConfig.isPushConfigured,
    PushSubscriptionSchema: actualSubs.PushSubscriptionSchema,
    savePushSubscription: mockSaveSub,
    removePushSubscription: mockRemoveSub,
  };
});

import { DELETE, POST } from "./route";

const ENV_BACKUP = { ...process.env };

const TEST_VIEWER: Viewer = {
  id: "u-emp-1",
  name: "Aarohi",
  role: Role.EMPLOYEE,
  teamId: "team-1",
  avatarKey: "buddy-1",
};

describe("/api/push/subscribe", () => {
  beforeEach(() => {
    process.env = { ...ENV_BACKUP };
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "pub";
    process.env.VAPID_PRIVATE_KEY = "priv";
    process.env.VAPID_SUBJECT = "mailto:ops@shiftly.demo";
    vi.clearAllMocks();
    mockGetViewer.mockResolvedValue(TEST_VIEWER);
  });

  afterEach(() => {
    process.env = { ...ENV_BACKUP };
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetViewer.mockResolvedValue(null);
    const postRes = await POST(
      new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "POST",
        body: JSON.stringify({
          endpoint: "https://push.example/1",
          keys: { p256dh: "p", auth: "a" },
        }),
      }),
    );
    expect(postRes.status).toBe(401);

    const delRes = await DELETE(
      new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "DELETE",
      }),
    );
    expect(delRes.status).toBe(401);
  });

  it("returns 503 when VAPID keys are missing", async () => {
    delete process.env.VAPID_PRIVATE_KEY;
    const res = await POST(
      new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "POST",
        body: JSON.stringify({
          endpoint: "https://push.example/1",
          keys: { p256dh: "p", auth: "a" },
        }),
      }),
    );
    expect(res.status).toBe(503);
    expect(mockSaveSub).not.toHaveBeenCalled();
  });

  it("rejects non-HTTPS endpoints and saves valid subscriptions", async () => {
    const badRes = await POST(
      new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "POST",
        body: JSON.stringify({
          endpoint: "http://insecure.example/1",
          keys: { p256dh: "p", auth: "a" },
        }),
      }),
    );
    expect(badRes.status).toBe(400);

    mockSaveSub.mockResolvedValue(undefined);
    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "POST",
        body: JSON.stringify({
          endpoint: "https://fcm.googleapis.com/fcm/send/abc",
          keys: { p256dh: "p256-key", auth: "auth-key" },
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    expect(mockSaveSub).toHaveBeenCalledWith("u-emp-1", {
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      keys: { p256dh: "p256-key", auth: "auth-key" },
    });
  });

  it("deletes subscription on DELETE", async () => {
    mockRemoveSub.mockResolvedValue(1);
    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "DELETE",
        body: JSON.stringify({
          endpoint: "https://fcm.googleapis.com/fcm/send/abc",
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, removed: 1 });
    expect(mockRemoveSub).toHaveBeenCalledWith(
      "u-emp-1",
      "https://fcm.googleapis.com/fcm/send/abc",
    );
  });
});
