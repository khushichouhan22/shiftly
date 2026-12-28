import { Suspense } from "react";
import { Card } from "@/components/ui";
import { AdminPageHeader } from "@/features/admin";
import { requireAdmin } from "@/server/admin/guard";
import AdminLoading from "../../loading";

interface ScenarioDetailPageProps {
  params: Promise<{ id: string }>;
}

async function AdminScenarioDetailContent({ params }: ScenarioDetailPageProps) {
  await requireAdmin();
  const { id } = await params;

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        breadcrumbs={[
          { label: "Scenarios", href: "/admin/scenarios" },
          { label: id },
        ]}
        title="Scenario [editor]"
        subtitle={`Scenario ID: ${id}`}
      />
      <Card tone="paper" padding="lg" className="rounded-card">
        <p className="text-sm font-medium text-ink-soft">
          Scenario detail &amp; step editor placeholder.
        </p>
      </Card>
    </main>
  );
}

export default function AdminScenarioDetailPage({
  params,
}: ScenarioDetailPageProps) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminScenarioDetailContent params={params} />
    </Suspense>
  );
}
