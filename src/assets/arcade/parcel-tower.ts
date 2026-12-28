import type { Gradient } from "../svg-art";
import type { ArtDef } from "./art";
import { buddyArt, customerArt } from "./people";

const DIAG = 'x1="0" y1="0" x2="1" y2="1"';
const VERT = 'x1="0" y1="0" x2="0" y2="1"';

const COVER_BUDDY = buddyArt("buddy-1", "cheer");
const COVER_DRIVER = customerArt("cap", "happy");

const gCardFront: Gradient = { kind: "linear", attrs: DIAG, stops: [[0, "#F2C39B"], [0.6, "#DCA06E"], [1, "#B87846"]] };
const gCardTop: Gradient = { kind: "linear", attrs: DIAG, stops: [[0, "#FAE0C5"], [1, "#EBC099"]] };
const gTape: Gradient = { kind: "linear", attrs: VERT, stops: [[0, "#FFF5D6"], [1, "#EBD08F"]] };

const COVER_GRADIENTS: Record<string, Gradient> = {
  gCoverSky: { kind: "linear", attrs: VERT, stops: [[0, "#A9C7EC"], [0.58, "#D6E5F7"], [1, "#FCE4D2"]] },
  gCardFront,
  gCardTop,
  gTape,
  gStreet: { kind: "linear", attrs: VERT, stops: [[0, "#E6DDD0"], [1, "#D1C3B0"]] },
  gSkinDriver: COVER_DRIVER.gradients?.gSkin ?? { kind: "linear", attrs: DIAG, stops: [[0, "#DCE9FA"], [1, "#97BAE6"]] },
};

const HOW_GRADIENTS: Record<string, Gradient> = {
  gCardFront,
  gCardTop,
  gTape,
};

