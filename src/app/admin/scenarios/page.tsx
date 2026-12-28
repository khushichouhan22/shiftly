import { Suspense } from "react";
import {
  createScenarioDraftAction,
  deleteScenarioAction,
  loadAdminScenariosDirectory,
  setScenarioPublishedAction,
} from "@/server/admin/content";
import AdminLoading from "../loading";
import { ScenariosPageClient } from "./ScenariosPageClient";

async function AdminScenariosContent() {
  const data = await loadAdminScenariosDirectory();

  return (
    <ScenariosPageClient
      data={data}
      onCreateDraft={createScenarioDraftAction}
      onSetPublished={setScenarioPublishedAction}
      onDelete={deleteScenarioAction}
    />
  );
}

export default function AdminScenariosPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AdminScenariosContent />
    </Suspense>
  );
}
