import { SHIFT_RUSH_ART } from "@/assets/arcade/shift-rush";
import type { ArcadeGameEntry } from "../types";

export const shiftRushInfo: Omit<ArcadeGameEntry, "key" | "Game"> = {
  howTo: [
    { art: SHIFT_RUSH_ART.howTo1, text: "First step" },
    { art: SHIFT_RUSH_ART.howTo2, text: "Second step" },
    { art: SHIFT_RUSH_ART.howTo3, text: "Third step" },
  ],
  keys: "Keyboard: to be written",
  tune: { root: 67, bpm: 126 },
};
