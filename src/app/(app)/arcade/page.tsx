import type { Metadata } from "next";
import { Suspense } from "react";
import { ArcadeHub } from "@/features/arcade";
import { loadArcade } from "@/server/arcade/load";
import { requireViewer } from "@/server/auth/session";
import ArcadeLoading from "./loading";

export const metadata: Metadata = { title: "Arcade" };

async function ArcadeContent() {
  const viewer = await requireViewer();
  return <ArcadeHub data={await loadArcade(viewer)} />;
}

export default function ArcadePage() {
  return (
    <Suspense fallback={<ArcadeLoading />}>
      <ArcadeContent />
    </Suspense>
  );
}
