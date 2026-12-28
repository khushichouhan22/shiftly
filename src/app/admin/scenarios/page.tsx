import { Suspense } from "react";
import { Card } from "@/components/ui";
import { AdminPageHeader } from "@/features/admin";
import { requireAdmin } from "@/server/admin/guard";
import AdminLoading from "../loading";

async function AdminScenariosContent() {
  await requireAdmin();

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Scenarios]"
        subtitle="Author and publish guided customer service training scenarios."
      />
      <Card tone="paper" padding="lg" className="rounded-card">
        <p className="text-sm font-medium text-ink-soft">
          Scenarios directory screen placeholder.
        </p>
      </Card>
    </main>
  );
}

export default function AdminScenariosPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminScenariosContent />
    </Suspense>
  );
}
