import { Suspense } from "react";
import { AssignmentsScreen } from "@/features/manager";
import { Role } from "@/generated/prisma/client";
import { requireRole } from "@/server/auth/session";
import { createAssignmentAction, deleteAssignmentAction } from "@/server/manager/actions";
import { loadManagerAssignments } from "@/server/manager/load";
import AssignmentsLoading from "./loading";

type SearchParams = Promise<{ team?: string | string[] }>;

async function AssignmentsContent({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireRole(Role.MANAGER, Role.ADMIN);
  const { team } = await searchParams;
  const data = await loadManagerAssignments(viewer, Array.isArray(team) ? team[0] : team);
  return (
    <AssignmentsScreen
      data={data}
      onCreateAssignment={createAssignmentAction}
      onDeleteAssignment={deleteAssignmentAction}
    />
  );
}

export default function ManagerAssignmentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AssignmentsLoading />}>
      <AssignmentsContent searchParams={searchParams} />
    </Suspense>
  );
}
