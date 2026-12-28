import { OBJECT_ART } from "../objects";
import { INK, type Gradient } from "../svg-art";
import type { ArtDef } from "./art";
import { PALETTE } from "./palette";
import { buddyArt, customerArt } from "./people";

const DIAG = 'x1="0" y1="0" x2="1" y2="1"';
const VERT = 'x1="0" y1="0" x2="0" y2="1"';

const GRADS = {
  gCardboardTop: {
    kind: "linear",
    attrs: DIAG,
    stops: [
      [0, "#F9D6A5"],
      [1, "#E5AE70"],
    ],
  },
  gCardboardL: {
    kind: "linear",
    attrs: VERT,
    stops: [
      [0, "#E5AB6B"],
      [1, "#C98947"],
    ],
  },
  gCardboardR: {
    kind: "linear",
    attrs: VERT,
    stops: [
      [0, "#C98947"],
      [1, "#A86B2E"],
    ],
  },
  gTape: {
    kind: "linear",
    attrs: DIAG,
    stops: [
      [0, "#FFF6DE"],
      [1, "#F1D497"],
    ],
  },
  gSteel: {
    kind: "linear",
    attrs: DIAG,
    stops: [
      [0, "#F2F4FB"],
      [0.55, "#B8B6D9"],
      [1, "#7F7AB5"],
    ],
  },
  gSofaDeep: {
    kind: "linear",
    attrs: VERT,
    stops: [
      [0, "#C5D22B"],
      [1, "#8D9915"],
    ],
  },
  gMug: {
    kind: "linear",
    attrs: DIAG,
    stops: [
      [0, "#FFFFFF"],
      [0.55, "#FCE4D2"],
      [1, "#EBA377"],
    ],
  },
  gCoffee: {
    kind: "radial",
    attrs: 'cx="45%" cy="45%" r="60%"',
    stops: [
      [0, "#9E5D3E"],
      [1, "#5C2A1A"],
    ],
  },
  gWall: {
    kind: "linear",
    attrs: VERT,
    stops: [
      [0, "#FBF7F0"],
      [1, "#FCE4D2"],
    ],
  },
  gFloor: {
    kind: "linear",
    attrs: VERT,
    stops: [
      [0, "#F7D9C0"],
      [1, "#F2C4A0"],
    ],
  },
  gSkyWin: {
    kind: "linear",
    attrs: VERT,
    stops: [
      [0, "#A9C7EC"],
      [1, "#E1EEFC"],
    ],
  },
  gWood: {
    kind: "linear",
    attrs: VERT,
    stops: [
      [0, "#F4BA8B"],
      [1, "#D68957"],
    ],
  },
  gBubble: {
    kind: "linear",
    attrs: VERT,
    stops: [
      [0, "#FFFFFF"],
      [1, "#F3EDE4"],
    ],
  },
} satisfies Record<string, Gradient>;

/** Cardboard parcel with glossy packing tape, soft 3D without outlines. */
const parcelArt: ArtDef = {
  w: 100,
  h: 100,
  gradients: {
    gCardboardTop: GRADS.gCardboardTop,
    gCardboardL: GRADS.gCardboardL,
    gCardboardR: GRADS.gCardboardR,
    gTape: GRADS.gTape,
  },
  body: `<g filter="url(#drop)">
    <path d="M50 18L88 34 50 50 12 34z" fill="url(#gCardboardTop)"/>
    <path d="M12 34l38 16v38L12 72z" fill="url(#gCardboardL)"/>
    <path d="M50 50l38-16v38L50 88z" fill="url(#gCardboardR)"/>
    <path d="M31 26l38 16-9 4-38-16z" fill="url(#gTape)"/>
    <path d="M60 46l9-4v22l-9 4z" fill="url(#gTape)" opacity=".92"/>
    <path d="M26 57l14 6v7l-14-6z" fill="#FFF7EB" opacity=".82"/>
    <ellipse cx="42" cy="30" rx="9" ry="3.2" fill="#FFFFFF" opacity=".55" transform="rotate(18 42 30)" filter="url(#soft)"/>
  </g>`,
};

