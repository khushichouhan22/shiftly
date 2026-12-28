import { NextResponse, type NextRequest } from "next/server";
import { signOut } from "@/server/auth";

const SESSION_COOKIE_PREFIXES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
] as const;

function isSessionCookie(name: string): boolean {
  return SESSION_COOKIE_PREFIXES.some(
    (prefix) => name === prefix || name.startsWith(`${prefix}.`),
  );
}

interface SignOutCookie {
  name: string;
  value: string;
  options?: Record<string, unknown>;
}

/** Clears stale NextAuth session cookies and redirects back to /login. */
export async function GET(req: NextRequest) {
  let signOutCookies: SignOutCookie[] = [];
  try {
    const res = (await signOut({ redirect: false })) as
      | { cookies?: SignOutCookie[] }
      | undefined;
    signOutCookies = res?.cookies ?? [];
  } catch {
    // Still expire cookies directly below if Auth.js signOut throws.
  }

  const response = NextResponse.redirect(new URL("/login", req.url));
  response.headers.set("Cache-Control", "no-store");

  for (const cookie of signOutCookies) {
    response.cookies.set(cookie.name, cookie.value, cookie.options);
  }

  const toExpire = new Set<string>(SESSION_COOKIE_PREFIXES);
  for (const cookie of req.cookies.getAll()) {
    if (isSessionCookie(cookie.name)) {
      toExpire.add(cookie.name);
    }
  }

  for (const cookieName of toExpire) {
    response.cookies.set(cookieName, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: cookieName.startsWith("__Secure-"),
    });
  }

  return response;
}
