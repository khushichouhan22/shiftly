"use client";

import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "@/components/ui";
import { ADMIN_CONTROL_BASE, AdminFieldChrome, fieldDescribedBy } from "./fieldChrome";

export interface AdminSelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export type AdminSelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options?: readonly AdminSelectOption[];
  placeholder?: string;
  error?: string;
  hint?: ReactNode;
  wrapperClassName?: string;
};

/** Labelled select control supporting either an `options` array or `<option>`/`<optgroup>` children. */
export function AdminSelect({
  label,
  options,
  placeholder,
  error,
  hint,
  id,
  className,
  wrapperClassName,
  children,
  ...rest
}: AdminSelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <AdminFieldChrome
      id={selectId}
      label={label}
      error={error}
      hint={hint}
      wrapperClassName={wrapperClassName}
    >
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={fieldDescribedBy(selectId, error, hint)}
        className={cn(
          ADMIN_CONTROL_BASE,
          "h-11",
          error ? "border-red" : "border-muted",
          className,
        )}
        {...rest}
      >
        {placeholder !== undefined && (
          <option value="">{placeholder}</option>
        )}
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
    </AdminFieldChrome>
  );
}
