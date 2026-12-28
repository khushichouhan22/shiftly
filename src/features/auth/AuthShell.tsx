import type { ReactNode } from "react";
import { Rise, Stagger, Wordmark, ThemeColor, cn } from "@/components/ui";

export type AuthShellProps = {
  children: ReactNode;
  /** Optional left-hand showcase shown above the form on phones and beside it on desktop. */
  aside?: ReactNode;
  /** Desktop classes for the left-hand panel (use `lg:` prefixes so phones stay unchanged). */
  asideClassName?: string;
  /** Desktop classes for the right-hand form column (use `lg:` prefixes so phones stay unchanged). */
  contentClassName?: string;
};

/**
 * Cream page with a centred, max 440px column on phones and tablets, expanding to a centred
 * two-column layout at `lg+` when `aside` is provided.
 */
export function AuthShell({
  children,
  aside,
  asideClassName,
  contentClassName,
}: AuthShellProps) {
  return (
    <main className="min-h-dvh bg-cream">
      <ThemeColor color="cream" />
      <Stagger
        className={cn(
          "mx-auto flex min-h-dvh max-w-[440px] flex-col px-gutter pt-5 pb-8",
          Boolean(aside) && "lg:max-w-[1080px] lg:px-8 lg:py-8",
        )}
        gap={0.07}
      >
        <Rise className={cn("flex justify-center", Boolean(aside) && "lg:justify-start")}>
          <Wordmark sizeClass="text-[22px] lg:text-[26px]" />
        </Rise>
        {aside ? (
          <div className="contents lg:my-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-center lg:gap-10 xl:gap-14">
            <div
              className={cn(
                "contents lg:flex lg:flex-col lg:items-center lg:justify-center",
                asideClassName,
              )}
            >
              {aside}
            </div>
            <div
              className={cn(
                "contents lg:flex lg:w-full lg:flex-col lg:justify-center",
                contentClassName,
              )}
            >
              {children}
            </div>
          </div>
        ) : (
          children
        )}
      </Stagger>
    </main>
  );
}
