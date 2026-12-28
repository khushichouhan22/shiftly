import Link from "next/link";
import type { ReactNode } from "react";
import { BracketHeadline, cn } from "@/components/ui";

export interface AdminBreadcrumb {
  readonly label: string;
  readonly href?: string;
}

export interface AdminPageHeaderProps {
  /** Supports `[word]` highlight brackets via BracketHeadline. */
  title: string;
  subtitle?: string;
  breadcrumbs?: readonly AdminBreadcrumb[];
  actions?: ReactNode;
  className?: string;
}

/** Standard desktop page header for every /admin screen. */
export function AdminPageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
  className,
}: AdminPageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-wrap items-end justify-between gap-4",
        className,
      )}
    >
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink-soft">
            {breadcrumbs.map((crumb, index) => (
              <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1.5">
                {index > 0 && <span aria-hidden="true">/</span>}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="rounded-md underline-offset-2 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-ink">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <BracketHeadline size="h1">{title}</BracketHeadline>
        {subtitle && (
          <p className="mt-2 text-sm font-semibold text-ink-soft">{subtitle}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}
