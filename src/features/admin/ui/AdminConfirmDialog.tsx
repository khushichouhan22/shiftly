"use client";

import { Button, cn } from "@/components/ui";
import { AdminModal } from "./AdminModal";
import { AdminNotice } from "./AdminNotice";

export interface AdminConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "ink";
  loading?: boolean;
  error?: string | null;
}

/** Accessible confirmation dialog replacing native window.confirm for destructive actions. */
export function AdminConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  loading = false,
  error,
}: AdminConfirmDialogProps) {
  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      closeDisabled={loading}
      footer={
        <>
          <Button
            type="button"
            variant="paper"
            size="md"
            onClick={onClose}
            disabled={loading}
            className="border border-muted"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant="ink"
            size="md"
            loading={loading}
            onClick={() => void onConfirm()}
            className={cn(
              tone === "danger" ? "bg-red! text-paper!" : undefined,
            )}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm font-medium text-ink">{description}</p>
      {error && <AdminNotice tone="error" message={error} className="mt-4" />}
    </AdminModal>
  );
}
