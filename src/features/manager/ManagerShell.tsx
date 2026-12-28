"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  Avatar,
  BracketHeadline,
  Card,
  ThemeColor,
  Wordmark,
  cn,
} from "@/components/ui";
import { managerHref } from "./shell/nav";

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

function DashboardIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("flex-none", active ? "text-lime" : "text-ink-soft")}
    >
      <rect x="3" y="3" width="7" height="9" rx="2" />
      <rect x="14" y="3" width="7" height="5" rx="2" />
      <rect x="14" y="12" width="7" height="9" rx="2" />
      <rect x="3" y="16" width="7" height="5" rx="2" />
    </svg>
  );
}

function AssignmentsIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("flex-none", active ? "text-lime" : "text-ink-soft")}
    >
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="1.5" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  );
}

/** Desktop shell for the Shiftly Manager / Admin panel. */
export function ManagerShell({
  active,
  teamId,
  viewer,
  logout,
  children,
}: ManagerShellProps) {
  const panelLabel = viewer.role === "admin" ? "Admin view" : "Manager panel";
  const roleLabel = viewer.role === "admin" ? "Admin" : "Manager";

  const navItems: readonly {
    key: ManagerNavKey;
    label: string;
    href: string;
    renderIcon: (isActive: boolean) => ReactNode;
  }[] = [
    {
      key: "dashboard",
      label: "Dashboard",
      href: managerHref("/manager", teamId),
      renderIcon: (isActive) => <DashboardIcon active={isActive} />,
    },
    {
      key: "assignments",
      label: "Assignments",
      href: managerHref("/manager/assignments", teamId),
      renderIcon: (isActive) => <AssignmentsIcon active={isActive} />,
    },
  ];

  return (
    <div className="min-h-dvh bg-cream text-ink">
      <ThemeColor color="cream" />

      {/* Below lg: desktop-only prompt */}
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10 lg:hidden">
        <Card tone="paper" padding="lg" className="w-full max-w-md rounded-card text-center">
          <div className="flex justify-center">
            <Wordmark />
          </div>
          <BracketHeadline size="h1" className="mt-5">
            {"Open this on a [desktop]"}
          </BracketHeadline>
          <p className="mt-3 text-sm font-medium text-ink-soft">
            The manager panel is built for wider screens so team tables and charts stay easy to read.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3">
            <Link
              href="/training"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-pill bg-ink px-6 text-sm font-extrabold text-cream transition-transform duration-300 ease-spring active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              Go to the practice app
            </Link>
            <div className="w-full">{logout}</div>
          </div>
        </Card>
      </div>

      {/* Desktop shell */}
      <div className="hidden min-h-dvh lg:flex">
        <a
          href="#manager-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-pill focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-extrabold focus:text-cream focus:outline-2 focus:outline-offset-2 focus:outline-lav-ink"
        >
          Skip to content
        </a>

        <aside
          aria-label="Manager sidebar"
          className="fixed inset-y-0 left-0 z-20 flex w-[248px] flex-col justify-between border-r border-muted bg-paper px-5 py-6"
        >
          <div>
            <div className="px-2">
              <Link
                href={managerHref("/manager", teamId)}
                className="inline-flex rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
              >
                <Wordmark />
              </Link>
              <p className="mt-1 text-xs font-bold tracking-[0.06em] text-ink-soft uppercase">
                {panelLabel}
              </p>
            </div>

            <nav aria-label="Manager navigation" className="mt-7 flex flex-col gap-1.5">
              {navItems.map((item) => {
                const isActive = active === item.key;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-pill px-4 text-sm font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                      isActive
                        ? "bg-ink text-cream"
                        : "text-ink hover:bg-cream",
                    )}
                  >
                    {item.renderIcon(isActive)}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-3 border-t border-muted pt-4">
            {viewer.role === "admin" && (
              <Link
                href="/admin"
                className="flex min-h-10 items-center justify-between rounded-pill bg-lav/45 px-4 text-sm font-extrabold text-ink transition-colors hover:bg-lav focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
              >
                <span className="inline-flex items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    width={16}
                    height={16}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M19 12H5" />
                    <path d="m12 19-7-7 7-7" />
                  </svg>
                  <span>Admin panel</span>
                </span>
              </Link>
            )}

            <Link
              href="/training"
              className="flex min-h-10 items-center justify-between rounded-pill bg-cream px-4 text-sm font-bold text-ink transition-colors hover:bg-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              <span>Practice app</span>
              <svg
                viewBox="0 0 24 24"
                width={16}
                height={16}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </Link>

            <div className="flex items-center gap-3 rounded-2xl bg-cream px-3 py-2.5">
              <Avatar name={viewer.name} avatarKey={viewer.avatarKey} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-ink">
                  {viewer.name}
                </p>
                <p className="text-xs font-semibold text-ink-soft">
                  {roleLabel}
                </p>
              </div>
            </div>

            {logout}
          </div>
        </aside>

        <div id="manager-content" className="min-w-0 flex-1 p-8 lg:ml-[248px]">
          {children}
        </div>
      </div>
    </div>
  );
}
