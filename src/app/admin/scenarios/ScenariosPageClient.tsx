"use client";

import { useRouter } from "next/navigation";
import { ScenariosDirectoryScreen } from "@/features/admin/content/ScenariosDirectoryScreen";
import type {
  AdminContentActionResult,
  AdminScenariosDirectoryData,
  CreateScenarioDraftInput,
  DeleteScenarioInput,
  SetScenarioPublishedInput,
} from "@/features/admin/content/types";

interface ScenariosPageClientProps {
  data: AdminScenariosDirectoryData;
  onCreateDraft: (
    input: CreateScenarioDraftInput,
  ) => Promise<AdminContentActionResult>;
  onSetPublished: (
    input: SetScenarioPublishedInput,
  ) => Promise<AdminContentActionResult>;
  onDelete: (
    input: DeleteScenarioInput,
  ) => Promise<AdminContentActionResult>;
}

export function ScenariosPageClient({
  data,
  onCreateDraft,
  onSetPublished,
  onDelete,
}: ScenariosPageClientProps) {
  const router = useRouter();

  return (
    <ScenariosDirectoryScreen
      data={data}
      onCreateDraft={onCreateDraft}
      onSetPublished={onSetPublished}
      onDelete={onDelete}
      onScenarioCreated={(id) => router.push(`/admin/scenarios/${id}`)}
    />
  );
}
