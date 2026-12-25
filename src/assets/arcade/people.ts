import { BUDDIES, STICKER_VIEWBOX, stickerBody, type BuddyKey, type StickerPose } from "../stickers";
import { INK, type Gradient } from "../svg-art";
import type { ArtDef } from "./art";

/** How a customer feels, from best to worst. */
export const MOODS = ["happy", "calm", "worried", "angry", "furious"] as const;
export type Mood = (typeof MOODS)[number];

export const CUSTOMER_LOOKS = ["tuft", "bun", "cap", "glasses", "bow", "beanie", "bob", "sunhat"] as const;
export type CustomerLook = (typeof CUSTOMER_LOOKS)[number];

const VERT = 'x1="0" y1="0" x2="0.35" y2="1"';
const skin = (a: string, b: string): Gradient => ({ kind: "linear", attrs: VERT, stops: [[0, a], [1, b]] });

const SKINS: Record<CustomerLook, Gradient> = {
  tuft: skin("#FCE4D2", "#F2B58C"),
  bun: skin("#E9E4FF", "#B5A8F3"),
  cap: skin("#DCE9FA", "#97BAE6"),
  glasses: skin("#F1F6B0", "#C9D42F"),
  bow: skin("#FFE3DB", "#F5A892"),
  beanie: skin("#FFF0C9", "#F5C65B"),
  bob: skin("#FFFFFF", "#E3D8CA"),
  sunhat: skin("#D9F0DF", "#93CDA5"),
};
const FURIOUS = skin("#FF9C86", "#E0352B");
const FLUSHED = skin("#FFD0BF", "#F4856B");

const BODY = "M40 118c-8-24-13-58 4-80 13-17 41-15 48 8 7 22 2 52-4 72l-11-1-3-11-14 1-2 11z";

const ARMS: Record<Mood, string> = {
  happy: `<path d="M39 72c-9-8-14-20-16-32"/><path d="M89 68c9-8 13-19 15-31"/>`,
  calm: `<path d="M37 84c-6 6-8 14-7 21"/><path d="M89 84c6 6 8 14 7 21"/>`,
  worried: `<path d="M37 86c-3 8 2 12 11 8"/><path d="M89 86c3 8-2 12-11 8"/>`,
  angry: `<path d="M37 80c-13 2-14 14-1 18"/><path d="M89 80c13 2 14 14 1 18"/>`,
  furious: `<path d="M38 76c-12-3-18-14-16-26"/><path d="M89 74c12-3 18-14 16-26"/><circle cx="22" cy="46" r="5.5" fill="url(#gSkin)"/><circle cx="105" cy="44" r="5.5" fill="url(#gSkin)"/>`,
};

const FACES: Record<Mood, string> = {
  happy: `<path d="M50 62q5-7 10 0M69 62q5-7 10 0"/><path d="M55 71q9.5 12 19 0z" fill="#FFFFFF"/>`,
  calm: `<path d="M55 58v5M74 58v5" stroke-width="5"/><path d="M58 73q6.500 5 13 0"/>`,
  worried: `<path d="M55 60v4.500M74 60v4.500" stroke-width="5"/><path d="M48 54l9-4M81 54l-9-4"/><path d="M57 77q3.500-5 7.500-1.500t7.500-1.500"/>`,
  angry: `<path d="M56 62v4M73 62v4" stroke-width="5"/><path d="M48 54l12 4.500M81 54l-12 4.500"/><path d="M57 78q7.500-7 15 0"/>`,
  furious: `<path d="M56 62v4M73 62v4" stroke-width="5"/><path d="M47 52l13 7M82 52l-13 7"/><path d="M55 73h19v8H55z" fill="#FFFFFF" stroke-width="3"/><path d="M61.500 73v8M68 73v8" stroke-width="2.500"/>`,
};

