import { Suspense } from "react";
import { Card } from "@/components/ui";
import { AdminPageHeader } from "@/features/admin";
import { requireAdmin } from "@/server/admin/guard";
import AdminLoading from "./loading";

async function AdminOverviewContent() {
  await requireAdmin();

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="Admin [overview]"
        subtitle="System directory, training content, and badge configuration."
      />
      <Card tone="paper" padding="lg" className="rounded-card">
        <p className="text-sm font-medium text-ink-soft">
          Overview metrics and quick links are ready to be wired here.
        </p>
      </Card>
    </main>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminOverviewContent />
    </Suspense>
  );
}
