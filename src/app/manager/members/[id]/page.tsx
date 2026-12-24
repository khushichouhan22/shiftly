import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Role } from "@/generated/prisma/client";
import { MemberDetailScreen } from "@/features/manager";
import { requireRole } from "@/server/auth/session";
import { loadManagerMemberDetail } from "@/server/manager/load";
import MemberDetailLoading from "./loading";

interface MemberPageProps {
  params: Promise<{ id: string }>;
}

async function MemberDetailContent({ params }: MemberPageProps) {
  const { id } = await params;
  const viewer = await requireRole(Role.MANAGER, Role.ADMIN);
  const detail = await loadManagerMemberDetail(viewer, id);
  if (!detail) {
    notFound();
  }
  return <MemberDetailScreen data={detail} />;
}

export default function ManagerMemberPage({ params }: MemberPageProps) {
  return (
    <Suspense fallback={<MemberDetailLoading />}>
      <MemberDetailContent params={params} />
    </Suspense>
  );
}
