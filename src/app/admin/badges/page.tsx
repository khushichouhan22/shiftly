import { Suspense } from "react";
import { AdminBadgesScreen } from "@/features/admin/badges";
import {
  createBadgeAction,
  deleteBadgeAction,
  loadAdminBadges,
  updateBadgeAction,
} from "@/server/admin/badges";
import { requireAdmin } from "@/server/admin/guard";
import AdminLoading from "../loading";

async function AdminBadgesContent() {
  await requireAdmin();
  const data = await loadAdminBadges();

  return (
    <AdminBadgesScreen
      initialBadges={data.badges}
      onCreateBadge={createBadgeAction}
      onUpdateBadge={updateBadgeAction}
      onDeleteBadge={deleteBadgeAction}
    />
  );
}

export default function AdminBadgesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminBadgesContent />
    </Suspense>
  );
}
