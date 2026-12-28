import "server-only";

import { Role } from "@/generated/prisma/client";
import { requireRole, type Viewer } from "@/server/auth/session";

/**
 * Standard return shape for every admin server action.
 * Pass a type parameter `T` when the action returns a payload (`data`),
 * or omit it for simple mutations (`{ ok: true, id?: string }`).
 */
export type AdminActionResult<T = undefined> =
  | (T extends undefined
      ? { readonly ok: true; readonly id?: string }
      : { readonly ok: true; readonly data: T })
  | {
      readonly ok: false;
      readonly error: string;
      readonly fieldErrors?: Record<string, string>;
    };

/**
 * Ensures the current viewer is authenticated and holds `Role.ADMIN`.
 * Redirects unauthenticated users to `/login` and non-admins to `/`.
 * Keep outside `try/catch` in server actions so Next.js redirects propagate.
 */
export async function requireAdmin(): Promise<Viewer> {
  return requireRole(Role.ADMIN);
}
