"use client";

import { useState, type FormEvent } from "react";
import { Button, GameObject } from "@/components/ui";
import {
  AdminModal,
  AdminNotice,
  AdminSelect,
  AdminTextInput,
  AdminTextarea,
} from "@/features/admin";
import {
  BADGE_OBJECT_OPTIONS,
  BADGE_RULE_OPTIONS,
  getBadgeRuleOption,
  isKnownGameObject,
  resolveGameObject,
} from "./constants";
import type {
  AdminBadgeRow,
  BadgeActionResult,
  BadgeRuleType,
  CreateBadgeInput,
  UpdateBadgeInput,
} from "./types";

export interface BadgeFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  badge: AdminBadgeRow | null;
  onClose: () => void;
  onCreate: (input: CreateBadgeInput) => Promise<BadgeActionResult<AdminBadgeRow>>;
  onUpdate: (input: UpdateBadgeInput) => Promise<BadgeActionResult<AdminBadgeRow>>;
  onSaved: (saved: AdminBadgeRow, mode: "create" | "edit") => void;
}

function slugifyBadgeKey(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function initialRuleType(value?: string): BadgeRuleType {
  const match = BADGE_RULE_OPTIONS.find((opt) => opt.value === value);
  return match ? match.value : "scenarios_completed";
}

interface BadgeFormBodyProps {
  mode: "create" | "edit";
  badge: AdminBadgeRow | null;
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onCreate: (input: CreateBadgeInput) => Promise<BadgeActionResult<AdminBadgeRow>>;
  onUpdate: (input: UpdateBadgeInput) => Promise<BadgeActionResult<AdminBadgeRow>>;
  onSaved: (saved: AdminBadgeRow, mode: "create" | "edit") => void;
}

function BadgeFormBody({
  mode,
  badge,
  loading,
  onLoadingChange,
  onCreate,
  onUpdate,
  onSaved,
}: BadgeFormBodyProps) {
  const isEdit = mode === "edit" && badge !== null;

  const [key, setKey] = useState(() => (isEdit ? badge.key : ""));
  const [keyTouched, setKeyTouched] = useState(() => isEdit);
  const [name, setName] = useState(() => (isEdit ? badge.name : ""));
  const [description, setDescription] = useState(() =>
    isEdit ? badge.description : "",
  );
  const [objectKey, setObjectKey] = useState<string>(() =>
    isEdit && isKnownGameObject(badge.objectKey) ? badge.objectKey : "medal",
  );
  const [ruleType, setRuleType] = useState<BadgeRuleType>(() =>
    isEdit ? initialRuleType(badge.ruleType) : "scenarios_completed",
  );
  const [ruleValue, setRuleValue] = useState(() =>
    isEdit ? String(badge.ruleValue) : "1",
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function handleNameChange(nextName: string) {
    setName(nextName);
    if (mode === "create" && !keyTouched) {
      setKey(slugifyBadgeKey(nextName));
    }
  }

  function validateLocal(): {
    ok: boolean;
    parsedRuleValue: number;
    errors: Record<string, string>;
  } {
    const errors: Record<string, string> = {};
    const trimmedKey = key.trim();
    const trimmedName = name.trim();
    const trimmedDesc = description.trim();

    if (mode === "create") {
      if (trimmedKey.length < 2) {
        errors.key = "Key must be at least 2 characters";
      } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmedKey)) {
        errors.key =
          "Use lowercase letters, numbers, and hyphens only (e.g. fast-learner)";
      }
    }

    if (trimmedName.length < 2) {
      errors.name = "Name must be at least 2 characters";
    }
    if (trimmedDesc.length < 4) {
      errors.description = "Description must be at least 4 characters";
    }
    if (!isKnownGameObject(objectKey)) {
      errors.objectKey = "Select a valid badge image";
    }

    const num = Number(ruleValue.trim());
    if (
      ruleValue.trim() === "" ||
      !Number.isFinite(num) ||
      !Number.isInteger(num) ||
      num < 1
    ) {
      errors.ruleValue = "Rule value must be a positive whole number";
    }

    return {
      ok: Object.keys(errors).length === 0,
      parsedRuleValue: num,
      errors,
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);

    const local = validateLocal();
    if (!local.ok) {
      setFieldErrors(local.errors);
      return;
    }

    setFieldErrors({});
    onLoadingChange(true);

    try {
      const result =
        mode === "create"
          ? await onCreate({
              key: key.trim(),
              name: name.trim(),
              description: description.trim(),
              objectKey,
              ruleType,
              ruleValue: local.parsedRuleValue,
            })
          : await onUpdate({
              id: badge?.id ?? "",
              name: name.trim(),
              description: description.trim(),
              objectKey,
              ruleType,
              ruleValue: local.parsedRuleValue,
            });

      if (!result.ok) {
        setError(result.error);
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        return;
      }

      onSaved(result.data, mode);
    } catch {
      setError("Could not save badge. Please try again.");
    } finally {
      onLoadingChange(false);
    }
  }

  const activeRuleOption = getBadgeRuleOption(ruleType);
  const legacyImageNotice =
    isEdit && !isKnownGameObject(badge.objectKey)
      ? `Legacy image key "${badge.objectKey}" is not in the 3D icon set and will update to the selected icon on save.`
      : undefined;

  return (
    <form id="admin-badge-form" onSubmit={handleSubmit} className="space-y-4">
      <AdminTextInput
        label="Badge name"
        value={name}
        onChange={(e) => handleNameChange(e.target.value)}
        placeholder="e.g. Quick Responder"
        error={fieldErrors.name}
        required
      />

      <AdminTextInput
        label="Badge key"
        value={key}
        onChange={(e) => {
          setKeyTouched(true);
          setKey(e.target.value);
        }}
        placeholder="e.g. quick-responder"
        disabled={mode === "edit"}
        readOnly={mode === "edit"}
        error={fieldErrors.key}
        hint={
          mode === "edit"
            ? "Immutable identifier — cannot be changed after creation."
            : "Unique lowercase slug used by progress evaluation."
        }
        required
      />

      <AdminTextarea
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Explain how learners earn this badge."
        error={fieldErrors.description}
        rows={3}
        required
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <AdminSelect
          label="Badge image"
          value={objectKey}
          onChange={(e) => setObjectKey(e.target.value)}
          options={BADGE_OBJECT_OPTIONS}
          error={fieldErrors.objectKey}
          hint={legacyImageNotice}
        />

        <div className="flex flex-col items-center justify-center rounded-2xl border border-muted bg-paper px-4 py-2.5">
          <span className="sr-only">Selected badge image preview</span>
          <GameObject name={resolveGameObject(objectKey)} size={56} />
          <span className="mt-1 text-[11px] font-bold text-ink-soft">
            {objectKey}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AdminSelect
          label="Rule type"
          value={ruleType}
          onChange={(e) => setRuleType(e.target.value as BadgeRuleType)}
          options={BADGE_RULE_OPTIONS.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))}
          error={fieldErrors.ruleType}
          hint={activeRuleOption?.description}
        />

        <AdminTextInput
          label="Rule value"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={ruleValue}
          onChange={(e) => setRuleValue(e.target.value)}
          error={fieldErrors.ruleValue}
          hint={`Positive whole number (${activeRuleOption?.unitLabel ?? "threshold"})`}
          required
        />
      </div>

      {error && <AdminNotice tone="error" message={error} />}
    </form>
  );
}

export function BadgeFormModal({
  open,
  mode,
  badge,
  onClose,
  onCreate,
  onUpdate,
  onSaved,
}: BadgeFormModalProps) {
  const [loading, setLoading] = useState(false);

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={mode === "create" ? "Create badge" : `Edit "${badge?.name ?? "badge"}"`}
      description={
        mode === "create"
          ? "Add a new achievement badge and choose the rule that unlocks it."
          : "Update badge details and unlock criteria. The badge key cannot be changed."
      }
      size="md"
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
            Cancel
          </Button>
          <Button
            type="submit"
            form="admin-badge-form"
            variant="ink"
            size="md"
            loading={loading}
          >
            {mode === "create" ? "Create badge" : "Save changes"}
          </Button>
        </>
      }
    >
      {open && (
        <BadgeFormBody
          key={mode === "edit" ? `edit-${badge?.id ?? "none"}` : "create"}
          mode={mode}
          badge={badge}
          loading={loading}
          onLoadingChange={setLoading}
          onCreate={onCreate}
          onUpdate={onUpdate}
          onSaved={onSaved}
        />
      )}
    </AdminModal>
  );
}
