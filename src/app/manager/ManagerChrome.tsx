"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { ManagerShell, type ManagerShellProps } from "@/features/manager";
import { resolveManagerNav } from "@/features/manager/shell/nav";

export interface ManagerChromeProps {
  viewer: ManagerShellProps["viewer"];
  logout: ReactNode;
  children: ReactNode;
}

export function ManagerChrome({ viewer, logout, children }: ManagerChromeProps) {
  const pathname = usePathname() ?? "/manager";
  const searchParams = useSearchParams();
  const teamId = searchParams.get("team");
  const active = resolveManagerNav(pathname);

  return (
    <ManagerShell
      active={active}
      teamId={teamId}
      viewer={viewer}
      logout={logout}
    >
      {children}
    </ManagerShell>
  );
}
