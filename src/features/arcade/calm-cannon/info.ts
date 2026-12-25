import { CALM_CANNON_ART } from "@/assets/arcade/calm-cannon";
import type { ArcadeGameEntry } from "../types";

export const calmCannonInfo: Omit<ArcadeGameEntry, "key" | "Game"> = {
  howTo: [
    { art: CALM_CANNON_ART.howTo1, text: "Aim and shoot to match three same moods." },
    { art: CALM_CANNON_ART.howTo2, text: "Hanging bubbles drop away for extra calm points." },
    { art: CALM_CANNON_ART.howTo3, text: "Fill the sun meter to clear big groups." },
  ],
  keys: "Keyboard: Left/Right aim, Space/Up shoot, Down swaps",
  tune: { root: 69, bpm: 114 },
};
