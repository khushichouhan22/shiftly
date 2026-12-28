import type { BuddyKey } from "@/components/ui";
import { INK, type Gradient } from "../svg-art";
import type { ArtDef } from "./art";
import { PALETTE } from "./palette";
import { buddyArt, customerArt } from "./people";

export type MoodKind = "angry" | "sad" | "confused" | "impatient" | "grumpy";
export type BubbleVisualKind = MoodKind | "sun";

const DIAG = 'x1="0" y1="0" x2="1" y2="1"';

const EXTRA_GRADIENTS = {
  gBgEvening: { kind: "linear", attrs: 'x1="0" y1="0" x2="0" y2="1"', stops: [[0, "#CFC7F7"], [0.6, "#E6DDFB"], [1, "#F7DFCF"]] },
  gSunset: { kind: "linear", attrs: 'x1="0" y1="0" x2="0" y2="1"', stops: [[0, "#9787E3"], [0.48, "#F2A592"], [1, "#FFE19E"]] },
  gDesk: { kind: "linear", attrs: 'x1="0" y1="0" x2="0" y2="1"', stops: [[0, "#FBF7F0"], [0.35, "#EFE4D6"], [1, "#D6C5B0"]] },
  gBoard: { kind: "linear", attrs: 'x1="0" y1="0" x2="0" y2="1"', stops: [[0, "#FFFDF9"], [1, "#F5EDE1"]] },
  gBallRed: { kind: "radial", attrs: 'cx="35%" cy="30%" r="68%"', stops: [[0, "#FF9982"], [0.45, "#E0352B"], [1, "#9B1A13"]] },
  gBallSky: { kind: "radial", attrs: 'cx="35%" cy="30%" r="68%"', stops: [[0, "#E4F0FC"], [0.45, "#A9C7EC"], [1, "#5C8FD2"]] },
  gBallLav: { kind: "radial", attrs: 'cx="35%" cy="30%" r="68%"', stops: [[0, "#EAE5FF"], [0.45, "#BDB2F5"], [1, "#7A68E0"]] },
  gBallGold: { kind: "radial", attrs: 'cx="35%" cy="30%" r="68%"', stops: [[0, "#FFF0A8"], [0.48, "#F5B83D"], [1, "#C47D12"]] },
  gBallLime: { kind: "radial", attrs: 'cx="35%" cy="30%" r="68%"', stops: [[0, "#F4FA96"], [0.48, "#D4DE3A"], [1, "#98A316"]] },
  gBallSun: { kind: "radial", attrs: 'cx="38%" cy="34%" r="66%"', stops: [[0, "#FFFBE0"], [0.42, "#FFD24C"], [1, "#F08A1D"]] },
  gBarrel: { kind: "linear", attrs: DIAG, stops: [[0, "#DFD8FC"], [0.55, "#A99BF2"], [1, "#7361D8"]] },
} satisfies Record<string, Gradient>;

function nestArt(art: ArtDef, prefix: string, x: number, y: number, w: number, h: number, merged: Record<string, Gradient>): string {
  let body = art.body;
  if (art.gradients) {
    for (const [id, grad] of Object.entries(art.gradients)) {
      const nextId = `${prefix}${id}`;
      merged[nextId] = grad;
      body = body.replaceAll(`url(#${id})`, `url(#${nextId})`);
    }
  }
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${art.w} ${art.h}">${body}</svg>`;
}

function svgBall(cx: number, cy: number, r: number, gradId: string, face: string): string {
  return `<g filter="url(#drop)">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${gradId})"/>
    <ellipse cx="${cx - r * 0.34}" cy="${cy - r * 0.36}" rx="${r * 0.24}" ry="${r * 0.14}" transform="rotate(-32 ${cx - r * 0.34} ${cy - r * 0.36})" fill="#FFFFFF" opacity="0.65" filter="url(#soft)"/>
    <g fill="none" stroke="${INK}" stroke-width="${Math.max(1.8, r * 0.12)}" stroke-linecap="round" stroke-linejoin="round">${face}</g>
  </g>`;
}