/** Golden coin with a bold curved return arrow. */
const refundArt: ArtDef = {
  w: 100,
  h: 100,
  body: `<g filter="url(#drop)">
    <ellipse cx="54" cy="54" rx="34" ry="35" fill="url(#gGoldEdge)"/>
    <ellipse cx="48" cy="50" rx="34" ry="35" fill="url(#gGold)"/>
    <ellipse cx="48" cy="50" rx="25" ry="26" fill="none" stroke="#FFEBA8" stroke-width="3" opacity=".85"/>
    <path d="M61 54a14 14 0 1 1-14-14h7" fill="none" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M47 29l15 11-15 11z" fill="#FFFFFF"/>
    <ellipse cx="33" cy="31" rx="6" ry="10" fill="#FFFFFF" opacity=".55" transform="rotate(30 33 31)" filter="url(#soft)"/>
  </g>`,
};

/** Soft 3D lavender gear and metallic wrench. */
const repairArt: ArtDef = {
  w: 100,
  h: 100,
  gradients: { gSteel: GRADS.gSteel },
  body: `<g filter="url(#drop)">
    <g transform="translate(58 56)">
      <path d="M0-30l5 7 9-2 2 9 8 3-3 8 6 7-7 6 2 9-9 2-3 8-8-3-6 7-6-7-8 3-3-8-9-2 2-9-7-6 6-7-3-8 8-3 2-9 9 2z" fill="url(#gPurple)"/>
      <circle cx="0" cy="0" r="10" fill="#FBF7F0"/>
    </g>
    <g transform="rotate(-38 42 46)">
      <rect x="35" y="34" width="14" height="50" rx="7" fill="url(#gSteel)"/>
      <path d="M27 26a15 15 0 1 0 30 0c0-6-4-11-9-13l-1 10h-10l-1-10c-5 2-9 7-9 13z" fill="url(#gSteel)"/>
      <ellipse cx="39" cy="54" rx="2.5" ry="11" fill="#FFFFFF" opacity=".6" filter="url(#soft)"/>
    </g>
  </g>`,
};

/** Squishy lime sofa badge for the calm station sign. */
const sofaIconArt: ArtDef = {
  w: 100,
  h: 100,
  gradients: { gSofaDeep: GRADS.gSofaDeep },
  body: `<g filter="url(#drop)">
    <rect x="16" y="24" width="68" height="36" rx="16" fill="url(#gLime)"/>
    <rect x="18" y="46" width="64" height="24" rx="10" fill="url(#gSofaDeep)"/>
    <rect x="10" y="40" width="18" height="30" rx="9" fill="url(#gLime)"/>
    <rect x="72" y="40" width="18" height="30" rx="9" fill="url(#gLime)"/>
    <rect x="26" y="70" width="8" height="10" rx="4" fill="url(#gGoldEdge)"/>
    <rect x="66" y="70" width="8" height="10" rx="4" fill="url(#gGoldEdge)"/>
    <ellipse cx="36" cy="34" rx="12" ry="4" fill="#FFFFFF" opacity=".55" filter="url(#soft)"/>
  </g>`,
};

/** Warm steaming cup placed beside the calm sofa. */
const cupArt: ArtDef = {
  w: 100,
  h: 100,
  gradients: { gMug: GRADS.gMug, gCoffee: GRADS.gCoffee },
  body: `<g filter="url(#drop)">
    <path d="M68 48h10a10 10 0 0 1 0 20H68" fill="none" stroke="url(#gMug)" stroke-width="8" stroke-linecap="round"/>
    <path d="M22 42h48v28a20 20 0 0 1-20 20H42a20 20 0 0 1-20-20z" fill="url(#gMug)"/>
    <ellipse cx="46" cy="42" rx="24" ry="8" fill="#FBF7F0"/>
    <ellipse cx="46" cy="42" rx="19" ry="5.5" fill="url(#gCoffee)"/>
    <ellipse cx="33" cy="60" rx="3.5" ry="11" fill="#FFFFFF" opacity=".55" filter="url(#soft)"/>
  </g>`,
};

/** Golden coin without drop shadow overhead for flying score juice. */
const coinArt: ArtDef = {
  w: 100,
  h: 100,
  body: OBJECT_ART.coin,
};

const crownArt: ArtDef = {
  w: 100,
  h: 100,
  body: OBJECT_ART.crown,
};

const sparkleArt: ArtDef = {
  w: 100,
  h: 100,
  body: OBJECT_ART.sparkle,
};

