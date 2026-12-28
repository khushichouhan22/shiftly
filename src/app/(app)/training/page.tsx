import TrainingLoading from "./loading";
import Link from "next/link";
import { Suspense } from "react";
import { Card, Chip, GameObject } from "@/components/ui";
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
      afterCategories={
        <section aria-label="Skill arcade" className="mt-6 lg:mt-8">
          <Link
            href="/games"
            className="block transition-transform duration-300 ease-spring hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lav-ink active:scale-[0.98]"
          >
            <Card tone="lav" padding="md" className="flex items-center gap-3 rounded-card md:p-5 lg:p-6">
              <GameObject name="rocket" size={62} float className="flex-none" />
              <div className="min-w-0 flex-1">
                <Chip tone="paper">5 mini-games</Chip>
                <h2 className="mt-1.5 text-xl leading-none font-extrabold tracking-[-0.02em] lg:text-2xl">
                  Skill Arcade
                </h2>
                <p className="mt-1 text-xs font-medium text-ink/80 lg:text-sm">
                  Ticket Blitz, Fix the Reply, Calm the Meter, Tone Match &amp; Streak Chest
                </p>
              </div>
              <span className="inline-flex min-h-10 flex-none items-center rounded-pill bg-ink px-4 text-xs font-extrabold text-cream lg:px-5 lg:text-sm">
                Play
              </span>
            </Card>
          </Link>
        </section>
      }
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