function buildCover(): ArtDef {
  const merged: Record<string, Gradient> = { ...EXTRA_GRADIENTS };
  const buddy = nestArt(buddyArt("buddy-2", "cheer"), "b1", 210, 108, 66, 72, merged);
  const custL = nestArt(customerArt("tuft", "happy"), "c1", 6, 86, 68, 68, merged);
  const custR = nestArt(customerArt("bun", "worried"), "c2", 252, 86, 68, 68, merged);

  const happyFace = (cx: number, cy: number, r: number) =>
    `<path d="M${cx - r * 0.35} ${cy - r * 0.1}q${r * 0.12} ${-r * 0.18} ${r * 0.24} 0M${cx + r * 0.11} ${cy - r * 0.1}q${r * 0.12} ${-r * 0.18} ${r * 0.24} 0"/><path d="M${cx - r * 0.24} ${cy + r * 0.16}q${r * 0.24} ${r * 0.28} ${r * 0.48} 0"/>`;
  const angryFace = (cx: number, cy: number, r: number) =>
    `<path d="M${cx - r * 0.38} ${cy - r * 0.26}l${r * 0.26} ${r * 0.14}M${cx + r * 0.38} ${cy - r * 0.26}l${-r * 0.26} ${r * 0.14}"/><circle cx="${cx - r * 0.22}" cy="${cy - r * 0.04}" r="${r * 0.08}" fill="${INK}" stroke="none"/><circle cx="${cx + r * 0.22}" cy="${cy - r * 0.04}" r="${r * 0.08}" fill="${INK}" stroke="none"/><rect x="${cx - r * 0.26}" y="${cy + r * 0.14}" width="${r * 0.52}" height="${r * 0.22}" rx="2" fill="#FFFFFF"/>`;
  const sadFace = (cx: number, cy: number, r: number) =>
    `<circle cx="${cx - r * 0.22}" cy="${cy - r * 0.06}" r="${r * 0.08}" fill="${INK}" stroke="none"/><circle cx="${cx + r * 0.22}" cy="${cy - r * 0.06}" r="${r * 0.08}" fill="${INK}" stroke="none"/><path d="M${cx - r * 0.2} ${cy + r * 0.28}q${r * 0.2} ${-r * 0.16} ${r * 0.4} 0"/><path d="M${cx + r * 0.34} ${cy + r * 0.04}c2 3 2 6 0 6s-2-3 0-6z" fill="#6FB3F2" stroke="none"/>`;
  const confusedFace = (cx: number, cy: number, r: number) =>
    `<path d="M${cx - r * 0.36} ${cy - r * 0.28}q${r * 0.14} ${-r * 0.14} ${r * 0.26} 0M${cx + r * 0.12} ${cy - r * 0.2}h${r * 0.24}"/><circle cx="${cx - r * 0.22}" cy="${cy - r * 0.02}" r="${r * 0.08}" fill="${INK}" stroke="none"/><circle cx="${cx + r * 0.22}" cy="${cy - r * 0.02}" r="${r * 0.08}" fill="${INK}" stroke="none"/><path d="M${cx - r * 0.24} ${cy + r * 0.24}q${r * 0.12} ${-r * 0.1} ${r * 0.24} 0t${r * 0.24} 0"/>`;

  const body = `
    <rect x="0" y="0" width="320" height="200" fill="url(#gBgEvening)"/>
    <rect x="14" y="16" width="60" height="106" rx="30" fill="url(#gSunset)" opacity="0.9"/>
    <rect x="246" y="16" width="60" height="106" rx="30" fill="url(#gSunset)" opacity="0.9"/>
    <ellipse cx="42" cy="54" rx="18" ry="7" fill="#FFFFFF" opacity="0.55"/>
    <ellipse cx="274" cy="48" rx="16" ry="6" fill="#FFFFFF" opacity="0.55"/>
    <rect x="78" y="8" width="164" height="162" rx="18" fill="url(#gBoard)" opacity="0.72"/>
    <line x1="88" y1="128" x2="232" y2="128" stroke="#E0352B" stroke-width="2" stroke-dasharray="5 5" opacity="0.45"/>

    ${svgBall(106, 30, 14, "gBallRed", angryFace(106, 30, 14))}
    ${svgBall(134, 30, 14, "gBallRed", angryFace(134, 30, 14))}
    ${svgBall(162, 30, 14, "gBallSky", sadFace(162, 30, 14))}
    ${svgBall(190, 30, 14, "gBallLav", confusedFace(190, 30, 14))}
    ${svgBall(218, 30, 14, "gBallGold", happyFace(218, 30, 14))}

    ${svgBall(120, 54, 14, "gBallRed", happyFace(120, 54, 14))}
    ${svgBall(148, 54, 14, "gBallSky", sadFace(148, 54, 14))}
    ${svgBall(176, 54, 14, "gBallLav", confusedFace(176, 54, 14))}
    ${svgBall(204, 54, 14, "gBallLime", happyFace(204, 54, 14))}

    <circle cx="120" cy="54" r="21" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.8"/>
    <circle cx="102" cy="74" r="3" fill="#FFF3C9"/>
    <circle cx="138" cy="70" r="3.5" fill="#F5B83D"/>

    <g fill="#FFFFFF" opacity="0.85">
      <circle cx="152" cy="128" r="2.6"/><circle cx="145" cy="112" r="2.6"/>
      <circle cx="138" cy="96" r="2.6"/><circle cx="131" cy="80" r="2.6"/>
    </g>

    <rect x="0" y="156" width="320" height="44" rx="8" fill="url(#gDesk)"/>
    ${custL}
    ${custR}
    ${buddy}

    <g filter="url(#drop)">
      <g transform="translate(160 156) rotate(-22)">
        <rect x="-15" y="-36" width="30" height="38" rx="13" fill="url(#gBarrel)"/>
        <rect x="-18" y="-38" width="36" height="10" rx="5" fill="url(#gCoral)"/>
        <rect x="-16" y="-14" width="32" height="6" rx="3" fill="url(#gGold)"/>
        <ellipse cx="-6" cy="-22" rx="3" ry="9" fill="#FFFFFF" opacity="0.45" filter="url(#soft)"/>
      </g>
      <circle cx="160" cy="158" r="18" fill="url(#gLavTop)"/>
      <path d="M134 174c4-14 48-14 52 0z" fill="url(#gPurple)"/>
      ${svgBall(160, 152, 11, "gBallRed", angryFace(160, 152, 11))}
    </g>
  `;
  return { w: 320, h: 200, gradients: merged, body };
}

