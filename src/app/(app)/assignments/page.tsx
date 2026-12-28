import { Suspense } from "react";
import { AssignmentsScreen } from "@/features/assignments";
import { todayISO } from "@/lib/time";
import { loadMyAssignments } from "@/server/assignments/load";
import { requireViewer } from "@/server/auth/session";
import AssignmentsLoading from "./loading";

async function AssignmentsContent() {
  const viewer = await requireViewer();
  const view = await loadMyAssignments(viewer.id);
  return <AssignmentsScreen view={view} todayIso={todayISO()} />;
}

export default function AssignmentsPage() {
  return (
    <Suspense fallback={<AssignmentsLoading />}>
      <AssignmentsContent />
    </Suspense>
  );
}
