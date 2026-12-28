"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import { AdminModal, AdminNotice, AdminTextInput } from "@/features/admin";
import type { AdminPeopleUserItem, SetUserPasswordFn } from "./types";

export interface SetPasswordModalProps {
  open: boolean;
  user: AdminPeopleUserItem | null;
  onClose: () => void;
  onSetPassword: SetUserPasswordFn;
  onSuccess: (message: string) => void;
}

export function SetPasswordModal({
  open,
  user,
  onClose,
  onSetPassword,
  onSuccess,
}: SetPasswordModalProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      const result = await onSetPassword({
        userId: user.id,
        password,
      });
      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      onSuccess(`Updated password for ${user.name}.`);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update password. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      closeDisabled={submitting}
      size="sm"
      title="Set new password"
      description={user ? `${user.name} (${user.email})` : undefined}
      footer={
        <>
          <Button
            type="button"
            variant="paper"
            size="md"
            onClick={onClose}
            disabled={submitting}
            className="border border-muted"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="admin-password-form"
            variant="ink"
            size="md"
            loading={submitting}
          >
            Save password
          </Button>
        </>
      }
    >
      <form
        id="admin-password-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4"
        noValidate
      >
        {error && <AdminNotice tone="error" message={error} />}

        <AdminTextInput
          label="New password"
          name="password"
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimum 8 characters"
          error={fieldErrors.password}
          hint="Replaces the user's current password immediately."
          required
          autoComplete="new-password"
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="rounded-pill px-2.5 py-1 text-xs font-extrabold text-ink-soft hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          }
        />
      </form>
    </AdminModal>
  );
}