const HOW_TO_1: ArtDef = {
  w: 100,
  h: 100,
  gradients: {
    gBallRed: EXTRA_GRADIENTS.gBallRed,
    gBallSky: EXTRA_GRADIENTS.gBallSky,
    gBarrel: EXTRA_GRADIENTS.gBarrel,
  },
  body: `
    ${svgBall(34, 22, 13, "gBallRed", `<circle cx="31" cy="21" r="1.4" fill="${INK}" stroke="none"/><circle cx="37" cy="21" r="1.4" fill="${INK}" stroke="none"/><path d="M30 26h8"/>`)}
    ${svgBall(60, 22, 13, "gBallRed", `<circle cx="57" cy="21" r="1.4" fill="${INK}" stroke="none"/><circle cx="63" cy="21" r="1.4" fill="${INK}" stroke="none"/><path d="M56 26h8"/>`)}
    <g fill="#BDB2F5" opacity="0.9">
      <circle cx="52" cy="60" r="3"/><circle cx="49" cy="48" r="3"/><circle cx="47" cy="36" r="3"/>
    </g>
    <g filter="url(#drop)">
      <g transform="translate(56 80) rotate(-14)">
        <rect x="-12" y="-26" width="24" height="30" rx="10" fill="url(#gBarrel)"/>
        <rect x="-14" y="-28" width="28" height="8" rx="4" fill="url(#gCoral)"/>
        <rect x="-13" y="-10" width="26" height="5" rx="2.5" fill="url(#gGold)"/>
      </g>
      <circle cx="56" cy="82" r="14" fill="url(#gLavTop)"/>
      ${svgBall(56, 78, 9, "gBallRed", `<circle cx="53" cy="77" r="1.2" fill="${INK}" stroke="none"/><circle cx="59" cy="77" r="1.2" fill="${INK}" stroke="none"/>`)}
    </g>
  `,
};

const HOW_TO_2: ArtDef = {
  w: 100,
  h: 100,
  gradients: {
    gBallLav: EXTRA_GRADIENTS.gBallLav,
    gBallSky: EXTRA_GRADIENTS.gBallSky,
  },
  body: `
    <circle cx="50" cy="46" r="34" fill="none" stroke="#F5B83D" stroke-width="3.5" opacity="0.55"/>
    ${svgBall(33, 38, 15, "gBallLav", `<path d="M27 36q3-4 6 0M35 36q3-4 6 0"/><path d="M28 42q5 5 10 0"/>`)}
    ${svgBall(63, 36, 15, "gBallLav", `<path d="M57 34q3-4 6 0M65 34q3-4 6 0"/><path d="M58 40q5 5 10 0"/>`)}
    ${svgBall(48, 62, 15, "gBallLav", `<path d="M42 60q3-4 6 0M50 60q3-4 6 0"/><path d="M43 66q5 5 10 0"/>`)}
    <path d="M80 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="url(#gGold)"/>
    <circle cx="18" cy="64" r="4" fill="#D4DE3A"/>
  `,
};

const HOW_TO_3: ArtDef = {
  w: 100,
  h: 100,
  gradients: {
    gBallSun: EXTRA_GRADIENTS.gBallSun,
    gBallLime: EXTRA_GRADIENTS.gBallLime,
  },
  body: `
    <g stroke="#F5B83D" stroke-width="4.5" stroke-linecap="round">
      <line x1="50" y1="10" x2="50" y2="18"/><line x1="50" y1="82" x2="50" y2="90"/>
      <line x1="10" y1="50" x2="18" y2="50"/><line x1="82" y1="50" x2="90" y2="50"/>
      <line x1="22" y1="22" x2="28" y2="28"/><line x1="72" y1="72" x2="78" y2="78"/>
      <line x1="78" y1="22" x2="72" y2="28"/><line x1="28" y1="72" x2="22" y2="78"/>
    </g>
    ${svgBall(50, 50, 26, "gBallSun", `<path d="M39 46q4-6 8 0M53 46q4-6 8 0"/><path d="M41 56q9 9 18 0"/>`)}
  `,
};

/** All art of this game. `cover` is the picture on the arcade page. */
export const CALM_CANNON_ART = {
  cover: buildCover(),
  howTo1: HOW_TO_1,
  howTo2: HOW_TO_2,
  howTo3: HOW_TO_3,
} satisfies Record<string, ArtDef>;

export const MOOD_PALETTE: Record<BubbleVisualKind, {
  readonly hi: string;
  readonly mid: string;
  readonly deep: string;
  readonly ring: string;
  readonly tear?: string;
}> = {
  angry: { hi: "#FF9B84", mid: "#E0352B", deep: "#991A13", ring: "#E0352B" },
  sad: { hi: "#E3F0FC", mid: "#A9C7EC", deep: "#5B8FD1", ring: "#A9C7EC", tear: "#549AE8" },
  confused: { hi: "#ECE7FF", mid: "#BDB2F5", deep: "#7A68E0", ring: "#BDB2F5" },
  impatient: { hi: "#FFF0A6", mid: "#F5B83D", deep: "#C27C10", ring: "#F5B83D" },
  grumpy: { hi: "#F4FA96", mid: "#D4DE3A", deep: "#959F14", ring: "#D4DE3A" },
  sun: { hi: "#FFFBE0", mid: "#FFD044", deep: "#EB8218", ring: "#F5B83D" },
};

const BALL_TEX_SIZE = 128;
const BALL_TEX_R = 54;
const ballCache = new Map<BubbleVisualKind, HTMLCanvasElement>();

