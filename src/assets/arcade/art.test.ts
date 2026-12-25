import { describe, expect, it } from "vitest";
import { BUDDY_KEYS } from "../stickers";
import { artDocument, type ArtDef } from "./art";
import { CALM_CANNON_ART } from "./calm-cannon";
import { PARCEL_TOWER_ART } from "./parcel-tower";
import { buddyArt, CUSTOMER_LOOKS, customerArt, MOODS } from "./people";
import { SHIFT_RUSH_ART } from "./shift-rush";

const people: Record<string, ArtDef> = {};
for (const look of CUSTOMER_LOOKS) for (const mood of MOODS) people[`${look}-${mood}`] = customerArt(look, mood);
for (const buddy of BUDDY_KEYS) people[buddy] = buddyArt(buddy);

const SETS: Record<string, Record<string, ArtDef>> = {
  people,
  "shift-rush": SHIFT_RUSH_ART,
  "parcel-tower": PARCEL_TOWER_ART,
  "calm-cannon": CALM_CANNON_ART,
};

/**
 * Art drawn on a canvas is loaded as an SVG image, which is strict XML: a repeated attribute or an
 * unknown gradient that inline SVG forgives makes the whole picture disappear.
 */
describe.each(Object.entries(SETS))("%s art", (_set, art) => {
  it.each(Object.entries(art))("%s is valid on a canvas", (_name, def) => {
    const doc = new DOMParser().parseFromString(artDocument(def, 16, 100), "image/svg+xml");
    expect(doc.querySelector("parsererror")?.textContent ?? "").toBe("");
    const ids = [...doc.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [, id] of artDocument(def, 16, 100).matchAll(/url\(#([\w-]+)\)/g)) expect(ids).toContain(id);
  });
});
