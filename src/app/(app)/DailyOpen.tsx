import { activityRepo } from "@/data";
import { buildCelebrations, type CelebrationEvent } from "@/lib/celebrations";
import { getViewer } from "@/server/auth/session";
import { DailyCelebrations } from "./DailyCelebrations";

export async function DailyOpen() {
  const viewer = await getViewer();
  if (!viewer) return null;

  let celebrations: CelebrationEvent[] = [];
  try {
    const res = await activityRepo.record(viewer.id, { type: "daily_open" });
    celebrations = buildCelebrations({
      stageUps: res.stageUps,
      leveledUp: res.leveledUp,
    });
  } catch (err) {
    console.error("[activity] Failed to record daily open:", err);
  }

  return celebrations.length > 0 ? <DailyCelebrations events={celebrations} /> : null;
}