function getBallTexture(kind: BubbleVisualKind): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const cached = ballCache.get(kind);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = BALL_TEX_SIZE;
  canvas.height = BALL_TEX_SIZE;
  const c = canvas.getContext("2d");
  if (!c) return null;

  const cx = BALL_TEX_SIZE / 2;
  const cy = BALL_TEX_SIZE / 2;
  const r = BALL_TEX_R;
  const pal = MOOD_PALETTE[kind];

  // Soft 3D sphere without outline
  const grad = c.createRadialGradient(cx - r * 0.34, cy - r * 0.36, r * 0.08, cx, cy, r);
  grad.addColorStop(0, pal.hi);
  grad.addColorStop(0.5, pal.mid);
  grad.addColorStop(1, pal.deep);
  c.fillStyle = grad;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();

  // Warm bottom bounce light
  const rim = c.createRadialGradient(cx + r * 0.25, cy + r * 0.45, r * 0.05, cx + r * 0.25, cy + r * 0.45, r * 0.65);
  rim.addColorStop(0, "rgba(255,255,255,0.28)");
  rim.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = rim;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();

  // Glossy soft shine top-left
  c.save();
  c.translate(cx - r * 0.35, cy - r * 0.36);
  c.rotate(-0.55);
  const shine = c.createRadialGradient(0, 0, 1, 0, 0, r * 0.34);
  shine.addColorStop(0, "rgba(255,255,255,0.78)");
  shine.addColorStop(0.6, "rgba(255,255,255,0.22)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = shine;
  c.beginPath();
  c.ellipse(0, 0, r * 0.32, r * 0.18, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  ballCache.set(kind, canvas);
  return canvas;
}

/** Draws a glossy 3D bubble with its expressive ink face (or happy face). */
export function drawMoodBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  kind: BubbleVisualKind,
  opts: {
    happy?: boolean;
    lookX?: number;
    lookY?: number;
    scaleX?: number;
    scaleY?: number;
    alpha?: number;
    time?: number;
  } = {},
): void {
  const { happy = false, lookX = 0, lookY = 0, scaleX = 1, scaleY = 1, alpha = 1, time = 0 } = opts;
  const tex = getBallTexture(kind);

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY);

  // Sun halo rays behind the ball
  if (kind === "sun") {
    ctx.save();
    ctx.rotate(time * 0.9);
    ctx.strokeStyle = "#FFD85E";
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r1 = r * 1.08;
      const r2 = r * 1.32;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (tex) {
    const drawR = r * (BALL_TEX_SIZE / (BALL_TEX_R * 2));
    ctx.drawImage(tex, -drawR, -drawR, drawR * 2, drawR * 2);
  } else {
    ctx.fillStyle = MOOD_PALETTE[kind].mid;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFace(ctx, r, kind, happy, lookX, lookY);
  ctx.restore();
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  r: number,
  kind: BubbleVisualKind,
  happy: boolean,
  lookX: number,
  lookY: number,
): void {
  const ox = Math.max(-1, Math.min(1, lookX)) * r * 0.08;
  const oy = Math.max(-1, Math.min(1, lookY)) * r * 0.08;
  const lw = Math.max(1.5, r * 0.11);

  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (happy || kind === "sun") {
    // Happy curved eyes
    ctx.beginPath();
    ctx.moveTo(-r * 0.36 + ox * 0.5, -r * 0.06 + oy * 0.5);
    ctx.quadraticCurveTo(-r * 0.24 + ox * 0.5, -r * 0.25 + oy * 0.5, -r * 0.12 + ox * 0.5, -r * 0.06 + oy * 0.5);
    ctx.moveTo(r * 0.12 + ox * 0.5, -r * 0.06 + oy * 0.5);
    ctx.quadraticCurveTo(r * 0.24 + ox * 0.5, -r * 0.25 + oy * 0.5, r * 0.36 + ox * 0.5, -r * 0.06 + oy * 0.5);
    ctx.stroke();

    // Cheerful smile
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, r * 0.16);
    ctx.quadraticCurveTo(0, r * 0.44, r * 0.26, r * 0.16);
    ctx.stroke();

    // Rosy cheek dots
    ctx.fillStyle = kind === "angry" ? "rgba(255,255,255,0.45)" : "rgba(224,53,43,0.32)";
    ctx.beginPath();
    ctx.arc(-r * 0.42, r * 0.14, r * 0.1, 0, Math.PI * 2);
    ctx.arc(r * 0.42, r * 0.14, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const ex = r * 0.24;
  const ey = -r * 0.08;

  switch (kind) {
    case "angry": {
      // V brows
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.34);
      ctx.lineTo(-r * 0.1, -r * 0.18);
      ctx.moveTo(r * 0.42, -r * 0.34);
      ctx.lineTo(r * 0.1, -r * 0.18);
      ctx.stroke();
      // Intense eyes
      ctx.beginPath();
      ctx.arc(-ex + ox, ey + oy, r * 0.095, 0, Math.PI * 2);
      ctx.arc(ex + ox, ey + oy, r * 0.095, 0, Math.PI * 2);
      ctx.fill();
      // Gritted teeth
      const tw = r * 0.56;
      const th = r * 0.24;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(-tw / 2, r * 0.15, tw, th, r * 0.06);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = Math.max(1, lw * 0.72);
      ctx.beginPath();
      ctx.moveTo(-tw * 0.18, r * 0.15);
      ctx.lineTo(-tw * 0.18, r * 0.15 + th);
      ctx.moveTo(tw * 0.18, r * 0.15);
      ctx.lineTo(tw * 0.18, r * 0.15 + th);
      ctx.stroke();
      break;
    }
    case "sad": {
      // Drooping brows
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.22);
      ctx.lineTo(-r * 0.14, -r * 0.32);
      ctx.moveTo(r * 0.4, -r * 0.22);
      ctx.lineTo(r * 0.14, -r * 0.32);
      ctx.stroke();
      // Eyes
      ctx.beginPath();
      ctx.arc(-ex + ox, ey + oy, r * 0.09, 0, Math.PI * 2);
      ctx.arc(ex + ox, ey + oy, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      // Tear drop
      ctx.fillStyle = MOOD_PALETTE.sad.tear ?? "#549AE8";
      ctx.beginPath();
      ctx.moveTo(r * 0.36, r * 0.02);
      ctx.quadraticCurveTo(r * 0.49, r * 0.2, r * 0.36, r * 0.28);
      ctx.quadraticCurveTo(r * 0.23, r * 0.2, r * 0.36, r * 0.02);
      ctx.fill();
      ctx.lineWidth = Math.max(1, lw * 0.65);
      ctx.stroke();
      // Small sad frown
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, r * 0.32);
      ctx.quadraticCurveTo(0, r * 0.16, r * 0.2, r * 0.32);
      ctx.stroke();
      break;
    }
    case "confused": {
      // One raised brow, one flat brow
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.28);
      ctx.quadraticCurveTo(-r * 0.24, -r * 0.42, -r * 0.1, -r * 0.28);
      ctx.moveTo(r * 0.12, -r * 0.22);
      ctx.lineTo(r * 0.38, -r * 0.22);
      ctx.stroke();
      // Eyes (slightly mismatched size)
      ctx.beginPath();
      ctx.arc(-ex + ox, ey + oy, r * 0.1, 0, Math.PI * 2);
      ctx.arc(ex + ox, ey + oy, r * 0.075, 0, Math.PI * 2);
      ctx.fill();
      // Crooked wavy mouth
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, r * 0.24);
      ctx.quadraticCurveTo(-r * 0.08, r * 0.12, 0, r * 0.24);
      ctx.quadraticCurveTo(r * 0.12, r * 0.36, r * 0.26, r * 0.2);
      ctx.stroke();
      // Swirl on forehead
      ctx.lineWidth = Math.max(1, lw * 0.72);
      ctx.beginPath();
      ctx.arc(r * 0.36, -r * 0.44, r * 0.12, 0, Math.PI * 1.65);
      ctx.stroke();
      break;
    }
    case "impatient": {
      // Flat eyes (straight upper lids + pupils peeking down)
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.14);
      ctx.lineTo(-r * 0.1, -r * 0.14);
      ctx.moveTo(r * 0.1, -r * 0.14);
      ctx.lineTo(r * 0.38, -r * 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-ex + ox * 0.8, -r * 0.06 + Math.max(0, oy * 0.6), r * 0.075, 0, Math.PI * 2);
      ctx.arc(ex + ox * 0.8, -r * 0.06 + Math.max(0, oy * 0.6), r * 0.075, 0, Math.PI * 2);
      ctx.fill();
      // Tight mouth
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, r * 0.24);
      ctx.lineTo(r * 0.24, r * 0.24);
      ctx.moveTo(-r * 0.24, r * 0.18);
      ctx.lineTo(-r * 0.24, r * 0.3);
      ctx.moveTo(r * 0.24, r * 0.18);
      ctx.lineTo(r * 0.24, r * 0.3);
      ctx.stroke();
      break;
    }
    case "grumpy": {
      // Half-closed sleepy/grumpy eyes
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.16);
      ctx.quadraticCurveTo(-r * 0.24, -r * 0.04, -r * 0.1, -r * 0.16);
      ctx.moveTo(r * 0.1, -r * 0.16);
      ctx.quadraticCurveTo(r * 0.24, -r * 0.04, r * 0.38, -r * 0.16);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-ex + ox * 0.6, -r * 0.05, r * 0.065, 0, Math.PI * 2);
      ctx.arc(ex + ox * 0.6, -r * 0.05, r * 0.065, 0, Math.PI * 2);
      ctx.fill();
      // Grumpy frown
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, r * 0.32);
      ctx.quadraticCurveTo(0, r * 0.14, r * 0.26, r * 0.32);
      ctx.stroke();
      break;
    }
  }
}

