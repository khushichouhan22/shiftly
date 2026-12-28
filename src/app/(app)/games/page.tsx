import { Suspense } from "react";
import { GamesHub } from "@/features/games";
import { requireViewer } from "@/server/auth/session";
import { loadGamesHub } from "@/server/games/load";
import GamesLoading from "./loading";

async function GamesContent() {
  const viewer = await requireViewer();
  const summary = await loadGamesHub(viewer.id);
  return <GamesHub summary={summary} />;
}

export default function GamesPage() {
  return (
    <Suspense fallback={<GamesLoading />}>
      <GamesContent />
    </Suspense>
  );
}
