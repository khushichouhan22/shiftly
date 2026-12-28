import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  deleteScenarioAction,
  loadAdminScenarioEditor,
  saveScenarioAction,
  setScenarioPublishedAction,
} from "@/server/admin/content";
import AdminLoading from "../../loading";
import { ScenarioEditorClient } from "./ScenarioEditorClient";

interface ScenarioDetailPageProps {
  params: Promise<{ id: string }>;
}

async function AdminScenarioDetailContent({ params }: ScenarioDetailPageProps) {
  const { id } = await params;
  const data = await loadAdminScenarioEditor(id);

  if (!data) {
    notFound();
  }

  return (
    <ScenarioEditorClient
      data={data}
      onSave={saveScenarioAction}
      onSetPublished={setScenarioPublishedAction}
      onDelete={deleteScenarioAction}
    />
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