/** Draws the soft 3D lav & coral cannon with gold ring on its rounded base. */
export function drawCannonUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  R: number,
  angle: number,
  kick: number,
  current: BubbleVisualKind | null,
  lookX: number,
  lookY: number,
  time: number,
): void {
  ctx.save();
  ctx.translate(x, y);

  // Soft shadow on desk
  ctx.fillStyle = "rgba(59,13,18,0.14)";
  ctx.beginPath();
  ctx.ellipse(0, R * 1.15, R * 1.85, R * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating barrel with recoil kick & squash
  ctx.save();
  ctx.rotate(angle);
  const recoilY = kick * R * 0.42;
  const sqX = 1 + kick * 0.14;
  const sqY = 1 - kick * 0.14;
  ctx.translate(0, recoilY);
  ctx.scale(sqX, sqY);

  const bw = R * 2.15;
  const bh = R * 2.55;
  const bGrad = ctx.createLinearGradient(-bw / 2, -bh, bw / 2, 0);
  bGrad.addColorStop(0, "#E3DCFF");
  bGrad.addColorStop(0.5, "#A99BF2");
  bGrad.addColorStop(1, "#705FD4");
  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -bh * 0.85, bw, bh, R * 0.72);
  ctx.fill();

  // Coral muzzle collar
  const cGrad = ctx.createLinearGradient(-bw * 0.56, -bh, bw * 0.56, -bh * 0.5);
  cGrad.addColorStop(0, "#FFAE96");
  cGrad.addColorStop(0.55, "#F26B4F");
  cGrad.addColorStop(1, "#C2412A");
  ctx.fillStyle = cGrad;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.56, -bh * 0.94, bw * 1.12, R * 0.68, R * 0.34);
  ctx.fill();

  // Gold ring around middle
  const gGrad = ctx.createLinearGradient(-bw * 0.52, 0, bw * 0.52, 0);
  gGrad.addColorStop(0, "#FFE48A");
  gGrad.addColorStop(0.5, "#F5B83D");
  gGrad.addColorStop(1, "#C47F12");
  ctx.fillStyle = gGrad;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.52, -bh * 0.38, bw * 1.04, R * 0.38, R * 0.19);
  ctx.fill();

  // Soft barrel shine
  ctx.fillStyle = "rgba(255,255,255,0.38)";
  ctx.beginPath();
  ctx.ellipse(-bw * 0.24, -bh * 0.5, R * 0.16, R * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Rounded base sitting over the pivot
  const baseGrad = ctx.createRadialGradient(-R * 0.35, -R * 0.25, R * 0.15, 0, R * 0.2, R * 1.55);
  baseGrad.addColorStop(0, "#FFFFFF");
  baseGrad.addColorStop(0.55, "#DCD5FA");
  baseGrad.addColorStop(1, "#8D7EE3");
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(0, R * 0.15, R * 1.18, Math.PI, 0);
  ctx.lineTo(R * 1.5, R * 1.02);
  ctx.quadraticCurveTo(0, R * 1.24, -R * 1.5, R * 1.02);
  ctx.closePath();
  ctx.fill();

  // Loaded bubble nestled in the cannon center
  if (current) {
    drawMoodBubble(ctx, 0, -R * 0.05, R * 0.92, current, { lookX, lookY, time });
  }
  ctx.restore();
}

