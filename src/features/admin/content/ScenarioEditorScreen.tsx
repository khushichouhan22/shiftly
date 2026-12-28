"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Chip, cn } from "@/components/ui";
import {
  AdminConfirmDialog,
  AdminNotice,
  AdminPageHeader,
  AdminSelect,
  AdminTextInput,
  AdminTextarea,
} from "@/features/admin";
import type {
  AdminChoiceRating,
  AdminContentActionResult,
  AdminDifficulty,
  AdminScenarioDetail,
  AdminScenarioEditorData,
  DeleteScenarioInput,
  SaveScenarioInput,
  SetScenarioPublishedInput,
} from "./types";

export interface ScenarioEditorScreenProps {
  data: AdminScenarioEditorData;
  onSave: (input: SaveScenarioInput) => Promise<AdminContentActionResult>;
  onSetPublished: (
    input: SetScenarioPublishedInput,
  ) => Promise<AdminContentActionResult>;
  onDelete: (
    input: DeleteScenarioInput,
  ) => Promise<AdminContentActionResult>;
  onDeleted?: () => void;
}

interface EditableChoice {
  id: string | null;
  localKey: string;
  text: string;
  rating: AdminChoiceRating;
  points: string;
  feedback: string;
  nextStepKey: string | null;
  answerCount: number;
}

interface EditableStep {
  id: string | null;
  clientKey: string;
  customerMessage: string;
  answerCount: number;
  choices: EditableChoice[];
}

interface ScenarioFormState {
  title: string;
  situation: string;
  categoryId: string;
  level: string;
  difficulty: AdminDifficulty;
  xpReward: string;
  steps: EditableStep[];
}

const RATING_OPTIONS = [
  { value: "BEST", label: "BEST" },
  { value: "OKAY", label: "OKAY" },
  { value: "POOR", label: "POOR" },
];

const DIFFICULTY_OPTIONS = [
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];

const LEVEL_OPTIONS = [
  { value: "1", label: "Level 1" },
  { value: "2", label: "Level 2" },
  { value: "3", label: "Level 3" },
  { value: "4", label: "Level 4" },
];

function toFormState(scenario: AdminScenarioDetail): ScenarioFormState {
  return {
    title: scenario.title,
    situation: scenario.situation,
    categoryId: scenario.categoryId,
    level: String(scenario.level),
    difficulty: scenario.difficulty,
    xpReward: String(scenario.xpReward),
    steps: scenario.steps.map((st) => ({
      id: st.id,
      clientKey: st.id,
      customerMessage: st.customerMessage,
      answerCount: st.answerCount,
      choices: st.choices.map((c) => ({
        id: c.id,
        localKey: c.id,
        text: c.text,
        rating: c.rating,
        points: String(c.points),
        feedback: c.feedback,
        nextStepKey: c.nextStepId,
        answerCount: c.answerCount,
      })),
    })),
  };
}

function stripBrackets(title: string): string {
  return title.replace(/\[([^\]]+)\]/g, "$1");
}

function ratingChipTone(rating: AdminChoiceRating): "lime" | "sky" | "peach" {
  if (rating === "BEST") return "lime";
  if (rating === "OKAY") return "sky";
  return "peach";
}

