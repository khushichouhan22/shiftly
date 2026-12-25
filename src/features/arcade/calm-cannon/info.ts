import { CALM_CANNON_ART } from "@/assets/arcade/calm-cannon";
import type { ArcadeGameEntry } from "../types";

export const calmCannonInfo: Omit<ArcadeGameEntry, "key" | "Game"> = {
  howTo: [
    { art: CALM_CANNON_ART.howTo1, text: "First step" },
    { art: CALM_CANNON_ART.howTo2, text: "Second step" },
    { art: CALM_CANNON_ART.howTo3, text: "Third step" },
  ],
  keys: "Keyboard: to be written",
  tune: { root: 69, bpm: 114 },
};
