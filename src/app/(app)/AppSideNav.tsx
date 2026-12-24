"use client";

import { usePathname } from "next/navigation";
import { SideNav, type SideNavProps } from "@/components/ui";
import { pathnameToTab } from "./AppTabBar";

const HREFS: SideNavProps["hrefs"] = {
  home: "/",
  training: "/training",
  habits: "/habits",
  leaderboard: "/leaderboard",
  profile: "/profile",
};

/** Picks the active item from the URL. */
export function AppSideNav(props: Omit<SideNavProps, "active" | "hrefs">) {
  return <SideNav {...props} active={pathnameToTab(usePathname() || "/")} hrefs={HREFS} />;
}
