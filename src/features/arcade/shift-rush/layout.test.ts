import { describe, expect, it } from "vitest";
import { computeLayout } from "./layout";

const SCREENS = [
  [360, 640],
  [390, 844],
  [667, 375],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
] as const;

describe("Shift Rush layout", () => {
  it.each(SCREENS)("gives all six customers their own place on %i x %i", (width, height) => {
    const l = computeLayout(width, height, 96);
    l.spots.forEach((a, i) => {
      expect(a.x - l.custSize * 0.4).toBeGreaterThanOrEqual(0);
      expect(a.x + l.custSize * 0.4).toBeLessThanOrEqual(width);
      expect(a.y).toBeLessThan(l.stations.parcel.y);
      for (const b of l.spots.slice(i + 1)) {
        expect(Math.max(Math.abs(a.x - b.x) / 0.6, Math.abs(a.y - b.y) / 0.55)).toBeGreaterThan(l.custSize);
      }
    });
  });
});
