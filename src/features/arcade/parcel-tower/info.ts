import { PARCEL_TOWER_ART } from "@/assets/arcade/parcel-tower";
import type { ArcadeGameEntry } from "../types";

export const parcelTowerInfo: Omit<ArcadeGameEntry, "key" | "Game"> = {
  howTo: [
    { art: PARCEL_TOWER_ART.howTo1, text: "Tap anywhere to drop the swinging parcel." },
    { art: PARCEL_TOWER_ART.howTo2, text: "Land dead centre for streaks and wider boxes." },
    { art: PARCEL_TOWER_ART.howTo3, text: "Watch the wind and grab balloon slows." },
  ],
  keys: "Keyboard: Space, Enter, or Down arrow to drop.",
  tune: { root: 65, bpm: 104 },
};
