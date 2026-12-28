"use client";

import { useId, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "@/components/ui";
import { ADMIN_CONTROL_BASE, AdminFieldChrome, fieldDescribedBy } from "./fieldChrome";

export type AdminTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
  hint?: ReactNode;
  wrapperClassName?: string;
};

/** Labelled desktop textarea matching AdminTextInput styling and accessibility. */
export function AdminTextarea({
  label,
  error,
  hint,
  id,
  rows = 3,
  className,
  wrapperClassName,
  ...rest
}: AdminTextareaProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;

  return (
    <AdminFieldChrome
      id={textareaId}
      label={label}
      error={error}
      hint={hint}
      wrapperClassName={wrapperClassName}
    >
      <textarea
        id={textareaId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={fieldDescribedBy(textareaId, error, hint)}
        className={cn(
          ADMIN_CONTROL_BASE,
          "min-h-24 py-2.5",
          error ? "border-red" : "border-muted",
          className,
        )}
        {...rest}
      />
    </AdminFieldChrome>
  );
}
