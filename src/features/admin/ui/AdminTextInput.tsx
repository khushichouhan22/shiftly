"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/components/ui";
import { ADMIN_CONTROL_BASE, AdminFieldChrome, fieldDescribedBy } from "./fieldChrome";

export type AdminTextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  label: string;
  error?: string;
  hint?: ReactNode;
  trailing?: ReactNode;
  wrapperClassName?: string;
};

/** Labelled desktop text input with inline validation and hint support. */
export function AdminTextInput({
  label,
  error,
  hint,
  trailing,
  id,
  className,
  wrapperClassName,
  ...rest
}: AdminTextInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <AdminFieldChrome
      id={inputId}
      label={label}
      error={error}
      hint={hint}
      wrapperClassName={wrapperClassName}
    >
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescribedBy(inputId, error, hint)}
          className={cn(
            ADMIN_CONTROL_BASE,
            "h-11",
            error ? "border-red" : "border-muted",
            trailing ? "pr-12" : null,
            className,
          )}
          {...rest}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-2 flex items-center">
            {trailing}
          </div>
        )}
      </div>
    </AdminFieldChrome>
  );
}
