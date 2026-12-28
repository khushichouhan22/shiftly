import { Suspense } from "react";
import { Card } from "@/components/ui";
import { AdminPageHeader } from "@/features/admin";
import { requireAdmin } from "@/server/admin/guard";
import AdminLoading from "../loading";

async function AdminBadgesContent() {
  await requireAdmin();

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Badges]"
        subtitle="Define achievement badges and unlock criteria."
      />
      <Card tone="paper" padding="lg" className="rounded-card">
        <p className="text-sm font-medium text-ink-soft">
          Badges management screen placeholder.
        </p>
      </Card>
    </main>
  );
}

export default function AdminBadgesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminBadgesContent />
    </Suspense>
  );
}
