import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isArcadeGameKey } from "@/lib/arcade";
import { ArcadePreview } from "./ArcadePreview";

async function Preview({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  if (!isArcadeGameKey(game)) notFound();
  return <ArcadePreview game={game} />;
}

/** /dev/arcade/shift-rush: a game without login. Scores are only pretend-saved. */
export default function ArcadePreviewPage({ params }: { params: Promise<{ game: string }> }) {
  return (
    <Suspense fallback={null}>
      <Preview params={params} />
    </Suspense>
  );
}
