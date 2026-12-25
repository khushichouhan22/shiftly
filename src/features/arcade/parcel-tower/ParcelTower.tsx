"use client";

import { useEffect } from "react";
import type { ArcadeGameProps } from "../types";

/** Placeholder until the real game lands: scores by itself and ends after ten seconds. */
export function ParcelTower({ running, onHud, onEnd }: ArcadeGameProps) {
  useEffect(() => {
    if (!running) return;
    let score = 0;
    const id = setInterval(() => {
      score += 100;
      onHud({ score, combo: 1 + Math.floor(score / 500), hearts: 2, maxHearts: 3, progress: 1 - score / 2000 });
      if (score >= 2000) onEnd({ score, stats: [{ label: "Test", value: "1" }] });
    }, 500);
    return () => clearInterval(id);
  }, [running, onHud, onEnd]);
  return <div className="absolute inset-0 grid place-items-center text-2xl font-extrabold">ParcelTower</div>;
}
