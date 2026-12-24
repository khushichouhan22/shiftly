"use client";

import type { ManagerAssignmentsData } from "@/lib/manager";
import type { CreateAssignmentFn, DeleteAssignmentFn } from "./types";

export interface AssignmentsScreenProps {
  data: ManagerAssignmentsData;
  onCreateAssignment: CreateAssignmentFn;
  onDeleteAssignment: DeleteAssignmentFn;
}

/** TODO(worker C) */
export function AssignmentsScreen({ data }: AssignmentsScreenProps) {
  return <main>{data.assignments.length} assignments</main>;
}
