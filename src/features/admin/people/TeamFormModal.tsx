"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import {
  AdminModal,
  AdminNotice,
  AdminSelect,
  AdminTextInput,
} from "@/features/admin";
import { ROLE_LABELS } from "./people-helpers";
import type {
  AdminPeopleActionResult,
  AdminPeopleManagerOption,
  AdminPeopleTeamItem,
  CreateTeamFn,
  UpdateTeamFn,
} from "./types";

export interface TeamFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  team: AdminPeopleTeamItem | null;
  eligibleManagers: readonly AdminPeopleManagerOption[];
  onClose: () => void;
  onCreateTeam: CreateTeamFn;
  onUpdateTeam: UpdateTeamFn;
  onSuccess: (message: string) => void;
}

export function TeamFormModal({
  open,
  mode,
  team,
  eligibleManagers,
  onClose,
  onCreateTeam,
  onUpdateTeam,
  onSuccess,
}: TeamFormModalProps) {
  const isEdit = mode === "edit" && team !== null;
  const [name, setName] = useState(isEdit ? team.name : "");
  const [managerId, setManagerId] = useState<string>(
    isEdit ? (team.managerId ?? "") : "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      let result: AdminPeopleActionResult;
      if (isEdit) {
        result = await onUpdateTeam({
          teamId: team.id,
          name,
          managerId: managerId || null,
        });
      } else {
        result = await onCreateTeam({
          name,
          managerId: managerId || null,
        });
      }

      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      onSuccess(
        isEdit ? `Updated ${name.trim()}.` : `Created team ${name.trim()}.`,
      );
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
      size="sm"
      title={isEdit ? `Edit ${team.name}` : "Create team"}
      description={
        isEdit
          ? "Rename this team or pick its manager."
          : "Add a new team and optionally assign a manager."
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
            form="admin-team-form"
            variant="ink"
            size="md"
            loading={submitting}
          >
            {isEdit ? "Save changes" : "Create team"}
          </Button>
        </>
      }
    >
      <form
        id="admin-team-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4"
        noValidate
      >
        {error && <AdminNotice tone="error" message={error} />}

        <AdminTextInput
          label="Team name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Support Team C"
          error={fieldErrors.name}
          required
          autoComplete="off"
        />

        <AdminSelect
          label="Team manager"
          name="managerId"
          value={managerId}
          onChange={(e) => setManagerId(e.target.value)}
          placeholder="Unassigned"
          error={fieldErrors.managerId}
          hint="Only Manager or Admin users can be chosen as a team manager."
          options={eligibleManagers.map((m) => ({
            value: m.id,
            label: `${m.name} (${ROLE_LABELS[m.role]})`,
          }))}
        />
      </form>
    </AdminModal>
  );
}