/** All SVG art for Parcel Tower. `cover` is the card on the arcade page; `howTo1..3` appear on the start screen. */
export const PARCEL_TOWER_ART = {
  cover: {
    w: 320,
    h: 200,
    gradients: COVER_GRADIENTS,
    body: `
      <rect x="0" y="0" width="320" height="200" fill="url(#gCoverSky)"/>
      <circle cx="268" cy="40" r="24" fill="#FFF5D6" opacity=".85"/>
      <g fill="#FFFFFF" opacity=".82">
        <path d="M22 52a12 12 0 0 1 8-22 16 16 0 0 1 30-2 11 11 0 0 1 6 24z"/>
        <path d="M214 68a10 10 0 0 1 6-18 14 14 0 0 1 26-2 10 10 0 0 1 5 20z"/>
      </g>
      <path d="M0 154q65-18 135-6t185-4v56H0z" fill="#EBD7C3"/>
      <rect x="14" y="128" width="64" height="44" rx="8" fill="#FCE4D2"/>
      <path d="M10 130l36-18 36 18z" fill="url(#gCoral)"/>
      <rect x="0" y="170" width="320" height="30" fill="url(#gStreet)"/>

      <g filter="url(#drop)">
        <rect x="234" y="138" width="66" height="34" rx="10" fill="url(#gWhite)"/>
        <path d="M280 144h15c4 0 7 4 7 9v19h-22z" fill="url(#gBlue)"/>
        <rect x="242" y="148" width="28" height="10" rx="4" fill="url(#gCoral)"/>
        <circle cx="250" cy="173" r="8" fill="#3B0D12"/>
        <circle cx="250" cy="173" r="3.5" fill="#F2ECE3"/>
        <circle cx="288" cy="173" r="8" fill="#3B0D12"/>
        <circle cx="288" cy="173" r="3.5" fill="#F2ECE3"/>
      </g>

      <g filter="url(#drop)">
        <rect x="108" y="148" width="96" height="28" rx="6" fill="url(#gCardFront)"/>
        <polygon points="108,148 118,141 194,141 204,148" fill="url(#gCardTop)"/>
        <rect x="149" y="148" width="14" height="28" fill="url(#gTape)" opacity=".9"/>

        <rect x="114" y="120" width="84" height="28" rx="6" fill="url(#gBlue)"/>
        <polygon points="114,120 123,113 189,113 198,120" fill="#CFE2FA"/>
        <rect x="150" y="120" width="12" height="28" fill="url(#gWhite)" opacity=".65"/>

        <rect x="117" y="92" width="78" height="28" rx="6" fill="url(#gLavL)"/>
        <polygon points="117,92 126,85 186,85 195,92" fill="url(#gLavTop)"/>
        <rect x="150" y="92" width="12" height="28" fill="url(#gCoral)"/>

        <rect x="120" y="64" width="72" height="28" rx="6" fill="url(#gGold)"/>
        <polygon points="120,64 128,57 184,57 192,64" fill="#FFF1BA"/>
        <ellipse cx="136" cy="74" rx="5" ry="9" fill="#FFFFFF" opacity=".45" filter="url(#soft)"/>
      </g>

      <g>
        <path d="M210 0v22l44 18" fill="none" stroke="url(#gCoral)" stroke-width="10" stroke-linecap="round"/>
        <circle cx="254" cy="40" r="8" fill="url(#gGold)"/>
        <line x1="254" y1="44" x2="246" y2="74" stroke="#7A5A5D" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M236 78c4-7 16-7 20 0" fill="none" stroke="url(#gGoldEdge)" stroke-width="4" stroke-linecap="round"/>
        <g filter="url(#drop)">
          <rect x="218" y="80" width="56" height="24" rx="5" fill="url(#gLime)"/>
          <polygon points="218,80 225,74 267,74 274,80" fill="#F2F7A4"/>
          <rect x="241" y="80" width="10" height="24" fill="url(#gTape)"/>
        </g>
        <line x1="234" y1="74" x2="228" y2="48" stroke="#7A5A5D" stroke-width="1.5"/>
        <line x1="258" y1="74" x2="262" y2="44" stroke="#7A5A5D" stroke-width="1.5"/>
        <ellipse cx="226" cy="40" rx="8" ry="10" fill="url(#gRed)"/>
        <ellipse cx="263" cy="36" rx="8" ry="10" fill="url(#gPurple)"/>
      </g>

      <svg x="131" y="14" width="50" height="54" viewBox="0 0 120 130">${COVER_BUDDY.body}</svg>
      <svg x="198" y="118" width="56" height="56" viewBox="0 0 128 128">${COVER_DRIVER.body.replaceAll("url(#gSkin)", "url(#gSkinDriver)")}</svg>
    `,
  },

  howTo1: {
    w: 100,
    h: 100,
    gradients: HOW_GRADIENTS,
    body: `
      <path d="M50 4v14" stroke="url(#gGoldEdge)" stroke-width="5" stroke-linecap="round"/>
      <circle cx="50" cy="18" r="5" fill="url(#gCoral)"/>
      <path d="M50 20L36 42" stroke="#7A5A5D" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M26 44c5-7 15-7 20 0" fill="none" stroke="url(#gGoldEdge)" stroke-width="3.5" stroke-linecap="round"/>
      <g filter="url(#drop)">
        <rect x="14" y="45" width="44" height="22" rx="5" fill="url(#gCardFront)"/>
        <polygon points="14,45 20,40 52,40 58,45" fill="url(#gCardTop)"/>
        <rect x="32" y="45" width="8" height="22" fill="url(#gTape)"/>
      </g>
      <path d="M62 46c10 0 18-4 22-10" fill="none" stroke="url(#gCoral)" stroke-width="4" stroke-linecap="round"/>
      <path d="M77 33l9 1-2 9" fill="none" stroke="url(#gCoral)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="26" y="76" width="48" height="16" rx="4" fill="url(#gBlue)"/>
    `,
  },

  howTo2: {
    w: 100,
    h: 100,
    gradients: HOW_GRADIENTS,
    body: `
      <g filter="url(#drop)">
        <rect x="20" y="60" width="60" height="24" rx="6" fill="url(#gLavL)"/>
        <polygon points="20,60 27,54 73,54 80,60" fill="url(#gLavTop)"/>
        <rect x="20" y="34" width="60" height="24" rx="6" fill="url(#gGold)"/>
        <polygon points="20,34 27,28 73,28 80,34" fill="#FFF1BA"/>
        <ellipse cx="34" cy="43" rx="4" ry="7" fill="#FFFFFF" opacity=".5" filter="url(#soft)"/>
      </g>
      <path d="M16 59h68" stroke="#FFF5D6" stroke-width="4" stroke-linecap="round"/>
      <path d="M50 8l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="url(#gGold)"/>
      <path d="M16 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="url(#gLime)"/>
      <path d="M84 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="url(#gLime)"/>
    `,
  },

  howTo3: {
    w: 100,
    h: 100,
    gradients: HOW_GRADIENTS,
    body: `
      <path d="M12 52a9 9 0 0 1 5-16 12 12 0 0 1 22-2 8 8 0 0 1 4 18z" fill="#FFFFFF" opacity=".9"/>
      <g filter="url(#drop)">
        <rect x="26" y="70" width="48" height="20" rx="5" fill="url(#gCardFront)"/>
        <rect x="28" y="50" width="44" height="20" rx="5" fill="url(#gBlue)"/>
        <rect x="30" y="30" width="40" height="20" rx="5" fill="url(#gGold)"/>
        <polygon points="30,30 36,25 64,25 70,30" fill="#FFF1BA"/>
      </g>
      <line x1="72" y1="36" x2="80" y2="20" stroke="#7A5A5D" stroke-width="2"/>
      <ellipse cx="82" cy="14" rx="8" ry="10" fill="url(#gRed)"/>
      <ellipse cx="79" cy="11" rx="2" ry="3.5" fill="#FFFFFF" opacity=".5"/>
      <path d="M50 8l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="url(#gLime)"/>
    `,
  },
} satisfies Record<string, ArtDef>;