/** Draws the next-bubble cushion holder on the desk. */
export function drawNextBubbleHolder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  R: number,
  next: BubbleVisualKind,
  time: number,
): void {
  ctx.save();
  ctx.translate(x, y);

  // Soft shadow
  ctx.fillStyle = "rgba(59,13,18,0.12)";
  ctx.beginPath();
  ctx.ellipse(0, R * 0.85, R * 1.25, R * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rounded 3D cup
  const cup = ctx.createLinearGradient(-R, -R * 0.2, R, R);
  cup.addColorStop(0, "#FFFFFF");
  cup.addColorStop(0.6, "#EAE2D7");
  cup.addColorStop(1, "#CFC1AF");
  ctx.fillStyle = cup;
  ctx.beginPath();
  ctx.roundRect(-R * 1.15, -R * 0.15, R * 2.3, R * 1.02, R * 0.5);
  ctx.fill();

  // Waiting bubble bobbing gently
  const bob = Math.sin(time * 3.1) * R * 0.06;
  drawMoodBubble(ctx, 0, -R * 0.28 + bob, R * 0.78, next, { time });
  ctx.restore();
}

/** Draws the Sunshine meter as a smiling sun orb that fills with golden warmth. */
export function drawSunMeter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  R: number,
  fillRatio: number,
  ready: boolean,
  time: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  const ratio = Math.max(0, Math.min(1, fillRatio));

  // Shadow
  ctx.fillStyle = "rgba(59,13,18,0.12)";
  ctx.beginPath();
  ctx.ellipse(0, R * 0.85, R * 1.2, R * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating outer rays when warm/ready
  if (ratio > 0.05 || ready) {
    ctx.save();
    ctx.rotate(time * (ready ? 1.5 : 0.4));
    ctx.strokeStyle = ready ? "#FFD24C" : "rgba(245,184,61,0.55)";
    ctx.lineWidth = Math.max(2, R * 0.16);
    ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r1 = R * 1.05;
      const r2 = R * (ready ? 1.42 + Math.sin(time * 6 + i) * 0.1 : 1.22);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Empty orb container
  const rad = R * 0.96;
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fill();

  // Clipped rising golden fill
  const shown = ready ? 1 : ratio;
  if (shown > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.94, 0, Math.PI * 2);
    ctx.clip();
    const fillTop = rad - shown * rad * 2;
    const g = ctx.createLinearGradient(0, -rad, 0, rad);
    g.addColorStop(0, "#FFF6B8");
    g.addColorStop(0.5, "#FFD044");
    g.addColorStop(1, "#F08A1D");
    ctx.fillStyle = g;
    ctx.fillRect(-rad, fillTop, rad * 2, rad * 2);
    ctx.restore();
  }

  // Gentle sun face inside meter
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.5, R * 0.1);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-R * 0.34, -R * 0.06);
  ctx.quadraticCurveTo(-R * 0.22, -R * 0.2, -R * 0.1, -R * 0.06);
  ctx.moveTo(R * 0.1, -R * 0.06);
  ctx.quadraticCurveTo(R * 0.22, -R * 0.2, R * 0.34, -R * 0.06);
  ctx.moveTo(-R * 0.22, R * 0.16);
  ctx.quadraticCurveTo(0, R * 0.36, R * 0.22, R * 0.16);
  ctx.stroke();

  ctx.restore();
}

