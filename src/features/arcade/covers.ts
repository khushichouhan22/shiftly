import type { ArtDef } from "@/assets/arcade/art";
import { CALM_CANNON_ART } from "@/assets/arcade/calm-cannon";
import { PARCEL_TOWER_ART } from "@/assets/arcade/parcel-tower";
import { SHIFT_RUSH_ART } from "@/assets/arcade/shift-rush";
import type { ArcadeGameKey } from "@/lib/arcade";

/** The picture of each game on its card. */
export const COVERS: Readonly<Record<ArcadeGameKey, ArtDef>> = {
  "shift-rush": SHIFT_RUSH_ART.cover,
  "parcel-tower": PARCEL_TOWER_ART.cover,
  "calm-cannon": CALM_CANNON_ART.cover,
};
export const TONE_BG = { lime: "bg-lime", lav: "bg-lav", peach: "bg-peach", sky: "bg-sky" } as const;
