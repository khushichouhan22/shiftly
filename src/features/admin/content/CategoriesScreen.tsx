"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card, Chip, GameObject, type GameObjectName } from "@/components/ui";
import {
  AdminModal,
  AdminNotice,
  AdminPageHeader,
  AdminTextInput,
  AdminTextarea,
} from "@/features/admin";
import type {
  AdminCategoryItem,
  AdminContentActionResult,
  UpdateCategoryInput,
} from "./types";

export interface CategoriesScreenProps {
  categories: readonly AdminCategoryItem[];
  onUpdateCategory: (
    input: UpdateCategoryInput,
  ) => Promise<AdminContentActionResult>;
}

const KNOWN_OBJECTS = new Set<string>([
  "flame",
  "coin",
  "gift",
  "trophy",
  "megaphone",
  "bubble",
  "cloud",
  "puzzle",
  "rocket",
  "medal",
  "headset",
  "calendar",
  "target",
  "sparkle",
  "crown",
  "mailbox",
  "sprout",
  "gem",
]);

function toGameObjectName(key: string): GameObjectName {
  return (KNOWN_OBJECTS.has(key) ? key : "megaphone") as GameObjectName;
}

export function CategoriesScreen({
  categories,
  onUpdateCategory,
}: CategoriesScreenProps) {
  const [editing, setEditing] = useState<AdminCategoryItem | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  function openEdit(cat: AdminCategoryItem) {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description);
    setModalError(null);
    setFieldErrors({});
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setModalError(null);
    setFieldErrors({});

    try {
      const res = await onUpdateCategory({
        id: editing.id,
        name,
        description,
      });

      if (!res.ok) {
        setModalError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }

      setEditing(null);
      setNotice({
        tone: "success",
        message: `Updated "${name.trim()}". Changes are now visible in the employee training app.`,
      });
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Failed to update category.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Categories]"
        subtitle="Edit category names and descriptions shown to employees. Category keys and boss personas are fixed so every module retains its boss level."
      />

      {notice && (
        <AdminNotice
          tone={notice.tone}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      )}

      <div className="grid grid-cols-2 gap-5">
        {categories.map((cat) => (
          <Card
            key={cat.id}
            tone="paper"
            padding="lg"
            className="rounded-card flex flex-col justify-between gap-5"
          >
            <div className="flex items-start gap-4">
              <div className="flex size-20 flex-none items-center justify-center rounded-2xl bg-cream">
                <GameObject name={toGameObjectName(cat.objectKey)} size={64} />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone={cat.colorToken}>{cat.slug}</Chip>
                  <span className="text-xs font-bold text-ink-soft">
                    Order #{cat.order}
                  </span>
                </div>
                <h2 className="text-xl font-extrabold tracking-tight text-ink">
                  {cat.name}
                </h2>
                <p className="text-sm font-medium leading-relaxed text-ink-soft">
                  {cat.description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-muted pt-4">
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-ink-soft">
                <span>Boss: {cat.bossName ?? "Not assigned"}</span>
                <span>·</span>
                <span>{cat.publishedCount}/4 published</span>
                <span>·</span>
                <span>{cat.scenarioCount} total</span>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/admin/scenarios"
                  className="inline-flex min-h-9 items-center rounded-pill border border-muted bg-cream px-3.5 text-[13px] font-extrabold text-ink transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
                >
                  Scenarios
                </Link>
                <Button
                  size="sm"
                  variant="ink"
                  onClick={() => openEdit(cat)}
                >
                  Edit
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <AdminModal
        open={Boolean(editing)}
        onClose={() => {
          if (!saving) setEditing(null);
        }}
        title={editing ? `Edit ${editing.name}` : "Edit category"}
        description="Only name and description can be changed. Category key, color token, and boss persona are fixed."
        size="md"
        closeDisabled={saving}
        footer={
          <>
            <Button
              type="button"
              variant="paper"
              size="md"
              className="border border-muted"
              onClick={() => setEditing(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-category-form"
              variant="ink"
              size="md"
              loading={saving}
            >
              Save changes
            </Button>
          </>
        }
      >
        <form
          id="edit-category-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          {modalError && <AdminNotice tone="error" message={modalError} />}

          {editing && (
            <div className="flex items-center gap-2 rounded-2xl bg-paper px-4 py-3 text-xs font-bold text-ink-soft">
              <span>Key:</span>
              <code className="font-mono text-ink">{editing.slug}</code>
              <span>·</span>
              <span>Boss: {editing.bossName ?? "—"}</span>
            </div>
          )}

          <AdminTextInput
            label="Category name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
          />

          <AdminTextarea
            label="Description"
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={fieldErrors.description}
          />
        </form>
      </AdminModal>
    </main>
  );
}
