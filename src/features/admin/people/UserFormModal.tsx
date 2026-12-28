"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import {
  AdminModal,
  AdminNotice,
  AdminSelect,
  AdminTextInput,
} from "@/features/admin";
import type {
  AdminPeopleActionResult,
  AdminPeopleRole,
  AdminPeopleTeamOption,
  AdminPeopleUserItem,
  CreateUserFn,
  UpdateUserFn,
} from "./types";

export interface UserFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  user: AdminPeopleUserItem | null;
  teams: readonly AdminPeopleTeamOption[];
  onClose: () => void;
  onCreateUser: CreateUserFn;
  onUpdateUser: UpdateUserFn;
  onSuccess: (message: string) => void;
}

export function UserFormModal({
  open,
  mode,
  user,
  teams,
  onClose,
  onCreateUser,
  onUpdateUser,
  onSuccess,
}: UserFormModalProps) {
  const isEdit = mode === "edit" && user !== null;
  const [name, setName] = useState(isEdit ? user.name : "");
  const [email, setEmail] = useState(isEdit ? user.email : "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<AdminPeopleRole>(
    isEdit ? user.role : "EMPLOYEE",
  );
  const [teamId, setTeamId] = useState<string>(
    isEdit ? (user.teamId ?? "") : "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const roleLocked = isEdit && (user.isSelf || user.isLastAdmin);
  const willClearManager =
    isEdit && user.managedTeamNames.length > 0 && role === "EMPLOYEE";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      let result: AdminPeopleActionResult;
      if (isEdit) {
        result = await onUpdateUser({
          userId: user.id,
          name,
          email,
          role,
          teamId: teamId || null,
        });
      } else {
        result = await onCreateUser({
          name,
          email,
          password,
          role,
          teamId: teamId || null,
        });
      }

      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      onSuccess(isEdit ? `Updated ${name.trim()}.` : `Created ${name.trim()}.`);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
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
      title={isEdit ? `Edit ${user.name}` : "Create user"}
      description={
        isEdit
          ? "Update account details, role, and team assignment."
          : "Create a user with a temporary password they can sign in with right away."
      }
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
            form="admin-user-form"
            variant="ink"
            size="md"
            loading={submitting}
          >
            {isEdit ? "Save changes" : "Create user"}
          </Button>
        </>
      }
    >
      <form
        id="admin-user-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4"
        noValidate
      >
        {error && <AdminNotice tone="error" message={error} />}

        <AdminTextInput
          label="Full name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Riya Sen"
          error={fieldErrors.name}
          required
          autoComplete="off"
        />

        <AdminTextInput
          label="Email address"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="riya.sen@shiftly.demo"
          error={fieldErrors.email}
          hint="Emails are normalized to lowercase and must be unique."
          required
          autoComplete="off"
        />

        {!isEdit && (
          <AdminTextInput
            label="Temporary password"
            name="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            error={fieldErrors.password}
            hint="Hashed securely just like self-registration."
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
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminSelect
            label="Role"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value as AdminPeopleRole)}
            error={fieldErrors.role}
            hint={
              isEdit && user.isSelf
                ? "Your own admin role cannot be changed."
                : isEdit && user.isLastAdmin
                  ? "At least one admin account must remain."
                  : undefined
            }
            options={[
              {
                value: "EMPLOYEE",
                label: "Employee",
                disabled: roleLocked,
              },
              {
                value: "MANAGER",
                label: "Manager",
                disabled: roleLocked,
              },
              {
                value: "ADMIN",
                label: "Admin",
              },
            ]}
          />

          <AdminSelect
            label="Team"
            name="teamId"
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            placeholder="No team"
            error={fieldErrors.teamId}
            options={teams.map((t) => ({ value: t.id, label: t.name }))}
          />
        </div>

        {willClearManager && (
          <AdminNotice
            tone="info"
            message={`Demoting to Employee will remove ${user.name} as manager of ${user.managedTeamNames.join(", ")}.`}
          />
        )}
      </form>
    </AdminModal>
  );
}
