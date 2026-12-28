import TrainingLoading from "./loading";
import { Suspense } from "react";
import { trainingRepo } from "@/data";
import { CategoryList } from "@/features/training";
import { loadMyAssignments } from "@/server/assignments/load";
import { requireViewer } from "@/server/auth/session";

async function TrainingContent() {
  const viewer = await requireViewer();
  const [categories, assignments] = await Promise.all([
    trainingRepo.listCategories(viewer.id),
    loadMyAssignments(viewer.id),
  ]);
  const openAssignmentsCount = assignments.items.filter(
    (item) => item.status !== "done",
  ).length;
  return (
    <CategoryList
      categories={categories}
      openAssignmentsCount={openAssignmentsCount}
    />
  );
}

export default function TrainingPage() {
  return (
    <Suspense fallback={<TrainingLoading />}>
      <TrainingContent />
    </Suspense>
  );
}
