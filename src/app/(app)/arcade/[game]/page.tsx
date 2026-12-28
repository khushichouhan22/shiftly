import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShiftLoading } from "@/components/ui";
import { ArcadeGameScreen } from "@/features/arcade";
import { isArcadeGameKey } from "@/lib/arcade";
import { finishRunAction, startRunAction } from "@/server/arcade/actions";
import { loadArcade } from "@/server/arcade/load";
import { requireViewer } from "@/server/auth/session";

interface ArcadeGamePageProps {
  params: Promise<{ game: string }>;
}

async function ArcadeGameContent({ params }: ArcadeGamePageProps) {
  const { game } = await params;
  if (!isArcadeGameKey(game)) notFound();
  const viewer = await requireViewer();
  return <ArcadeGameScreen game={game} data={await loadArcade(viewer)} onStart={startRunAction} onFinish={finishRunAction} />;
}

export default function ArcadeGamePage({ params }: ArcadeGamePageProps) {
  return (
    <Suspense fallback={<ShiftLoading />}>
      <ArcadeGameContent params={params} />
    </Suspense>
  );
}
