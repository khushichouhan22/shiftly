import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Role } from "@/generated/prisma/client";

vi.mock("next-auth", () => ({
  default: () => ({
    auth: (handler: unknown) => handler,
  }),
}));

vi.mock("@/server/auth/auth.config", () => ({
  authConfig: {},
}));

import { handleProxyRequest } from "./proxy";

function makeReq(
  path: string,
  options?: { role?: Role; cookies?: Record<string, string> },
) {
  const req = new NextRequest(`http://localhost:3000${path}`, {
    headers: options?.cookies
      ? {
          cookie: Object.entries(options.cookies)
            .map(([k, v]) => `${k}=${v}`)
            .join("; "),
        }
      : undefined,
  });
  const augmented = req as Parameters<typeof handleProxyRequest>[0];
  augmented.auth = options?.role
    ? ({
        user: {
          id: "u-1",
          name: "Test",
          email: "t@shiftly.demo",
          role: options.role,
          teamId: null,
          avatarKey: "buddy-1",
        },
        expires: new Date(Date.now() + 60_000).toISOString(),
      } as typeof augmented.auth)
    : null;
  return augmented;
}

describe("proxy routing rules", () => {
  it("redirects ADMIN visiting / to /admin", () => {
    const res = handleProxyRequest(makeReq("/", { role: Role.ADMIN }));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/admin");
  });

  it("redirects MANAGER visiting / to /manager", () => {
    const res = handleProxyRequest(makeReq("/", { role: Role.MANAGER }));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/manager");
  });

  it("allows EMPLOYEE visiting /", () => {
    const res = handleProxyRequest(makeReq("/", { role: Role.EMPLOYEE }));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("allows ADMIN on /admin and /manager, blocks EMPLOYEE and MANAGER from /admin", () => {
    expect(handleProxyRequest(makeReq("/admin", { role: Role.ADMIN })).status).toBe(200);
    expect(handleProxyRequest(makeReq("/admin/users", { role: Role.ADMIN })).status).toBe(200);
    expect(handleProxyRequest(makeReq("/manager", { role: Role.ADMIN })).status).toBe(200);

    const mgrOnAdmin = handleProxyRequest(makeReq("/admin", { role: Role.MANAGER }));
    expect(mgrOnAdmin.status).toBe(307);
    expect(mgrOnAdmin.headers.get("location")).toBe("http://localhost:3000/");

    const empOnAdmin = handleProxyRequest(makeReq("/admin/badges", { role: Role.EMPLOYEE }));
    expect(empOnAdmin.status).toBe(307);
    expect(empOnAdmin.headers.get("location")).toBe("http://localhost:3000/");
  });

  it("never redirects /api/auth/clear-session even when a session cookie/JWT is present (prevents loop)", () => {
    const res = handleProxyRequest(
      makeReq("/api/auth/clear-session", { role: Role.ADMIN }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("lets /api/cron/* and /api/push/* pass through to their route handlers", () => {
    const cronRes = handleProxyRequest(makeReq("/api/cron/push-reminders"));
    expect(cronRes.status).toBe(200);
    expect(cronRes.headers.get("location")).toBeNull();

    const pushRes = handleProxyRequest(makeReq("/api/push/subscribe"));
    expect(pushRes.status).toBe(200);
    expect(pushRes.headers.get("location")).toBeNull();
  });

  it("redirects logged-in user on /login to / and lets logged-out user view /login", () => {
    const loggedIn = handleProxyRequest(makeReq("/login", { role: Role.ADMIN }));
    expect(loggedIn.status).toBe(307);
    expect(loggedIn.headers.get("location")).toBe("http://localhost:3000/");

    const loggedOut = handleProxyRequest(makeReq("/login"));
    expect(loggedOut.status).toBe(200);
  });
});
