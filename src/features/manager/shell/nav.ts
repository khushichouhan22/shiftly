import type { ManagerNavKey } from "../ManagerShell";

/** Append ?team=<teamId> to a manager route when a team is selected. */
export function managerHref(path: string, teamId: string | null): string {
  if (!teamId) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}team=${encodeURIComponent(teamId)}`;
}

/** Resolve which sidebar nav item corresponds to the current pathname. */
export function resolveManagerNav(pathname: string): ManagerNavKey | null {
  if (pathname === "/manager" || pathname.startsWith("/manager/members")) {
    return "dashboard";
  }
  if (pathname.startsWith("/manager/assignments")) {
    return "assignments";
  }
  return null;
}
