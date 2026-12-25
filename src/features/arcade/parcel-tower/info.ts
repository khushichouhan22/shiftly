import { PARCEL_TOWER_ART } from "@/assets/arcade/parcel-tower";
import type { ArcadeGameEntry } from "../types";

export const parcelTowerInfo: Omit<ArcadeGameEntry, "key" | "Game"> = {
  howTo: [
    { art: PARCEL_TOWER_ART.howTo1, text: "First step" },
    { art: PARCEL_TOWER_ART.howTo2, text: "Second step" },
    { art: PARCEL_TOWER_ART.howTo3, text: "Third step" },
  ],
  keys: "Keyboard: to be written",
  tune: { root: 65, bpm: 104 },
};