const line = `fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
const HATS: Record<CustomerLook, string> = {
  tuft: `<g ${line}><path stroke-width="3.500" d="M62 28c-2-7 1-12 7-14M68 27c1-6 6-9 11-9M56 30c-5-4-6-9-4-13"/></g>`,
  bun: `<g ${line}><circle cx="68" cy="19" r="9" fill="${INK}"/><path d="M45 40c4-18 40-19 46 3-14-9-32-9-46-3z" fill="${INK}"/></g>`,
  cap: `<g ${line}><path d="M44 41c2-23 45-25 49 2z" fill="url(#gRed)"/><path d="M88 42c8-1 15 0 19 3" fill="none"/></g>`,
  glasses: `<g ${line}><path d="M47 39c3-14 36-17 42 1-13-6-28-6-42-1z" fill="${INK}"/></g>`,
  bow: `<g ${line}><path d="M82 30l-11-8v16z" fill="url(#gLavTop)"/><path d="M82 30l11-8v16z" fill="url(#gLavTop)"/><circle cx="82" cy="30" r="3.500" fill="url(#gPurple)"/></g>`,
  beanie: `<g ${line}><path d="M44 40c0-26 48-28 49 1z" fill="url(#gPurple)"/><path d="M42 41c16-6 36-6 53 1l-1 6c-16-6-35-6-51-1z" fill="url(#gLavTop)"/><circle cx="68" cy="15" r="6" fill="#FFFFFF"/></g>`,
  bob: `<g ${line}><path d="M41 74c-8-22-4-52 26-52s34 28 27 51c-6-5-6-17-8-27-13 3-25 2-36-4-5 8-6 22-9 32z" fill="url(#gCoral)"/></g>`,
  sunhat: `<g ${line}><path d="M50 36c1-20 36-21 38 1z" fill="url(#gGold)"/><path d="M33 42c18-10 54-10 71 1-18 5-52 5-71-1z" fill="url(#gGold)"/><path d="M50 36c12-4 26-4 38 1" stroke="#E0352B" stroke-width="4"/></g>`,
};
const GLASSES = `<g ${line}><circle cx="55" cy="61" r="9" fill="#FFFFFF" fill-opacity=".55"/><circle cx="74" cy="61" r="9" fill="#FFFFFF" fill-opacity=".55"/><path d="M64 61h1"/></g>`;

const EXTRAS: Record<Mood, string> = {
  happy: `<path d="M47 71q3-2 5 0M77 71q3-2 5 0" fill="none" stroke="#E0352B" stroke-width="4" stroke-linecap="round" opacity=".45"/>`,
  calm: "",
  worried: `<path d="M94 48c5 7 4 11 0 11s-5-4 0-11z" fill="url(#gBlue)" stroke="${INK}" stroke-width="2.500"/>`,
  angry: `<path d="M96 34l8-3M97 41l9 1M93 28l5-7" fill="none" stroke="#E0352B" stroke-width="4" stroke-linecap="round"/>`,
  furious: `<g fill="#FFFFFF" stroke="${INK}" stroke-width="2.500"><path d="M33 34a6 6 0 0 1-2-11 7 7 0 0 1 12-4 6 6 0 0 1 2 11z"/><path d="M95 32a6 6 0 0 1-2-11 7 7 0 0 1 12-4 6 6 0 0 1 2 11z"/></g>`,
};

/** A customer: our sticker character in colour, with a face that shows the mood. */
export function customerArt(look: CustomerLook, mood: Mood): ArtDef {
  return {
    w: 128,
    h: 128,
    gradients: { gSkin: mood === "furious" ? FURIOUS : mood === "angry" ? FLUSHED : SKINS[look] },
    body: `<g filter="url(#sticker)"><g fill="none" stroke="${INK}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round">
      <path d="${BODY}" fill="url(#gSkin)"/>
      <path d="M50 40c-7 14-7 34-4 52" stroke="#FFFFFF" stroke-width="5" opacity=".5"/>
      ${ARMS[mood]}${look === "glasses" ? GLASSES : ""}${FACES[mood]}</g>${HATS[look]}${EXTRAS[mood]}</g>`,
  };
}

/** The player's own buddy (same art as `Sticker`), for canvas scenes. */
export function buddyArt(buddy: BuddyKey, pose?: StickerPose): ArtDef {
  const [, , w = 120, h = 130] = STICKER_VIEWBOX.split(" ").map(Number);
  const b = BUDDIES[buddy];
  return { w, h, body: stickerBody(pose ?? b.pose, b.accessory) };
}
