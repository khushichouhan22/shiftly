import { Suspense } from "react";
import { Card } from "@/components/ui";
import { AdminPageHeader } from "@/features/admin";
import { requireAdmin } from "@/server/admin/guard";
import AdminLoading from "../loading";

async function AdminUsersContent() {
  await requireAdmin();

  return (
    <main className="w-full space-y-6">
      <AdminPageHeader
        title="[Users]"
        subtitle="Manage employees, managers, admins, and team assignments."
      />
      <Card tone="paper" padding="lg" className="rounded-card">
        <p className="text-sm font-medium text-ink-soft">
          Users directory screen placeholder.
        </p>
      </Card>
    </main>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminUsersContent />
    </Suspense>
  );
}
