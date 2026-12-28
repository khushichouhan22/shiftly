import { Suspense } from "react";
import { Card } from "@/components/ui";
import { AdminPageHeader } from "@/features/admin";
import { requireAdmin } from "@/server/admin/guard";
import AdminLoading from "../loading";

async function AdminTeamsContent() {
  await requireAdmin();

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Teams]"
        subtitle="Create teams and assign team managers."
      />
      <Card tone="paper" padding="lg" className="rounded-card">
        <p className="text-sm font-medium text-ink-soft">
          Teams directory screen placeholder.
        </p>
      </Card>
    </main>
  );
}

export default function AdminTeamsPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminTeamsContent />
    </Suspense>
  );
}
