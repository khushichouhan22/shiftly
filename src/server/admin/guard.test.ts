import { beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";
import type { Viewer } from "@/server/auth/session";

const { mockRequireRole } = vi.hoisted(() => ({
  mockRequireRole: vi.fn<(...roles: Role[]) => Promise<Viewer>>(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/server/auth/session", () => ({
  requireRole: (...roles: Role[]) => mockRequireRole(...roles),
}));

import { requireAdmin, type AdminActionResult } from "./guard";

describe("admin guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requireAdmin delegates to requireRole(Role.ADMIN) and returns the admin viewer", async () => {
    const adminViewer: Viewer = {
      id: "user-admin",
      name: "Aditya Rao",
      role: Role.ADMIN,
      teamId: null,
      avatarKey: "buddy-1",
    };
    mockRequireRole.mockResolvedValue(adminViewer);

    const viewer = await requireAdmin();
    expect(mockRequireRole).toHaveBeenCalledWith(Role.ADMIN);
    expect(viewer).toEqual(adminViewer);
  });

  it("propagates redirects from requireRole", async () => {
    mockRequireRole.mockRejectedValueOnce(new Error("NEXT_REDIRECT:/"));
    await expect(requireAdmin()).rejects.toThrow("NEXT_REDIRECT:/");
  });

  it("supports AdminActionResult with and without payload", () => {
    const okVoid: AdminActionResult = { ok: true, id: "x-1" };
    const okData: AdminActionResult<{ count: number }> = { ok: true, data: { count: 3 } };
    const err: AdminActionResult = {
      ok: false,
      error: "Validation failed",
      fieldErrors: { name: "Required" },
    };

    expect(okVoid.ok).toBe(true);
    expect(okData.ok).toBe(true);
    expect(err.ok).toBe(false);
  });
});
