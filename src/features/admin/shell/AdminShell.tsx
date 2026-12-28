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
import {
  ADMIN_MANAGER_LINKS,
  ADMIN_NAV_ITEMS,
  type AdminNavKey,
} from "./nav";

export type { AdminNavKey } from "./nav";

export interface AdminShellProps {
  active: AdminNavKey | null;
  viewer: {
    readonly name: string;
    readonly avatarKey: string;
  };
  /** Server-rendered logout form. */
  logout: ReactNode;
  children: ReactNode;
}

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink";

function NavIcon({ itemKey, active }: { itemKey: AdminNavKey; active: boolean }) {
  const className = cn("flex-none", active ? "text-lime" : "text-ink-soft");
  switch (itemKey) {
    case "overview":
      return (
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <rect x="3" y="3" width="7" height="9" rx="2" />
          <rect x="14" y="3" width="7" height="5" rx="2" />
          <rect x="14" y="12" width="7" height="9" rx="2" />
          <rect x="3" y="16" width="7" height="5" rx="2" />
        </svg>
      );
    case "users":
      return (
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "teams":
      return (
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      );
    case "scenarios":
      return (
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      );
    case "categories":
      return (
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M12 2 2 7l10 5 10-5-10-5Z" />
          <path d="m2 17 10 5 10-5" />
          <path d="m2 12 10 5 10-5" />
        </svg>
      );
    case "badges":
      return (
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <circle cx="12" cy="8" r="6" />
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
        </svg>
      );
  }
}

/** Desktop shell for the Shiftly Admin panel. */
export function AdminShell({
  active,
  viewer,
  logout,
  children,
}: AdminShellProps) {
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
            The admin panel is built for wider screens so directory tables and scenario editors stay easy to use.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3">
            <Link
              href="/training"
              className={cn(
                "inline-flex min-h-11 w-full items-center justify-center rounded-pill bg-ink px-6 text-sm font-extrabold text-cream transition-transform duration-300 ease-spring active:scale-95",
                FOCUS,
              )}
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
          href="#admin-content"
          className={cn(
            "sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-pill focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-extrabold focus:text-cream",
            FOCUS,
          )}
        >
          Skip to content
        </a>

        <aside
          aria-label="Admin sidebar"
          className="fixed inset-y-0 left-0 z-20 flex w-[248px] flex-col justify-between overflow-y-auto border-r border-muted bg-paper px-5 py-6"
        >
          <div>
            <div className="px-2">
              <Link
                href="/admin"
                className={cn("inline-flex rounded-xl", FOCUS)}
              >
                <Wordmark />
              </Link>
              <p className="mt-1 text-xs font-bold tracking-[0.06em] text-ink-soft uppercase">
                Admin panel
              </p>
            </div>

            <nav aria-label="Admin navigation" className="mt-7 flex flex-col gap-1.5">
              {ADMIN_NAV_ITEMS.map((item) => {
                const isActive = active === item.key;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-pill px-4 text-sm font-extrabold transition-colors",
                      FOCUS,
                      isActive
                        ? "bg-ink text-cream"
                        : "text-ink hover:bg-cream",
                    )}
                  >
                    <NavIcon itemKey={item.key} active={isActive} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-6 border-t border-muted pt-4">
              <p className="px-4 text-[11px] font-extrabold tracking-[0.06em] text-ink-soft uppercase">
                Manager tools
              </p>
              <nav aria-label="Manager tools" className="mt-2 flex flex-col gap-1">
                {ADMIN_MANAGER_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "flex min-h-10 items-center justify-between rounded-pill px-4 text-sm font-bold text-ink transition-colors hover:bg-cream",
                      FOCUS,
                    )}
                  >
                    <span>{link.label}</span>
                    <span aria-hidden="true" className="text-ink-soft">
                      &rarr;
                    </span>
                  </Link>
                ))}
              </nav>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-muted pt-4">
            <Link
              href="/training"
              className={cn(
                "flex min-h-10 items-center justify-between rounded-pill bg-cream px-4 text-sm font-bold text-ink transition-colors hover:bg-lime",
                FOCUS,
              )}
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
                <p className="text-xs font-semibold text-ink-soft">Admin</p>
              </div>
            </div>

            {logout}
          </div>
        </aside>

        <div id="admin-content" className="min-w-0 flex-1 p-8 lg:ml-[248px]">
          {children}
        </div>
      </div>
    </div>
  );
}
