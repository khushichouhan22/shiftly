import dynamic from "next/dynamic";
import type { ArcadeGameKey } from "@/lib/arcade";
import { calmCannonInfo } from "./calm-cannon/info";
import { parcelTowerInfo } from "./parcel-tower/info";
import { shiftRushInfo } from "./shift-rush/info";
import type { ArcadeGameEntry } from "./types";

/** Each game's code is loaded only when it is opened, and only in the browser. */
const ShiftRush = dynamic(() => import("./shift-rush/ShiftRush").then((m) => m.ShiftRush), { ssr: false });
const ParcelTower = dynamic(() => import("./parcel-tower/ParcelTower").then((m) => m.ParcelTower), { ssr: false });
const CalmCannon = dynamic(() => import("./calm-cannon/CalmCannon").then((m) => m.CalmCannon), { ssr: false });

export const ARCADE_ENTRIES: Readonly<Record<ArcadeGameKey, ArcadeGameEntry>> = {
  "shift-rush": { key: "shift-rush", Game: ShiftRush, ...shiftRushInfo },
  "parcel-tower": { key: "parcel-tower", Game: ParcelTower, ...parcelTowerInfo },
  "calm-cannon": { key: "calm-cannon", Game: CalmCannon, ...calmCannonInfo },
};
