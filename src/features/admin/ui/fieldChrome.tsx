import type { ReactNode } from "react";
import { ShakeText } from "@/components/ui";
import { cn } from "@/components/ui";

export const ADMIN_CONTROL_BASE =
  "w-full rounded-[14px] border-2 bg-paper px-3.5 text-sm font-semibold text-ink placeholder:font-medium placeholder:text-ink-soft/70 transition-colors duration-200 focus:outline-none focus-visible:border-lav-ink focus-visible:ring-4 focus-visible:ring-lav/60 disabled:cursor-not-allowed disabled:opacity-55";

export interface AdminFieldChromeProps {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  wrapperClassName?: string;
  children: ReactNode;
}

export function AdminFieldChrome({
  id,
  label,
  error,
  hint,
  wrapperClassName,
  children,
}: AdminFieldChromeProps) {
  return (
    <div className={cn("flex flex-col", wrapperClassName)}>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[13px] font-bold text-ink"
      >
        {label}
      </label>
      {children}
      {error ? (
        <ShakeText
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-[13px] font-bold text-red"
        >
          {error}
        </ShakeText>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs font-semibold text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function fieldDescribedBy(
  id: string,
  error?: string,
  hint?: ReactNode,
): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}
