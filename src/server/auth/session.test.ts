import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "@/generated/prisma/client";

const { mockAuth, mockRedirect, mockFindUnique, mockRegisterMockIdentity } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockRedirect: vi.fn((url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`);
    (err as Error & { url?: string }).url = url;
    throw err;
  }),
  mockFindUnique: vi.fn(),
  mockRegisterMockIdentity: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock("@/data/mock", () => ({
  registerMockIdentity: (...args: unknown[]) => mockRegisterMockIdentity(...args),
}));

vi.mock("./index", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/server/db", () => ({
  db: {
    user: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

import { getViewer, requireRole, requireViewer, STALE_SESSION_ROUTE } from "./session";

describe("auth session (getViewer / requireViewer / requireRole)", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATA_SOURCE = "mock";
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("returns null when there is no authenticated session", async () => {
    mockAuth.mockResolvedValue(null);
    await expect(getViewer()).resolves.toBeNull();
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("uses JWT role and teamId without hitting the DB when DATA_SOURCE !== real", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "user-admin",
        name: "Aditya Rao",
        role: Role.ADMIN,
        teamId: null,
        avatarKey: "buddy-1",
      },
    });

    const viewer = await getViewer();
    expect(viewer).toEqual({
      id: "user-admin",
      name: "Aditya Rao",
      role: Role.ADMIN,
      teamId: null,
      avatarKey: "buddy-1",
    });
    expect(mockFindUnique).not.toHaveBeenCalled();
    expect(mockRegisterMockIdentity).toHaveBeenCalledWith("user-admin", {
      name: "Aditya Rao",
      avatarKey: "buddy-1",
    });
  });

  it("reads fresh role and teamId from DB in real mode when role matches", async () => {
    process.env.DATA_SOURCE = "real";
    mockAuth.mockResolvedValue({
      user: {
        id: "user-mgr-1",
        name: "Aarav Sharma",
        role: Role.MANAGER,
        teamId: "team-old",
        avatarKey: "buddy-2",
      },
    });
    mockFindUnique.mockResolvedValue({
      role: Role.MANAGER,
      teamId: "team-new",
    });

    const viewer = await getViewer();
    expect(mockFindUnique).toHaveBeenCalledWith({
      where: { id: "user-mgr-1" },
      select: { role: true, teamId: true },
    });
    expect(viewer).toEqual({
      id: "user-mgr-1",
      name: "Aarav Sharma",
      role: Role.MANAGER,
      teamId: "team-new",
      avatarKey: "buddy-2",
    });
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects to clear-session route in real mode when user no longer exists in DB", async () => {
    process.env.DATA_SOURCE = "real";
    mockAuth.mockResolvedValue({
      user: {
        id: "user-deleted",
        name: "Deleted User",
        role: Role.ADMIN,
        teamId: null,
        avatarKey: "buddy-1",
      },
    });
    mockFindUnique.mockResolvedValue(null);

    await expect(getViewer()).rejects.toThrow(`NEXT_REDIRECT:${STALE_SESSION_ROUTE}`);
    expect(mockRedirect).toHaveBeenCalledWith(STALE_SESSION_ROUTE);
  });

  it("redirects to clear-session route in real mode when DB role differs from JWT role (e.g. demoted admin)", async () => {
    process.env.DATA_SOURCE = "real";
    mockAuth.mockResolvedValue({
      user: {
        id: "user-demoted",
        name: "Demoted Admin",
        role: Role.ADMIN,
        teamId: null,
        avatarKey: "buddy-1",
      },
    });
    mockFindUnique.mockResolvedValue({
      role: Role.EMPLOYEE,
      teamId: "team-support-a",
    });

    await expect(getViewer()).rejects.toThrow(`NEXT_REDIRECT:${STALE_SESSION_ROUTE}`);
    expect(mockRedirect).toHaveBeenCalledWith(STALE_SESSION_ROUTE);
  });

  it("requireViewer redirects to /login when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null);
    await expect(requireViewer()).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("requireRole redirects to / when viewer lacks required role", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "user-emp",
        name: "Aarohi",
        role: Role.EMPLOYEE,
        teamId: "team-a",
        avatarKey: "buddy-1",
      },
    });

    await expect(requireRole(Role.ADMIN)).rejects.toThrow("NEXT_REDIRECT:/");
  });
});
