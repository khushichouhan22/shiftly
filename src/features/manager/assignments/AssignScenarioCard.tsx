"use client";

import { useState, type FormEvent } from "react";
import { Button, Card, cn } from "@/components/ui";
import type { ManagerScenarioOption } from "@/lib/manager";
import type { CreateAssignmentFn } from "../types";
import {
  computeDueDateOffset,
  groupScenariosByCategory,
} from "./assignment-helpers";

export interface AssignScenarioCardProps {
  teamId: string;
  teamName: string;
  todayIso: string;
  scenarios: readonly ManagerScenarioOption[];
  onCreateAssignment: CreateAssignmentFn;
  onCreated?: (created: {
    id: string;
    scenario: ManagerScenarioOption;
    dueDate: string;
  }) => void;
}

const QUICK_OFFSETS = [
  { label: "3 days", days: 3 },
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
] as const;

export function AssignScenarioCard({
  teamId,
  teamName,
  todayIso,
  scenarios,
  onCreateAssignment,
  onCreated,
}: AssignScenarioCardProps) {
  const groups = groupScenariosByCategory(scenarios);
  const [scenarioId, setScenarioId] = useState(scenarios[0]?.id ?? "");
  const [dueDate, setDueDate] = useState(() =>
    computeDueDateOffset(todayIso, 7),
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedScenario =
    scenarios.find((s) => s.id === scenarioId) ?? scenarios[0] ?? null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const chosenId = selectedScenario?.id ?? "";
    if (!teamId || !chosenId || !dueDate) {
      setError("Choose a scenario and a due date.");
      setSuccess(null);
      return;
    }

    setPending(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await onCreateAssignment({
        teamId,
        scenarioId: chosenId,
        dueDate,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSuccess(`Assigned "${selectedScenario?.title ?? "scenario"}" to ${teamName}.`);
      if (selectedScenario) {
        onCreated?.({
          id: result.id ?? `temp-${chosenId}-${dueDate}`,
          scenario: selectedScenario,
          dueDate,
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not assign scenario. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Card
      tone="paper"
      padding="lg"
      className="rounded-card border border-muted lg:sticky lg:top-6"
    >
      <h2 className="text-xl font-extrabold tracking-tight text-ink">
        Assign a scenario
      </h2>
      <p className="mt-1 text-sm font-medium text-ink-soft">
        Set a training goal for {teamName}.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        <div>
          <label
            htmlFor="assign-scenario-select"
            className="block text-xs font-extrabold tracking-[0.04em] text-ink uppercase"
          >
            Scenario
          </label>
          <select
            id="assign-scenario-select"
            value={selectedScenario?.id ?? ""}
            onChange={(e) => {
              setScenarioId(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            disabled={scenarios.length === 0 || pending}
            className="mt-1.5 block min-h-11 w-full rounded-xl border border-muted bg-cream px-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink disabled:opacity-50"
          >
            {scenarios.length === 0 ? (
              <option value="">No scenarios available</option>
            ) : (
              groups.map((group) => (
                <optgroup key={group.categoryName} label={group.categoryName}>
                  {group.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      Level {item.level}: {item.title}
                    </option>
                  ))}
                </optgroup>
              ))
            )}
          </select>
        </div>

        <div>
          <label
            htmlFor="assign-due-date"
            className="block text-xs font-extrabold tracking-[0.04em] text-ink uppercase"
          >
            Due date
          </label>
          <input
            id="assign-due-date"
            type="date"
            min={todayIso}
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            disabled={pending}
            className="mt-1.5 block min-h-11 w-full rounded-xl border border-muted bg-cream px-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink disabled:opacity-50"
          />

          <div
            className="mt-2 flex flex-wrap gap-1.5"
            role="group"
            aria-label="Quick due date presets"
          >
            {QUICK_OFFSETS.map((preset) => {
              const targetDate = computeDueDateOffset(todayIso, preset.days);
              const active = dueDate === targetDate;
              return (
                <button
                  key={preset.label}
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setDueDate(targetDate);
                    setError(null);
                    setSuccess(null);
                  }}
                  className={cn(
                    "min-h-8 rounded-pill px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink",
                    active
                      ? "bg-ink text-cream"
                      : "bg-muted text-ink hover:bg-lav/50",
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-peach px-3.5 py-2.5 text-sm font-bold text-ink"
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="rounded-xl bg-lime px-3.5 py-2.5 text-sm font-bold text-ink"
          >
            {success}
          </p>
        )}

        <Button
          type="submit"
          variant="ink"
          size="md"
          fullWidth
          loading={pending}
          disabled={!teamId || scenarios.length === 0}
        >
          Assign scenario
        </Button>
      </form>
    </Card>
  );
}
