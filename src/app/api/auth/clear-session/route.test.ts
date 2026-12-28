import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { mockSignOut } = vi.hoisted(() => ({
  mockSignOut: vi.fn(),
}));

vi.mock("@/server/auth", () => ({
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

import { GET } from "./route";

describe("GET /api/auth/clear-session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue({ cookies: [] });
  });

  it("calls signOut({ redirect: false }), expires session cookies, and redirects to /login", async () => {
    const req = new NextRequest("http://localhost:3000/api/auth/clear-session", {
      headers: {
        cookie:
          "authjs.session-token=stale-jwt; authjs.session-token.0=chunk0; seen_intro=1",
      },
    });

    const res = await GET(req);

    expect(mockSignOut).toHaveBeenCalledWith({ redirect: false });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
    expect(res.headers.get("cache-control")).toBe("no-store");

    const setCookies = res.headers.getSetCookie();
    expect(setCookies.some((c) => c.startsWith("authjs.session-token=;") && c.includes("Max-Age=0"))).toBe(true);
    expect(setCookies.some((c) => c.startsWith("__Secure-authjs.session-token=;") && c.includes("Max-Age=0"))).toBe(true);
    expect(setCookies.some((c) => c.startsWith("authjs.session-token.0=;") && c.includes("Max-Age=0"))).toBe(true);
    // Non-session cookies such as seen_intro should not be deleted
    expect(setCookies.some((c) => c.startsWith("seen_intro="))).toBe(false);
  });

  it("still clears cookies and redirects to /login even if signOut rejects", async () => {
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
    expect(setCookies.some((c) => c.startsWith("__Secure-authjs.session-token=;"))).toBe(true);
  });
});