/** Helper to nest an ArtDef cleanly inside a larger scene while renaming a clashing gradient id. */
function nestArt(art: ArtDef, x: number, y: number, w: number, h: number, rename?: Readonly<Record<string, string>>): {
  svg: string;
  gradients: Record<string, Gradient>;
} {
  let body = art.body;
  const gradients: Record<string, Gradient> = {};
  if (art.gradients) {
    for (const [id, grad] of Object.entries(art.gradients)) {
      const nextId = rename?.[id] ?? id;
      gradients[nextId] = grad;
      if (nextId !== id) {
        body = body.replaceAll(`url(#${id})`, `url(#${nextId})`);
      }
    }
  }
  return {
    svg: `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${art.w} ${art.h}" overflow="visible">${body}</svg>`,
    gradients,
  };
}

function buildCover(): ArtDef {
  const clerk = nestArt(buddyArt("buddy-2", "cheer"), 198, 62, 86, 93);
  const custHappy = nestArt(customerArt("tuft", "worried"), 86, 52, 92, 92, { gSkin: "gSkin1" });
  const custAngry = nestArt(customerArt("beanie", "furious"), 14, 72, 90, 90, { gSkin: "gSkin2" });
  const parcelIcon = nestArt(parcelArt, 114, 18, 36, 36);
  const parcelSign = nestArt(parcelArt, 224, 142, 34, 34);
  const refundSign = nestArt(refundArt, 140, 146, 32, 32);

  return {
    w: 320,
    h: 200,
    gradients: {
      gWall: GRADS.gWall,
      gFloor: GRADS.gFloor,
      gSkyWin: GRADS.gSkyWin,
      gWood: GRADS.gWood,
      gBubble: GRADS.gBubble,
      gSofaDeep: GRADS.gSofaDeep,
      ...clerk.gradients,
      ...custHappy.gradients,
      ...custAngry.gradients,
      ...parcelIcon.gradients,
    },
    body: `
      <rect x="0" y="0" width="320" height="106" fill="url(#gWall)"/>
      <rect x="0" y="106" width="320" height="94" fill="url(#gFloor)"/>
      <rect x="0" y="102" width="320" height="6" fill="#EAD6C3"/>
      <!-- Round window -->
      <circle cx="258" cy="46" r="30" fill="#FBF7F0" filter="url(#drop)"/>
      <circle cx="258" cy="46" r="24" fill="url(#gSkyWin)"/>
      <path d="M242 46a7 7 0 0 1 11-5 9 9 0 0 1 16 2 6 6 0 0 1 2 11h-27a6 6 0 0 1-2-8z" fill="#FFFFFF" opacity=".9"/>
      <path d="M234 46h48M258 22v48" stroke="#FBF7F0" stroke-width="3"/>
      <!-- Rug -->
      <rect x="18" y="118" width="144" height="58" rx="22" fill="#F7C9A8" opacity=".65"/>
      <rect x="26" y="124" width="128" height="46" rx="18" fill="#FBF7F0" opacity=".5"/>
      <!-- Soft shadows under characters -->
      <ellipse cx="59" cy="156" rx="22" ry="7" fill="#D9B398" opacity=".6"/>
      <ellipse cx="132" cy="138" rx="22" ry="7" fill="#D9B398" opacity=".6"/>
      <!-- Clerk behind desk -->
      ${clerk.svg}
      <!-- Desk counters -->
      <g filter="url(#drop)">
        <rect x="122" y="140" width="68" height="54" rx="16" fill="url(#gGold)"/>
        <rect x="120" y="132" width="72" height="16" rx="8" fill="#FFE89C"/>
        <rect x="198" y="128" width="96" height="66" rx="18" fill="url(#gBlue)"/>
        <rect x="194" y="120" width="104" height="18" rx="9" fill="#C4DCFA"/>
      </g>
      ${refundSign.svg}
      ${parcelSign.svg}
      <!-- Waiting customers -->
      ${custAngry.svg}
      ${custHappy.svg}
      <!-- Speech bubble with patience ring -->
      <g filter="url(#drop)">
        <circle cx="132" cy="36" r="24" fill="url(#gBubble)"/>
        <circle cx="132" cy="36" r="21" fill="none" stroke="#E6DDD0" stroke-width="4.5"/>
        <path d="M132 15a21 21 0 1 1-19 12" fill="none" stroke="url(#gLime)" stroke-width="4.5" stroke-linecap="round"/>
      </g>
      ${parcelIcon.svg}
    `,
  };
}

