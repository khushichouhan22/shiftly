import { Suspense } from "react";
import { AdminOverviewScreen } from "@/features/admin/overview";
import { requireAdmin } from "@/server/admin/guard";
import { loadAdminOverview } from "@/server/admin/overview";
import AdminLoading from "./loading";

async function AdminOverviewContent() {
  await requireAdmin();
  const data = await loadAdminOverview();

  return <AdminOverviewScreen data={data} />;
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminOverviewContent />
    </Suspense>
  );
}
