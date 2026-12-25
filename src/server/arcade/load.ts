import "server-only";

import { ARCADE_KEYS, type ArcadeData } from "@/lib/arcade";
import type { Viewer } from "@/server/auth/session";
import { arcadeStore } from "./store";

/** Everything the arcade screens show. The games stay playable when scores cannot be read. */
export async function loadArcade(viewer: Viewer): Promise<ArcadeData> {
  try {
    return { avatarKey: viewer.avatarKey, ...(await arcadeStore.load(viewer.id)) };
  } catch (error) {
    console.error("Arcade scores could not be loaded", error);
    return {
      avatarKey: viewer.avatarKey,
      xpToday: 0,
      games: ARCADE_KEYS.map((key) => ({ key, best: 0, plays: 0, board: [] })),
    };
  }
}
