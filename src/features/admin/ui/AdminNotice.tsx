import type { ReactNode } from "react";
import { cn } from "@/components/ui";

export type AdminNoticeTone = "error" | "success" | "info";

export interface AdminNoticeProps {
  tone: AdminNoticeTone;
  title?: string;
  message?: string;
  children?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const TONE_CLASS: Record<AdminNoticeTone, string> = {
  error: "bg-peach border-2 border-red text-ink",
  success: "bg-lime text-ink",
  info: "bg-sky text-ink",
};

/** Inline status or error notice for admin forms and panels. */
export function AdminNotice({
  tone,
  title,
  message,
  children,
  onDismiss,
  className,
}: AdminNoticeProps) {
  const content = children ?? message;
  if (!content && !title) return null;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-bold",
        TONE_CLASS[tone],
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        {title && <p className="font-extrabold">{title}</p>}
        {content && (
          <div className={cn(title ? "mt-0.5 font-semibold" : undefined)}>
            {content}
          </div>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="inline-flex size-7 flex-none items-center justify-center rounded-pill text-ink transition-colors hover:bg-paper/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}