export interface BackdropMetrics {
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly boardLeft: number;
  readonly boardTop: number;
  readonly R: number;
}

/** Draws the static calm lav evening office, windows, sofa, shelves, desk, and frosted glass board panel. */
export function drawStaticOfficeBackdrop(ctx: CanvasRenderingContext2D, m: BackdropMetrics): void {
  const { width, height, boardLeft, boardTop, R } = m;
  const boardW = 18 * R;
  const boardRight = boardLeft + boardW;
  const deskY = boardTop + 22.85 * R;

  // Evening lav-peach wall gradient
  const wall = ctx.createLinearGradient(0, 0, 0, height);
  wall.addColorStop(0, "#C7BEF3");
  wall.addColorStop(0.55, "#DED7FA");
  wall.addColorStop(1, "#F7DCCB");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, height);

  // Subtle wainscot band behind the desk
  ctx.fillStyle = "rgba(251,247,240,0.34)";
  ctx.fillRect(0, deskY - R * 3.8, width, height - (deskY - R * 3.8));

  // Desktop side room furniture & big sunset windows
  const sideSpace = boardLeft;
  if (sideSpace > 56) {
    const winW = Math.min(sideSpace * 0.72, R * 6.4);
    const winH = Math.min(height * 0.44, R * 10.5);
    const winY = boardTop + R * 1.1;

    const drawWindow = (wx: number) => {
      // Window recess shadow
      ctx.fillStyle = "rgba(112,95,212,0.18)";
      ctx.beginPath();
      ctx.roundRect(wx - 4, winY - 4, winW + 8, winH + 8, winW / 2);
      ctx.fill();

      // Sunset sky gradient
      const sky = ctx.createLinearGradient(wx, winY, wx, winY + winH);
      sky.addColorStop(0, "#8372DB");
      sky.addColorStop(0.52, "#F29D8E");
      sky.addColorStop(0.86, "#FFD494");
      sky.addColorStop(1, "#FFF0C2");
      ctx.fillStyle = sky;
      ctx.beginPath();
      ctx.roundRect(wx, winY, winW, winH, winW / 2);
      ctx.fill();

      // Soft warm sun disc low on horizon
      ctx.fillStyle = "rgba(255,248,214,0.75)";
      ctx.beginPath();
      ctx.arc(wx + winW * 0.5, winY + winH * 0.78, winW * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Cream window frame mullion
      ctx.strokeStyle = "rgba(251,247,240,0.85)";
      ctx.lineWidth = Math.max(3, R * 0.22);
      ctx.beginPath();
      ctx.roundRect(wx, winY, winW, winH, winW / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx, winY + winH * 0.56);
      ctx.lineTo(wx + winW, winY + winH * 0.56);
      ctx.stroke();

      // Window sill
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.roundRect(wx - 8, winY + winH - 4, winW + 16, Math.max(8, R * 0.45), 6);
      ctx.fill();
    };

    const leftWinX = Math.max(18, boardLeft * 0.5 - winW * 0.5);
    const rightWinX = Math.min(width - winW - 18, boardRight + (width - boardRight) * 0.5 - winW * 0.5);
    drawWindow(leftWinX);
    drawWindow(rightWinX);

    // Cozy sofa on the left side
    if (sideSpace > 120) {
      const sofaW = Math.min(sideSpace * 0.76, R * 6.5);
      const sofaX = Math.max(14, boardLeft * 0.5 - sofaW * 0.5);
      const sofaY = deskY - R * 2.2;
      ctx.fillStyle = "#F4A38D";
      ctx.beginPath();
      ctx.roundRect(sofaX, sofaY, sofaW, R * 2.4, R * 0.55);
      ctx.fill();
      ctx.fillStyle = "#FCE4D2";
      ctx.beginPath();
      ctx.roundRect(sofaX + R * 0.4, sofaY + R * 0.9, sofaW - R * 0.8, R * 1.1, R * 0.35);
      ctx.fill();
    }

    // Floating shelf with cozy books on the right side
    if (sideSpace > 120) {
      const shelfW = Math.min(sideSpace * 0.64, R * 5.2);
      const shelfX = boardRight + (width - boardRight) * 0.5 - shelfW * 0.5;
      const shelfY = winY + winH + R * 1.6;
      if (shelfY < deskY - R * 1.5) {
        ctx.fillStyle = "#FBF7F0";
        ctx.beginPath();
        ctx.roundRect(shelfX, shelfY, shelfW, R * 0.36, 6);
        ctx.fill();
        const bookColors = ["#A9C7EC", "#D4DE3A", "#F5B83D", "#E0352B"];
        for (let b = 0; b < 4; b++) {
          ctx.fillStyle = bookColors[b] ?? "#A9C7EC";
          ctx.beginPath();
          ctx.roundRect(shelfX + R * 0.5 + b * R * 0.52, shelfY - R * (1.05 - (b % 2) * 0.18), R * 0.42, R * (1.05 - (b % 2) * 0.18), 3);
          ctx.fill();
        }
      }
    }
  }

  // Board soft paper-coloured glass panel
  const panelPad = R * 0.3;
  const panelTop = boardTop - panelPad;
  const panelH = deskY - panelTop + R * 0.45;
  const panelGrad = ctx.createLinearGradient(0, panelTop, 0, panelTop + panelH);
  panelGrad.addColorStop(0, "rgba(255,253,249,0.74)");
  panelGrad.addColorStop(1, "rgba(251,247,240,0.56)");
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.roundRect(boardLeft - panelPad, panelTop, boardW + panelPad * 2, panelH, R * 0.9);
  ctx.fill();

  // Inner top glass rim
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(boardLeft - panelPad + 1, panelTop + 1, boardW + panelPad * 2 - 2, panelH - 2, R * 0.9);
  ctx.stroke();

  // Player's cozy 3D desk across the bottom
  const deskGrad = ctx.createLinearGradient(0, deskY, 0, height);
  deskGrad.addColorStop(0, "#FFF9F2");
  deskGrad.addColorStop(0.14, "#F2E6D7");
  deskGrad.addColorStop(1, "#D9C7B1");
  ctx.fillStyle = deskGrad;
  ctx.beginPath();
  ctx.roundRect(-12, deskY, width + 24, height - deskY + 20, R * 0.7);
  ctx.fill();

  // Desk top lip highlight
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillRect(0, deskY, width, Math.max(3, R * 0.14));
}