export function ScenarioEditorScreen({
  data,
  onSave,
  onSetPublished,
  onDelete,
  onDeleted,
}: ScenarioEditorScreenProps) {
  const keySeqRef = useRef(1);
  const prevScenarioRef = useRef(data.scenario);

  const [form, setForm] = useState<ScenarioFormState>(() =>
    toFormState(data.scenario),
  );
  const [saving, setSaving] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (prevScenarioRef.current !== data.scenario) {
      prevScenarioRef.current = data.scenario;
      setForm(toFormState(data.scenario));
    }
  }, [data.scenario]);

  const currentCategory = useMemo(
    () => data.categories.find((c) => c.id === form.categoryId),
    [data.categories, form.categoryId],
  );

  const slotConflict = useMemo(() => {
    const ref = data.publishedBySlot[`${form.categoryId}:${form.level}`];
    if (!ref || ref.id === data.scenario.id) return null;
    return ref;
  }, [data.publishedBySlot, data.scenario.id, form.categoryId, form.level]);

  function buildPayload(): SaveScenarioInput {
    return {
      id: data.scenario.id,
      title: form.title,
      situation: form.situation,
      categoryId: form.categoryId,
      level: Number(form.level),
      difficulty: form.difficulty,
      xpReward: Number(form.xpReward),
      steps: form.steps.map((st) => ({
        id: st.id,
        clientKey: st.clientKey,
        customerMessage: st.customerMessage,
        choices: st.choices.map((c) => ({
          id: c.id,
          text: c.text,
          rating: c.rating,
          points: Number(c.points),
          feedback: c.feedback,
          nextStepKey: c.nextStepKey,
        })),
      })),
    };
  }

  async function handleSave() {
    setSaving(true);
    setNotice(null);
    setFieldErrors({});

    try {
      const res = await onSave(buildPayload());
      if (!res.ok) {
        setNotice({ tone: "error", message: res.error });
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }
      setNotice({ tone: "success", message: "Scenario saved." });
    } catch (err) {
      setNotice({
        tone: "error",
        message: err instanceof Error ? err.message : "Failed to save scenario.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishConfirm() {
    setPublishing(true);
    setPublishError(null);
    setFieldErrors({});

    try {
      const saveRes = await onSave(buildPayload());
      if (!saveRes.ok) {
        setPublishError(saveRes.error);
        setFieldErrors(saveRes.fieldErrors ?? {});
        return;
      }

      const pubRes = await onSetPublished({
        id: data.scenario.id,
        isPublished: true,
      });
      if (!pubRes.ok) {
        setPublishError(pubRes.error);
        return;
      }

      setPublishOpen(false);
      setNotice({
        tone: "success",
        message: slotConflict
          ? `Published! "${stripBrackets(slotConflict.title)}" was swapped to draft.`
          : "Scenario published and now live for employees.",
      });
    } catch (err) {
      setPublishError(
        err instanceof Error ? err.message : "Failed to publish scenario.",
      );
    } finally {
      setPublishing(false);
    }
  }

  async function handleAttemptUnpublish() {
    setUnpublishing(true);
    setNotice(null);
    try {
      const res = await onSetPublished({
        id: data.scenario.id,
        isPublished: false,
      });
      if (!res.ok) {
        setNotice({ tone: "error", message: res.error });
        return;
      }
      setNotice({ tone: "success", message: "Scenario moved to draft." });
    } catch (err) {
      setNotice({
        tone: "error",
        message:
          err instanceof Error ? err.message : "Failed to unpublish scenario.",
      });
    } finally {
      setUnpublishing(false);
    }
  }

  async function handleDeleteConfirm() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await onDelete({ id: data.scenario.id });
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      setDeleteOpen(false);
      onDeleted?.();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete scenario.",
      );
    } finally {
      setDeleting(false);
    }
  }

  function addStep() {
    const stepKey = `new-step-${keySeqRef.current++}`;
    const c1Key = `new-choice-${keySeqRef.current++}`;
    const c2Key = `new-choice-${keySeqRef.current++}`;
    setForm((prev) => ({
      ...prev,
      steps: [
        ...prev.steps,
        {
          id: null,
          clientKey: stepKey,
          customerMessage: "",
          answerCount: 0,
          choices: [
            {
              id: null,
              localKey: c1Key,
              text: "",
              rating: "BEST",
              points: "10",
              feedback: "",
              nextStepKey: null,
              answerCount: 0,
            },
            {
              id: null,
              localKey: c2Key,
              text: "",
              rating: "POOR",
              points: "0",
              feedback: "",
              nextStepKey: null,
              answerCount: 0,
            },
          ],
        },
      ],
    }));
  }

  function moveStep(index: number, delta: -1 | 1) {
    const target = index + delta;
    setForm((prev) => {
      if (target < 0 || target >= prev.steps.length) return prev;
      const next = [...prev.steps];
      const [moved] = next.splice(index, 1);
      if (!moved) return prev;
      next.splice(target, 0, moved);
      return { ...prev, steps: next };
    });
  }

  function removeStep(stepIndex: number) {
    const target = form.steps[stepIndex];
    if (!target) return;
    if (target.answerCount > 0) {
      setNotice({
        tone: "error",
        message: "Cannot remove a step that already has employee answers.",
      });
      return;
    }

    setForm((prev) => {
      const removedKey = target.clientKey;
      const removedId = target.id;
      const remaining = prev.steps
        .filter((_, idx) => idx !== stepIndex)
        .map((st) => ({
          ...st,
          choices: st.choices.map((c) =>
            c.nextStepKey === removedKey || (removedId && c.nextStepKey === removedId)
              ? { ...c, nextStepKey: null }
              : c,
          ),
        }));
      return { ...prev, steps: remaining };
    });
  }

  function updateStepMessage(stepIndex: number, customerMessage: string) {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((st, idx) =>
        idx === stepIndex ? { ...st, customerMessage } : st,
      ),
    }));
  }

  function addChoice(stepIndex: number) {
    const localKey = `new-choice-${keySeqRef.current++}`;
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((st, idx) =>
        idx === stepIndex
          ? {
              ...st,
              choices: [
                ...st.choices,
                {
                  id: null,
                  localKey,
                  text: "",
                  rating: "OKAY",
                  points: "5",
                  feedback: "",
                  nextStepKey: null,
                  answerCount: 0,
                },
              ],
            }
          : st,
      ),
    }));
  }

  function removeChoice(stepIndex: number, choiceIndex: number) {
    const choice = form.steps[stepIndex]?.choices[choiceIndex];
    if (!choice) return;
    if (choice.answerCount > 0) {
      setNotice({
        tone: "error",
        message: "Cannot remove a choice that already has employee answers.",
      });
      return;
    }
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((st, idx) =>
        idx === stepIndex
          ? {
              ...st,
              choices: st.choices.filter((_, cIdx) => cIdx !== choiceIndex),
            }
          : st,
      ),
    }));
  }

  function updateChoice(
    stepIndex: number,
    choiceIndex: number,
    patch: Partial<EditableChoice>,
  ) {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((st, idx) =>
        idx === stepIndex
          ? {
              ...st,
              choices: st.choices.map((c, cIdx) =>
                cIdx === choiceIndex ? { ...c, ...patch } : c,
              ),
            }
          : st,
      ),
    }));
  }

  const isPublished = data.scenario.isPublished;

  return (
    <main className="w-full space-y-6 pb-10">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Scenarios", href: "/admin/scenarios" },
          { label: stripBrackets(data.scenario.title) },
        ]}
        title="Edit [scenario]"
        subtitle={`${currentCategory?.name ?? "Category"} · Level ${form.level} · ${data.scenario.attemptCount} employee attempt${data.scenario.attemptCount === 1 ? "" : "s"}`}
        actions={
          <>
            <Chip
              tone={isPublished ? "lime" : "paper"}
              className={cn(!isPublished && "border border-muted")}
            >
              {isPublished ? "Published" : "Draft"}
            </Chip>
            {isPublished ? (
              <Button
                variant="paper"
                size="md"
                loading={unpublishing}
                className="border border-muted"
                onClick={() => void handleAttemptUnpublish()}
              >
                Unpublish
              </Button>
            ) : (
              <Button
                variant="lime"
                size="md"
                onClick={() => {
                  setPublishError(null);
                  setPublishOpen(true);
                }}
              >
                Publish
              </Button>
            )}
            <Button
              variant="paper"
              size="md"
              className="border border-muted text-red!"
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              Delete
            </Button>
            <Button
              variant="ink"
              size="md"
              loading={saving}
              onClick={() => void handleSave()}
            >
              Save changes
            </Button>
          </>
        }
      />

      {notice && (
        <AdminNotice
          tone={notice.tone}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      )}

      {/* Scenario Metadata */}
      <Card tone="paper" padding="lg" className="rounded-card space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-ink">
              Scenario details
            </h2>
            <p className="text-xs font-semibold text-ink-soft">
              ID: {data.scenario.id}
            </p>
          </div>
          {isPublished && (
            <span className="rounded-pill bg-cream px-3 py-1.5 text-xs font-bold text-ink-soft">
              Published slot locked — publish another scenario at this slot to swap it out
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <AdminTextInput
            label="Title"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            hint="Optional [brackets] highlight a word in the training player."
            error={fieldErrors.title}
          />

          <AdminTextInput
            label="XP reward"
            type="number"
            min={5}
            max={5000}
            value={form.xpReward}
            onChange={(e) => setForm((p) => ({ ...p, xpReward: e.target.value }))}
            error={fieldErrors.xpReward}
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <AdminSelect
            label="Category"
            value={form.categoryId}
            disabled={isPublished}
            onChange={(e) =>
              setForm((p) => ({ ...p, categoryId: e.target.value }))
            }
            options={data.categories.map((c) => ({
              value: c.id,
              label: c.name,
            }))}
            hint={
              isPublished
                ? "Cannot move the only published scenario."
                : undefined
            }
            error={fieldErrors.categoryId}
          />

          <AdminSelect
            label="Level"
            value={form.level}
            disabled={isPublished}
            onChange={(e) => setForm((p) => ({ ...p, level: e.target.value }))}
            options={LEVEL_OPTIONS}
            hint={
              isPublished
                ? "Cannot change level while published."
                : undefined
            }
            error={fieldErrors.level}
          />

          <AdminSelect
            label="Difficulty"
            value={form.difficulty}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                difficulty: e.target.value as AdminDifficulty,
              }))
            }
            options={DIFFICULTY_OPTIONS}
            error={fieldErrors.difficulty}
          />
        </div>

        <AdminTextarea
          label="Situation"
          rows={3}
          value={form.situation}
          onChange={(e) =>
            setForm((p) => ({ ...p, situation: e.target.value }))
          }
          error={fieldErrors.situation}
        />
      </Card>

      {/* Steps & Choices */}
      <section aria-label="Scenario steps" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-ink">
              Steps &amp; choices ({form.steps.length})
            </h2>
            <p className="text-xs font-semibold text-ink-soft">
              Existing steps and choices are updated in place to preserve employee attempt history. Choices appear to employees in the order shown below.
            </p>
          </div>
          <Button variant="ink" size="sm" onClick={addStep}>
            + Add step
          </Button>
        </div>

        {form.steps.length === 0 ? (
          <Card tone="paper" padding="lg" className="rounded-card text-center">
            <p className="text-sm font-medium text-ink-soft">
              No steps yet. Add at least 1 step with 2 or more choices before publishing.
            </p>
          </Card>
        ) : (
          form.steps.map((step, stepIndex) => (
            <Card
              key={step.clientKey}
              tone="paper"
              padding="lg"
              className="rounded-card space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-muted pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-cream">
                    {stepIndex + 1}
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-ink">
                      Step {stepIndex + 1}
                    </h3>
                    <p className="text-xs font-semibold text-ink-soft">
                      {step.id ? `ID: ${step.id}` : "New unsaved step"}
                      {step.answerCount > 0 &&
                        ` · ${step.answerCount} employee answer${step.answerCount === 1 ? "" : "s"} (protected)`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="paper"
                    className="border border-muted"
                    disabled={stepIndex === 0}
                    onClick={() => moveStep(stepIndex, -1)}
                  >
                    Move up
                  </Button>
                  <Button
                    size="sm"
                    variant="paper"
                    className="border border-muted"
                    disabled={stepIndex === form.steps.length - 1}
                    onClick={() => moveStep(stepIndex, 1)}
                  >
                    Move down
                  </Button>
                  <Button
                    size="sm"
                    variant="paper"
                    className="border border-muted text-red!"
                    onClick={() => removeStep(stepIndex)}
                  >
                    Remove step
                  </Button>
                </div>
              </div>

              <AdminTextarea
                label="Customer message"
                rows={2}
                value={step.customerMessage}
                onChange={(e) => updateStepMessage(stepIndex, e.target.value)}
                placeholder="What the customer says at this step..."
              />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold tracking-wide text-ink-soft uppercase">
                    Choices ({step.choices.length})
                  </p>
                  <Button
                    size="sm"
                    variant="paper"
                    className="border border-muted"
                    onClick={() => addChoice(stepIndex)}
                  >
                    + Add choice
                  </Button>
                </div>

                <div className="space-y-3">
                  {step.choices.map((choice, choiceIndex) => {
                    const letter = String.fromCharCode(65 + choiceIndex);
                    const otherSteps = form.steps
                      .map((other, idx) => ({ other, idx }))
                      .filter(({ other }) => other.clientKey !== step.clientKey);

                    return (
                      <div
                        key={choice.localKey}
                        className="rounded-2xl border border-muted bg-cream p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex size-6 items-center justify-center rounded-full bg-paper text-xs font-extrabold text-ink border border-muted">
                              {letter}
                            </span>
                            <Chip tone={ratingChipTone(choice.rating)}>
                              {choice.rating}
                            </Chip>
                            <span className="text-xs font-semibold text-ink-soft">
                              {choice.id ? `ID: ${choice.id}` : "New choice (appended at end)"}
                            </span>
                            {choice.answerCount > 0 && (
                              <span className="rounded-pill bg-peach px-2.5 py-0.5 text-[11px] font-bold text-ink">
                                {choice.answerCount} answer{choice.answerCount === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>

                          <Button
                            size="sm"
                            variant="paper"
                            className="border border-muted text-red!"
                            onClick={() => removeChoice(stepIndex, choiceIndex)}
                          >
                            Remove choice
                          </Button>
                        </div>

                        <AdminTextarea
                          label={`Choice ${letter} text`}
                          rows={2}
                          value={choice.text}
                          onChange={(e) =>
                            updateChoice(stepIndex, choiceIndex, {
                              text: e.target.value,
                            })
                          }
                          placeholder="Employee reply option..."
                        />

                        <div className="grid grid-cols-3 gap-3">
                          <AdminSelect
                            label="Rating"
                            value={choice.rating}
                            options={RATING_OPTIONS}
                            onChange={(e) =>
                              updateChoice(stepIndex, choiceIndex, {
                                rating: e.target.value as AdminChoiceRating,
                              })
                            }
                          />

                          <AdminTextInput
                            label="Points"
                            type="number"
                            min={0}
                            max={1000}
                            value={choice.points}
                            onChange={(e) =>
                              updateChoice(stepIndex, choiceIndex, {
                                points: e.target.value,
                              })
                            }
                          />

                          <AdminSelect
                            label="Next step"
                            value={choice.nextStepKey ?? ""}
                            onChange={(e) =>
                              updateChoice(stepIndex, choiceIndex, {
                                nextStepKey: e.target.value || null,
                              })
                            }
                          >
                            <option value="">End scenario (finish)</option>
                            {otherSteps.map(({ other, idx }) => (
                              <option key={other.clientKey} value={other.clientKey}>
                                Step {idx + 1}
                                {other.customerMessage
                                  ? `: ${other.customerMessage.slice(0, 32)}${other.customerMessage.length > 32 ? "…" : ""}`
                                  : ""}
                              </option>
                            ))}
                          </AdminSelect>
                        </div>

                        <AdminTextarea
                          label="Feedback"
                          rows={2}
                          value={choice.feedback}
                          onChange={(e) =>
                            updateChoice(stepIndex, choiceIndex, {
                              feedback: e.target.value,
                            })
                          }
                          placeholder="Coaching feedback shown to the employee after choosing this option..."
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          ))
        )}
      </section>

      {/* Publish Confirm Dialog */}
      <AdminConfirmDialog
        open={publishOpen}
        onClose={() => {
          if (!publishing) {
            setPublishOpen(false);
            setPublishError(null);
          }
        }}
        onConfirm={handlePublishConfirm}
        title="Save & publish scenario"
        description={
          slotConflict
            ? `Publishing "${stripBrackets(form.title)}" will save your edits and automatically unpublish "${stripBrackets(slotConflict.title)}" for ${currentCategory?.name ?? "this category"} Level ${form.level}.`
            : `Save your edits and publish "${stripBrackets(form.title)}" for ${currentCategory?.name ?? "this category"} Level ${form.level}?`
        }
        confirmLabel="Save & publish"
        tone="ink"
        loading={publishing}
        error={publishError}
      />

      {/* Delete Confirm Dialog */}
      <AdminConfirmDialog
        open={deleteOpen}
        onClose={() => {
          if (!deleting) {
            setDeleteOpen(false);
            setDeleteError(null);
          }
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete scenario"
        description={`Delete "${stripBrackets(form.title)}"? This permanently removes the scenario and its steps.`}
        confirmLabel="Delete scenario"
        tone="danger"
        loading={deleting}
        error={deleteError}
      />
    </main>
  );
}
