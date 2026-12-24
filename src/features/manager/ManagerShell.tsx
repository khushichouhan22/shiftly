"use client";

import type { ReactNode } from "react";

export type ManagerNavKey = "dashboard" | "assignments";

export interface ManagerShellProps {
  /** null while on a page that is neither (none is highlighted). Member pages count as "dashboard". */
  active: ManagerNavKey | null;
  /** Kept in every sidebar link as ?team=. */
  teamId: string | null;
  viewer: { readonly name: string; readonly avatarKey: string; readonly role: "manager" | "admin" };
  /** Server-rendered logout form. */
  logout: ReactNode;
  children: ReactNode;
}

/** TODO(worker B) */
export function ManagerShell({ children }: ManagerShellProps) {
  return <div>{children}</div>;
}
