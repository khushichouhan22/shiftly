"use client";

import { useRouter } from "next/navigation";
import { ScenarioEditorScreen } from "@/features/admin/content/ScenarioEditorScreen";
import type {
  AdminContentActionResult,
  AdminScenarioEditorData,
  DeleteScenarioInput,
  SaveScenarioInput,
  SetScenarioPublishedInput,
} from "@/features/admin/content/types";

interface ScenarioEditorClientProps {
  data: AdminScenarioEditorData;
  onSave: (input: SaveScenarioInput) => Promise<AdminContentActionResult>;
  onSetPublished: (
    input: SetScenarioPublishedInput,
  ) => Promise<AdminContentActionResult>;
  onDelete: (
    input: DeleteScenarioInput,
  ) => Promise<AdminContentActionResult>;
}

export function ScenarioEditorClient({
  data,
  onSave,
  onSetPublished,
  onDelete,
}: ScenarioEditorClientProps) {
  const router = useRouter();

  return (
    <ScenarioEditorScreen
      data={data}
      onSave={onSave}
      onSetPublished={onSetPublished}
      onDelete={onDelete}
      onDeleted={() => router.push("/admin/scenarios")}
    />
  );
}
