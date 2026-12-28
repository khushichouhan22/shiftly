import { Suspense } from "react";
import { Card } from "@/components/ui";
import { AdminPageHeader } from "@/features/admin";
import { requireAdmin } from "@/server/admin/guard";
import AdminLoading from "../loading";

async function AdminCategoriesContent() {
  await requireAdmin();

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Categories]"
        subtitle="Configure training modules, theme tokens, and display order."
      />
      <Card tone="paper" padding="lg" className="rounded-card">
        <p className="text-sm font-medium text-ink-soft">
          Categories management screen placeholder.
        </p>
      </Card>
    </main>
  );
}

export default function AdminCategoriesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminCategoriesContent />
    </Suspense>
  );
}