/** Soft 3D colour palettes for parcels and world height zones (kept here so `src/features/` stays hex-free). */
export const PARCEL_PALETTES = {
  cardboard: {
    frontTop: "#F2C39B",
    frontMid: "#DCA06E",
    frontBot: "#B87846",
    topLeft: "#FAE0C5",
    topRight: "#E8BA90",
    tapeTop: "#FFF6D9",
    tapeBot: "#EAD090",
    labelBg: "#FBF7F0",
    labelInk: "#7A5A5D",
    shadow: "#8F562B",
  },
  lav: {
    frontTop: "#CEC5FA",
    frontMid: "#B5A8F3",
    frontBot: "#8B7BE0",
    topLeft: "#EAE5FF",
    topRight: "#CFC6FB",
    tapeTop: "#FF8F75",
    tapeBot: "#E0352B",
    labelBg: "#FFF5F2",
    labelInk: "#C2412A",
    shadow: "#5E4EB8",
  },
  sky: {
    frontTop: "#C5DDF9",
    frontMid: "#99BFEF",
    frontBot: "#6898DA",
    topLeft: "#E6F1FD",
    topRight: "#BDD6F6",
    tapeTop: "#FFFFFF",
    tapeBot: "#DDE6F2",
    labelBg: "#FBF7F0",
    labelInk: "#3665AD",
    shadow: "#3C6AB3",
  },
  peach: {
    frontTop: "#FCD9C0",
    frontMid: "#F5B88E",
    frontBot: "#DF8B58",
    topLeft: "#FFF0E4",
    topRight: "#F9CDA8",
    tapeTop: "#FFF7DF",
    tapeBot: "#F5B83D",
    labelBg: "#FBF7F0",
    labelInk: "#A85627",
    shadow: "#B56130",
  },
  lime: {
    frontTop: "#E8F078",
    frontMid: "#D4DE3A",
    frontBot: "#9AA618",
    topLeft: "#F6FAB3",
    topRight: "#DCE655",
    tapeTop: "#FFFFFF",
    tapeBot: "#E6EED1",
    labelBg: "#FBF7F0",
    labelInk: "#5C660D",
    shadow: "#6E780E",
  },
  gold: {
    frontTop: "#FFE894",
    frontMid: "#F5B83D",
    frontBot: "#C47F12",
    topLeft: "#FFF6CC",
    topRight: "#FFD966",
    tapeTop: "#FFFDF0",
    tapeBot: "#FFE082",
    labelBg: "#FFF9E2",
    labelInk: "#9A5F0A",
    shadow: "#8F5606",
  },
} as const;

export const SCENE_COLORS = {
  /** Sky gradient stops [top, bottom] for each height zone. */
  zones: [
    { minFloor: 0, top: "#FCE4D2", bot: "#F7C9A8", cloud: "#FFF8F0" }, // 0-9 peach morning
    { minFloor: 10, top: "#7DB0EC", bot: "#D6E5F7", cloud: "#FFFFFF" }, // 10-24 sky blue
    { minFloor: 25, top: "#5F96DF", bot: "#C9E0FA", cloud: "#FFFFFF" }, // 25-39 clouds
    { minFloor: 40, top: "#6A56B8", bot: "#F7B59E", cloud: "#F8D8EB" }, // 40-59 lav sunset
    { minFloor: 60, top: "#1B0B1B", bot: "#3B1B46", cloud: "#6B5784" }, // 60+ deep ink night
  ],
  crane: {
    armLight: "#FFA58C",
    armMid: "#F26B4F",
    armDark: "#C2412A",
    jointLight: "#FFE48A",
    jointDark: "#C47F12",
    rope: "#7A5A5D",
    windsockA: "#F26B4F",
    windsockB: "#FFF7EB",
  },
  street: {
    ground: "#E6DDD0",
    curb: "#D9CDBB",
    hillBack: "#EBD6C3",
    hillMid: "#E3C4A8",
    warehouseWall: "#FBF7F0",
    warehouseRoof: "#F26B4F",
    warehouseDoor: "#B5A8F3",
    houseWalls: ["#FCE4D2", "#DED8FB", "#D6E5F7", "#F2F5C8"],
    houseRoofs: ["#F26B4F", "#7A68E0", "#6F9FDC", "#D4DE3A"],
    treeTrunk: "#9E6E4A",
    treeLeafA: "#C5D436",
    treeLeafB: "#89BA57",
    vanBody: "#FFFFFF",
    vanCab: "#6F9FDC",
    vanStripe: "#F26B4F",
  },
  props: {
    balloonColors: ["#F26B4F", "#F5B83D", "#A396EE", "#6F9FDC", "#D4DE3A"],
    moon: "#FFF3C9",
    planetBody: "#BDB2F5",
    planetRing: "#F5B83D",
    rocketBody: "#FFFFFF",
    rocketFin: "#E0352B",
    rocketFlame: "#F0642A",
    star: "#FFF3C9",
  },
} as const;
