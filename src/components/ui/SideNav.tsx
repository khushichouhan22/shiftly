import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "./Avatar";
import { cn } from "./cn";
import { Shimmer } from "./Shimmer";
import { TABS, TAB_ICONS, type TabKey } from "./TabBar";
import { Wordmark } from "./Wordmark";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink";

const ASIDE =
  "fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col justify-between overflow-y-auto border-r border-muted bg-paper px-5 py-6 lg:flex";

export interface SideNavProps {
  active: TabKey;
  hrefs: Record<TabKey, string>;
  viewer: { readonly name: string; readonly avatarKey: string; readonly subtitle: string };
  /** Managers and admins get a way back to their panel. */
  managerHref?: string;
  /** Server-rendered logout form. */
  logout: ReactNode;
}

/** Desktop navigation of the employee app (lg and up). Phones and tablets use `TabBar`. */
export function SideNav({ active, hrefs, viewer, managerHref, logout }: SideNavProps) {
  return (
    <aside aria-label="App sidebar" className={ASIDE}>
      <div>
        <Link href={hrefs.home} aria-label="shiftly home" className={cn("inline-flex rounded-xl px-2", FOCUS)}>
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="mt-7 flex flex-col gap-1.5">
          {TABS.map(({ key, label }) => {
            const isActive = key === active;
            return (
              <Link
                key={key}
                href={hrefs[key]}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-pill px-4 text-sm font-extrabold transition-colors",
                  FOCUS,
                  isActive ? "bg-ink text-cream" : "text-ink hover:bg-cream",
                )}
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  focusable="false"
                  className={cn(
                    "size-[19px] flex-none fill-none stroke-current stroke-[2.2] [stroke-linecap:round] [stroke-linejoin:round]",
                    isActive ? "text-lime" : "text-ink-soft",
                  )}
                >
                  {TAB_ICONS[key]}
                </svg>
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 flex flex-col gap-3 border-t border-muted pt-4">
        {managerHref && (
          <Link
            href={managerHref}
            className={cn(
              "flex min-h-10 items-center justify-between rounded-pill bg-cream px-4 text-sm font-bold text-ink transition-colors hover:bg-lime",
              FOCUS,
            )}
          >
            Manager panel <span aria-hidden="true">&rarr;</span>
          </Link>
        )}
        <Link
          href={hrefs.profile}
          className={cn(
            "flex items-center gap-3 rounded-2xl bg-cream px-3 py-2.5 transition-colors hover:bg-muted",
            FOCUS,
          )}
        >
          <Avatar name={viewer.name} avatarKey={viewer.avatarKey} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-extrabold">{viewer.name}</span>
            <span className="block truncate text-xs font-semibold text-ink-soft">{viewer.subtitle}</span>
          </span>
        </Link>
        {logout}
      </div>
    </aside>
  );
}

/** Same width as `SideNav`, so nothing jumps while the session loads. */
export function SideNavSkeleton() {
  return (
    <div aria-hidden="true" className={ASIDE}>
      <div>
        <Shimmer tone="lav" className="h-8 w-28 rounded-xl" />
        <div className="mt-7 flex flex-col gap-2">
          {TABS.map(({ key }) => (
            <Shimmer key={key} tone="paper" className="h-10 w-full rounded-pill" />
          ))}
        </div>
      </div>
      <Shimmer tone="paper" className="h-14 w-full rounded-2xl" />
    </div>
  );
}
