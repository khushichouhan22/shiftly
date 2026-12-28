import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Role } from "@/generated/prisma/client";

const { mockAuth, mockSignOut, mockFindUnique } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockSignOut: vi.fn(),
  mockFindUnique: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  auth: () => mockAuth(),
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

vi.mock("@/server/db", () => ({
  db: {
    user: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

import { GET } from "./route";

describe("GET /api/auth/clear-session", () => {
  const prevDataSource = process.env.DATA_SOURCE;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATA_SOURCE = "mock";
    mockSignOut.mockResolvedValue({ cookies: [] });
  });

  afterEach(() => {
    process.env.DATA_SOURCE = prevDataSource;
  });

  it("clears session cookies and redirects to /login when there is no usable session", async () => {
    mockAuth.mockResolvedValue(null);
    const req = new NextRequest("http://localhost:3000/api/auth/clear-session", {
      headers: {
        cookie:
          "authjs.session-token=unusable-jwt; authjs.session-token.0=chunk0; seen_intro=1",
      },
    });

    const res = await GET(req);

    expect(mockSignOut).toHaveBeenCalledWith({ redirect: false });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
    expect(res.headers.get("cache-control")).toBe("no-store");

    const setCookies = res.headers.getSetCookie();
    expect(
      setCookies.some(
        (c) => c.startsWith("authjs.session-token=;") && c.includes("Max-Age=0"),
      ),
    ).toBe(true);
    expect(
      setCookies.some(
        (c) =>
          c.startsWith("__Secure-authjs.session-token=;") &&
          c.includes("Max-Age=0"),
      ),
    ).toBe(true);
    expect(
      setCookies.some(
        (c) =>
          c.startsWith("authjs.session-token.0=;") && c.includes("Max-Age=0"),
      ),
    ).toBe(true);
    // Non-session cookies such as seen_intro should not be deleted
    expect(setCookies.some((c) => c.startsWith("seen_intro="))).toBe(false);
  });

  it("still clears cookies and redirects to /login when auth throws or signOut rejects", async () => {
    mockAuth.mockRejectedValueOnce(new Error("InvalidToken"));
    mockSignOut.mockRejectedValueOnce(new Error("MissingSecret"));
    const req = new NextRequest("https://shiftly.app/api/auth/clear-session", {
      headers: {
        cookie: "__Secure-authjs.session-token=stale-jwt",
      },
    });

    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://shiftly.app/login");
    const setCookies = res.headers.getSetCookie();
    expect(
      setCookies.some((c) => c.startsWith("__Secure-authjs.session-token=;")),
    ).toBe(true);
  });

  it("redirects to / without touching cookies when a usable session exists in mock mode", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: "user-admin",
        role: Role.ADMIN,
      },
    });
    const req = new NextRequest("https://shiftly.app/api/auth/clear-session", {
      headers: {
        cookie: "__Secure-authjs.session-token=valid-jwt; seen_intro=1",
      },
    });

    const res = await GET(req);

    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockFindUnique).not.toHaveBeenCalled();
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://shiftly.app/");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it("redirects to / without touching cookies in real mode when DB user exists and role matches", async () => {
    process.env.DATA_SOURCE = "real";
    mockAuth.mockResolvedValue({
      user: {
        id: "user-mgr",
        role: Role.MANAGER,
      },
    });
    mockFindUnique.mockResolvedValue({ role: Role.MANAGER });

    const req = new NextRequest("http://localhost:3000/api/auth/clear-session", {
      headers: {
        cookie: "authjs.session-token=valid-jwt",
      },
    });

    const res = await GET(req);

    expect(mockFindUnique).toHaveBeenCalledWith({
      where: { id: "user-mgr" },
      select: { role: true },
    });
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/");
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it("clears cookies and redirects to /login in real mode when user is missing from DB", async () => {
    process.env.DATA_SOURCE = "real";
    mockAuth.mockResolvedValue({
      user: {
        id: "user-deleted",
        role: Role.ADMIN,
      },
    });
    mockFindUnique.mockResolvedValue(null);

    const req = new NextRequest("http://localhost:3000/api/auth/clear-session", {
      headers: {
        cookie: "authjs.session-token=stale-jwt",
      },
    });

    const res = await GET(req);

    expect(mockSignOut).toHaveBeenCalledWith({ redirect: false });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
    expect(
      res.headers
        .getSetCookie()
        .some((c) => c.startsWith("authjs.session-token=;")),
    ).toBe(true);
  });

  it("clears cookies and redirects to /login in real mode when DB role differs from token role", async () => {
    process.env.DATA_SOURCE = "real";
    mockAuth.mockResolvedValue({
      user: {
        id: "user-demoted",
        role: Role.ADMIN,
      },
    });
    mockFindUnique.mockResolvedValue({ role: Role.EMPLOYEE });

    const req = new NextRequest("http://localhost:3000/api/auth/clear-session", {
      headers: {
        cookie: "authjs.session-token=stale-jwt",
      },
    });

    const res = await GET(req);

    expect(mockSignOut).toHaveBeenCalledWith({ redirect: false });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
    expect(
      res.headers
        .getSetCookie()
        .some((c) => c.startsWith("authjs.session-token=;")),
    ).toBe(true);
  });
});
