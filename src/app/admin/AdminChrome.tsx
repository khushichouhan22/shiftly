"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  AdminShell,
  resolveAdminNav,
  type AdminShellProps,
} from "@/features/admin";

export interface AdminChromeProps {
  viewer: AdminShellProps["viewer"];
  logout: ReactNode;
  children: ReactNode;
}

export function AdminChrome({ viewer, logout, children }: AdminChromeProps) {
  const pathname = usePathname() ?? "/admin";
  const active = resolveAdminNav(pathname);

  return (
    <AdminShell active={active} viewer={viewer} logout={logout}>
      {children}
    </AdminShell>
  );
}
