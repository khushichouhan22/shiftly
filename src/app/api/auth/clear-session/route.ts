import { NextResponse, type NextRequest } from "next/server";
import { auth, signOut } from "@/server/auth";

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

async function readSession() {
  try {
    return await auth();
  } catch {
    return null;
  }
}

async function isSessionStaleOrMissing(): Promise<boolean> {
  const session = await readSession();

  if (!session?.user?.id || !session.user.role) {
    return true;
  }

  if (process.env.DATA_SOURCE !== "real") {
    return false;
  }

  try {
    const { db } = await import("@/server/db");
    const dbUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: { role: true },
    });
    return !dbUser || dbUser.role !== session.user.role;
  } catch {
    // Do not clear a valid session cookie if the DB check itself fails.
    return false;
  }
}

/** Clears stale or unusable NextAuth session cookies and redirects to /login; valid sessions redirect to /. */
export async function GET(req: NextRequest) {
  const shouldClear = await isSessionStaleOrMissing();

  if (!shouldClear) {
    const response = NextResponse.redirect(new URL("/", req.url));
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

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