function buildHowTo1(): ArtDef {
  const cust = nestArt(customerArt("tuft", "worried"), 4, 18, 62, 62);
  const desk = nestArt(parcelArt, 50, 36, 46, 46);
  return {
    w: 100,
    h: 100,
    gradients: { ...cust.gradients, ...desk.gradients },
    body: `
      <path d="M44 26c12-10 26-8 34 3" fill="none" stroke="#F0642A" stroke-width="5" stroke-linecap="round"/>
      <path d="M72 30l9-1-2-9" fill="none" stroke="#F0642A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      ${cust.svg}
      ${desk.svg}
    `,
  };
}

function buildHowTo2(): ArtDef {
  const sofa = nestArt(sofaIconArt, 14, 40, 74, 58);
  const cust = nestArt(customerArt("cap", "angry"), 22, 2, 56, 56);
  return {
    w: 100,
    h: 100,
    gradients: { ...sofa.gradients, ...cust.gradients },
    body: `
      ${sofa.svg}
      ${cust.svg}
      <circle cx="80" cy="22" r="10" fill="url(#gLime)" filter="url(#drop)"/>
      <path d="M75 22l3.5 3.5 6.5-7" fill="none" stroke="#3B0D12" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  };
}

function buildHowTo3(): ArtDef {
  const boss = nestArt(customerArt("beanie", "furious"), 10, 12, 80, 80);
  return {
    w: 100,
    h: 100,
    gradients: { ...boss.gradients },
    body: `
      <circle cx="50" cy="52" r="42" fill="none" stroke="url(#gRed)" stroke-width="7" stroke-dasharray="180 60" stroke-linecap="round"/>
      ${boss.svg}
    `,
  };
}

/** Static colours used by the canvas scenery and counters so src/features stays hex-free. */
export const SCENE_COLORS = {
  wallTop: "#FBF7F0",
  wallBottom: "#FCE4D2",
  trim: "#EAD7C3",
  floorTop: "#F8DEC7",
  floorBottom: "#F1C39E",
  rugOuter: "#F7C9A8",
  rugInner: "#FBF7F0",
  rugStripe: "#F2B68E",
  windowFrame: "#FBF7F0",
  windowSkyTop: "#8FB7F2",
  windowSkyBottom: "#DCEBFC",
  woodLight: "#F5BE90",
  woodDark: "#D58955",
  doorLight: "#FCEAD9",
  doorDark: "#EAB88E",
  lampShade: "#FFE394",
  lampShadeDeep: "#F5B83D",
  lampGlow: "#FFF6D6",
  plantPot: "#FFA58C",
  plantPotDeep: "#D85C40",
  leafLight: "#E5EE5F",
  leafDeep: "#A3AD1C",
  cork: "#E6B688",
  corkFrame: "#C68957",
  notePink: "#FFD4C7",
  noteBlue: "#D6E5F7",
  noteLime: "#EEF57A",
  parcelCounterLight: "#C7DEF9",
  parcelCounterMid: "#A9C7EC",
  parcelCounterDeep: "#6F9FD9",
  refundCounterLight: "#FFE79B",
  refundCounterMid: "#F5B83D",
  refundCounterDeep: "#C98518",
  repairCounterLight: "#DFD8FC",
  repairCounterMid: "#BDB2F5",
  repairCounterDeep: "#7E6CE0",
  sofaLight: "#E7EF68",
  sofaMid: "#D4DE3A",
  sofaDeep: "#9AA518",
  ink: INK,
  steam: PALETTE.white,
} as const;

export const SHIFT_RUSH_ART = {
  cover: buildCover(),
  howTo1: buildHowTo1(),
  howTo2: buildHowTo2(),
  howTo3: buildHowTo3(),
  parcel: parcelArt,
  refund: refundArt,
  repair: repairArt,
  sofaIcon: sofaIconArt,
  cup: cupArt,
  coin: coinArt,
  crown: crownArt,
  sparkle: sparkleArt,
} satisfies Record<string, ArtDef>;
