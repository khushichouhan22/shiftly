import type { ArtDef } from "./art";
import { customerArt } from "./people";

/** All art of this game. `cover` is the picture on the arcade page. */
export const PARCEL_TOWER_ART = {
  cover: customerArt("tuft", "happy"),
  howTo1: customerArt("bun", "calm"),
  howTo2: customerArt("cap", "angry"),
  howTo3: customerArt("bow", "furious"),
} satisfies Record<string, ArtDef>;
