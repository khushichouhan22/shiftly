export type AdminNavKey =
  | "overview"
  | "users"
  | "teams"
  | "scenarios"
  | "categories"
  | "badges";

export interface AdminNavItem {
  readonly key: AdminNavKey;
  readonly label: string;
  readonly href: string;
}

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { key: "overview", label: "Overview", href: "/admin" },
  { key: "users", label: "Users", href: "/admin/users" },
  { key: "teams", label: "Teams", href: "/admin/teams" },
  { key: "scenarios", label: "Scenarios", href: "/admin/scenarios" },
  { key: "categories", label: "Categories", href: "/admin/categories" },
  { key: "badges", label: "Badges", href: "/admin/badges" },
];

export const ADMIN_MANAGER_LINKS: readonly {
  readonly label: string;
  readonly href: string;
}[] = [
  { label: "Team dashboards", href: "/manager" },
  { label: "Assignments", href: "/manager/assignments" },
];

/** Resolve which sidebar nav item corresponds to the current pathname. */
export function resolveAdminNav(pathname: string): AdminNavKey | null {
  if (pathname === "/admin") {
    return "overview";
  }
  if (pathname === "/admin/users" || pathname.startsWith("/admin/users/")) {
    return "users";
  }
  if (pathname === "/admin/teams" || pathname.startsWith("/admin/teams/")) {
    return "teams";
  }
  if (pathname === "/admin/scenarios" || pathname.startsWith("/admin/scenarios/")) {
    return "scenarios";
  }
  if (pathname === "/admin/categories" || pathname.startsWith("/admin/categories/")) {
    return "categories";
  }
  if (pathname === "/admin/badges" || pathname.startsWith("/admin/badges/")) {
    return "badges";
  }
  return null;
}
