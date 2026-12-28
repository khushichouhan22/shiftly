import type { CategoryKey } from "./types";

/** "done": a finished attempt since it was assigned. "overdue": not done and past the due date. */
export type MyAssignmentStatus = "todo" | "overdue" | "done";

export interface MyAssignment {
  readonly id: string;
  readonly scenarioId: string;
  readonly title: string;
  readonly categoryKey: CategoryKey;
  readonly categoryName: string;
  readonly level: number;
  /** YYYY-MM-DD in India time. */
  readonly dueDate: string;
  readonly status: MyAssignmentStatus;
  /** Best score since assigned, 0-100; null until done. */
  readonly scorePct: number | null;
  /** True when the level is still locked for this employee: show it, but do not link to it. */
  readonly locked: boolean;
}

export interface MyAssignmentsView {
  /** null when the employee has no team. */
  readonly teamName: string | null;
  /** Overdue first, then to do (earliest due first), then done (latest due first). */
  readonly items: readonly MyAssignment[];
}
