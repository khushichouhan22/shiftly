import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ShiftLoading } from "@/components/ui";
import { MiniGameArena } from "@/features/games";
import { isMiniGameKey } from "@/lib/games";
import { requireViewer } from "@/server/auth/session";
import {
  claimStreakChestAction,
  finishMiniGameRunAction,
  startMiniGameRunAction,
} from "@/server/games/actions";
import { loadGamePlayState } from "@/server/games/load";

interface GamePlayPageProps {
  params: Promise<{ game: string }>;
}

async function GamePlayContent({ params }: GamePlayPageProps) {
  const { game } = await params;
  if (!isMiniGameKey(game)) {
    notFound();
  }

  const viewer = await requireViewer();
  const state = await loadGamePlayState(viewer.id);

  return (
    <MiniGameArena
      gameKey={game}
      streakDays={state.streakDays}
      chestClaimedToday={state.chestClaimedToday}
      onStart={startMiniGameRunAction}
      onFinish={finishMiniGameRunAction}
      onClaimChest={claimStreakChestAction}
    />
  );
}

export default function GamePlayPage({ params }: GamePlayPageProps) {
  return (
    <Suspense fallback={<ShiftLoading />}>
      <GamePlayContent params={params} />
    </Suspense>
  );
}
