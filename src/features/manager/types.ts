export type CreateAssignmentPayload = {
  readonly teamId: string;
  readonly scenarioId: string;
  readonly dueDate: string;
};

export type DeleteAssignmentPayload = {
  readonly assignmentId: string;
};

export type ManagerActionResponse =
  | { readonly ok: true; readonly id?: string }
  | { readonly ok: false; readonly error: string };

export type CreateAssignmentFn = (
  payload: CreateAssignmentPayload,
) => Promise<ManagerActionResponse>;

export type DeleteAssignmentFn = (
  payload: DeleteAssignmentPayload,
) => Promise<ManagerActionResponse>;