/** Draws subtle live office details (drifting clouds, swaying pendant lamps, swaying potted plants). */
export function drawLiveOfficeDetails(
  ctx: CanvasRenderingContext2D,
  m: BackdropMetrics,
  time: number,
  reducedMotion: boolean,
): void {
  const { width, height, boardLeft, boardTop, R } = m;
  const boardRight = boardLeft + 18 * R;
  if (boardLeft <= 56) return;

  const t = reducedMotion ? 0 : time;
  const winW = Math.min(boardLeft * 0.72, R * 6.4);
  const winH = Math.min(height * 0.44, R * 10.5);
  const winY = boardTop + R * 1.1;

  // Drifting evening clouds inside windows
  const drawCloud = (wx: number, phase: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(wx + 3, winY + 3, winW - 6, winH - 6, winW / 2);
    ctx.clip();
    const cx = wx + ((t * 6 + phase * 30) % (winW + 40)) - 20;
    const cy = winY + winH * (0.28 + (phase % 2) * 0.15);
    ctx.fillStyle = "rgba(255,244,234,0.52)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, winW * 0.24, R * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + winW * 0.14, cy - R * 0.14, winW * 0.16, R * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const leftWinX = Math.max(18, boardLeft * 0.5 - winW * 0.5);
  const rightWinX = Math.min(width - winW - 18, boardRight + (width - boardRight) * 0.5 - winW * 0.5);
  drawCloud(leftWinX, 0);
  drawCloud(rightWinX, 1.7);

  // Swaying pendant lamps
  const drawLamp = (lx: number, phase: number) => {
    ctx.save();
    ctx.translate(lx, 0);
    ctx.rotate(Math.sin(t * 1.1 + phase) * 0.035);
    const cordLen = Math.max(24, boardTop * 0.55 + R * 0.6);
    ctx.strokeStyle = "#7A5A5D";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, cordLen);
    ctx.stroke();

    // Warm light cone
    const glow = ctx.createRadialGradient(0, cordLen + R * 0.5, 2, 0, cordLen + R * 0.8, R * 2.4);
    glow.addColorStop(0, "rgba(255,226,148,0.42)");
    glow.addColorStop(1, "rgba(255,226,148,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, cordLen + R * 0.8, R * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Soft 3D peach shade
    const shade = ctx.createLinearGradient(-R, cordLen, R, cordLen + R);
    shade.addColorStop(0, "#FCE4D2");
    shade.addColorStop(1, "#E89970");
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(-R * 0.35, cordLen);
    ctx.lineTo(R * 0.35, cordLen);
    ctx.lineTo(R * 0.95, cordLen + R * 0.72);
    ctx.lineTo(-R * 0.95, cordLen + R * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (boardLeft > 90) {
    drawLamp(leftWinX + winW * 0.5, 0.3);
    drawLamp(rightWinX + winW * 0.5, 2.1);
  }

  // Swaying potted plant on desk left edge
  const deskY = boardTop + 22.85 * R;
  const drawPlant = (px: number, phase: number) => {
    ctx.save();
    ctx.translate(px, deskY + R * 0.15);
    const sway = Math.sin(t * 1.6 + phase) * 0.08;
    // Pot
    const pot = ctx.createLinearGradient(-R * 0.6, -R * 0.9, R * 0.6, 0);
    pot.addColorStop(0, "#FFA58C");
    pot.addColorStop(1, "#C2412A");
    ctx.fillStyle = pot;
    ctx.beginPath();
    ctx.moveTo(-R * 0.6, -R * 0.9);
    ctx.lineTo(R * 0.6, -R * 0.9);
    ctx.lineTo(R * 0.45, 0);
    ctx.lineTo(-R * 0.45, 0);
    ctx.closePath();
    ctx.fill();

    // Swaying leaves
    ctx.translate(0, -R * 0.9);
    ctx.rotate(sway);
    ctx.fillStyle = "#B8C728";
    ctx.beginPath();
    ctx.ellipse(-R * 0.42, -R * 0.62, R * 0.24, R * 0.64, -0.45, 0, Math.PI * 2);
    ctx.ellipse(R * 0.42, -R * 0.58, R * 0.24, R * 0.6, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#D4DE3A";
    ctx.beginPath();
    ctx.ellipse(0, -R * 0.88, R * 0.24, R * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  if (boardLeft > 75) {
    drawPlant(Math.max(36, boardLeft - R * 1.9), 0.5);
  }
}

export function buddyBackdropKey(buddy: BuddyKey): BuddyKey {
  return buddy;
}
