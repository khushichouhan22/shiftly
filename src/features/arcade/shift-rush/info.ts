import { SHIFT_RUSH_ART } from "@/assets/arcade/shift-rush";
import type { ArcadeGameEntry } from "../types";

export const shiftRushInfo: Omit<ArcadeGameEntry, "key" | "Game"> = {
  howTo: [
    { art: SHIFT_RUSH_ART.howTo1, text: "Drag each customer to the desk they need." },
    { art: SHIFT_RUSH_ART.howTo2, text: "Rest angry customers on the calm lime sofa." },
    { art: SHIFT_RUSH_ART.howTo3, text: "Calm the giant furious boss at the end." },
  ],
  keys: "Drag or tap customers and desks, or use Left/Right and 1-4",
  tune: { root: 67, bpm: 126 },
};
