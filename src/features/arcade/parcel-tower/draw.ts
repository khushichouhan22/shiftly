import { PARCEL_PALETTES, SCENE_COLORS } from "@/assets/arcade/parcel-tower";
import { alpha, PALETTE } from "@/assets/arcade/palette";
import { drawSprite, type SpriteSet } from "../shell/sprites";
import { stageFont, type CanvasView } from "../shell/useCanvas";
import { CONFIG, type ActiveParcel, type Floor, type ParcelLook, type World } from "./logic";

export type BuddySpriteKey = "buddyIdle" | "buddyCheer" | "buddyWobble" | "buddyCover";

export interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface PerfectEdgeFlash {
  x: number;
  y: number;
  width: number;
  life: number;
  maxLife: number;
}

export interface VisualFX {
  dust: DustPuff[];
  flashes: PerfectEdgeFlash[];
}

interface GradCache {
  scaleKey: number;
  front: Partial<Record<ParcelLook, CanvasGradient>>;
  top: Partial<Record<ParcelLook, CanvasGradient>>;
  tape: Partial<Record<ParcelLook, CanvasGradient>>;
}

const gradCache: GradCache = { scaleKey: -1, front: {}, top: {}, tape: {} };

function ensureParcelGradients(ctx: CanvasRenderingContext2D, scale: number): void {
  const key = Math.round(scale * 1000);
  if (gradCache.scaleKey === key) return;
  gradCache.scaleKey = key;
  gradCache.front = {};
  gradCache.top = {};
  gradCache.tape = {};

  const h = CONFIG.floorHeight * scale;
  const depthY = 10 * scale;
  for (const look of Object.keys(PARCEL_PALETTES) as ParcelLook[]) {
    const pal = PARCEL_PALETTES[look];
    const fg = ctx.createLinearGradient(0, 0, 0, h);
    fg.addColorStop(0, pal.frontTop);
    fg.addColorStop(0.55, pal.frontMid);
    fg.addColorStop(1, pal.frontBot);
    gradCache.front[look] = fg;

    const tg = ctx.createLinearGradient(0, -depthY, 0, 0);
    tg.addColorStop(0, pal.topLeft);
    tg.addColorStop(1, pal.topRight);
    gradCache.top[look] = tg;

    const tapeG = ctx.createLinearGradient(0, 0, 0, h);
    tapeG.addColorStop(0, pal.tapeTop);
    tapeG.addColorStop(1, pal.tapeBot);
    gradCache.tape[look] = tapeG;
  }
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const a = Number.parseInt(hexA.slice(1), 16);
  const b = Number.parseInt(hexB.slice(1), 16);
  const r = lerpChannel((a >> 16) & 255, (b >> 16) & 255, t);
  const g = lerpChannel((a >> 8) & 255, (b >> 8) & 255, t);
  const bl = lerpChannel(a & 255, b & 255, t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function sampleSky(camFloor: number): { top: string; bot: string; cloud: string; nightFactor: number } {
  const zones = SCENE_COLORS.zones;
  let idx = 0;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z && camFloor >= z.minFloor) idx = i;
  }
  const cur = zones[idx] ?? zones[0];
  const next = zones[idx + 1];
  let t = 0;
  if (next) {
    const blendStart = next.minFloor - 3;
    if (camFloor > blendStart) {
      t = Math.min(1, Math.max(0, (camFloor - blendStart) / 3));
    }
  }
  const top = next && t > 0 ? lerpHex(cur.top, next.top, t) : cur.top;
  const bot = next && t > 0 ? lerpHex(cur.bot, next.bot, t) : cur.bot;
  const cloud = next && t > 0 ? lerpHex(cur.cloud, next.cloud, t) : cur.cloud;

  const nightStart = 57;
  const nightFactor = Math.min(1, Math.max(0, (camFloor - nightStart) / 4));
  return { top, bot, cloud, nightFactor };
}

function swayForFloor(index: number, floorsPlaced: number, time: number): number {
  const amp = Math.min(15, Math.max(0, (floorsPlaced - 3) * 0.32));
  if (amp <= 0 || floorsPlaced <= 0) return 0;
  return Math.sin(time * 1.15) * amp * (index / floorsPlaced);
}

const CLOUD_PUFFS = [
  [0, 0, 0.34],
  [-0.32, 0.08, 0.26],
  [0.34, 0.09, 0.26],
] as const;

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, opacity: number): void {
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.fillStyle = color;
  // Each circle starts its own shape: joined by lines they leave thin gaps where they overlap.
  ctx.beginPath();
  for (const [dx, dy, r] of CLOUD_PUFFS) {
    ctx.moveTo(x + (dx + r) * size, y + dy * size);
    ctx.arc(x + dx * size, y + dy * size, r * size, 0, Math.PI * 2);
  }
  ctx.roundRect(x - size * 0.56, y + size * 0.05, size * 1.14, size * 0.3, size * 0.15);
  ctx.fill();
  ctx.restore();
}

function drawStreetScene(
  ctx: CanvasRenderingContext2D,
  view: CanvasView,
  scale: number,
  groundScreenY: number,
  centerX: number,
  time: number,
): void {
  if (groundScreenY > view.height + 260) return;

  const st = SCENE_COLORS.street;
  const cx = centerX;

  // Soft back hills across full width
  ctx.save();
  ctx.fillStyle = st.hillBack;
  ctx.beginPath();
  ctx.moveTo(0, groundScreenY);
  const hillStep = 140 * scale;
  for (let x = -hillStep; x <= view.width + hillStep; x += hillStep) {
    ctx.quadraticCurveTo(x + hillStep * 0.5, groundScreenY - 58 * scale, x + hillStep, groundScreenY - 12 * scale);
  }
  ctx.lineTo(view.width, groundScreenY + 30);
  ctx.lineTo(0, groundScreenY + 30);
  ctx.closePath();
  ctx.fill();

  // Midground warehouse on left of tower pad
  const whW = 145 * scale;
  const whH = 88 * scale;
  const whX = cx - 128 * scale - whW;
  const whY = groundScreenY - whH;
  ctx.fillStyle = st.warehouseWall;
  ctx.beginPath();
  ctx.roundRect(whX, whY, whW, whH, [10 * scale, 10 * scale, 0, 0]);
  ctx.fill();
  ctx.fillStyle = st.warehouseRoof;
  ctx.beginPath();
  ctx.moveTo(whX - 8 * scale, whY + 4 * scale);
  ctx.lineTo(whX + whW / 2, whY - 26 * scale);
  ctx.lineTo(whX + whW + 8 * scale, whY + 4 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = st.warehouseDoor;
  ctx.beginPath();
  ctx.roundRect(whX + whW * 0.3, groundScreenY - 48 * scale, whW * 0.42, 48 * scale, [6 * scale, 6 * scale, 0, 0]);
  ctx.fill();

  // Houses & swaying trees repeated across wide desktop screens
  const blockStep = 165 * scale;
  const halfCols = Math.ceil(view.width / 2 / blockStep) + 1;
  for (const side of [-1, 1] as const) {
    for (let k = 1; k <= halfCols; k++) {
      const bx = cx + side * (145 * scale + k * blockStep);
      if (bx < -160 || bx > view.width + 160) continue;
      if (side === -1 && k === 1) continue; // warehouse occupies left slot 1

      const idx = (k + (side > 0 ? 1 : 2)) % st.houseWalls.length;
      const hw = 78 * scale;
      const hh = (62 + (k % 2) * 14) * scale;
      const hx = bx - hw / 2;
      const hy = groundScreenY - hh;

      ctx.fillStyle = st.houseWalls[idx] ?? st.warehouseWall;
      ctx.beginPath();
      ctx.roundRect(hx, hy, hw, hh, [8 * scale, 8 * scale, 0, 0]);
      ctx.fill();

      ctx.fillStyle = st.houseRoofs[idx] ?? st.warehouseRoof;
      ctx.beginPath();
      ctx.moveTo(hx - 6 * scale, hy + 2 * scale);
      ctx.lineTo(bx, hy - 22 * scale);
      ctx.lineTo(hx + hw + 6 * scale, hy + 2 * scale);
      ctx.closePath();
      ctx.fill();

      // Window
      ctx.fillStyle = alpha(PALETTE.paper, 0.85);
      ctx.beginPath();
      ctx.roundRect(bx - 11 * scale, hy + 18 * scale, 22 * scale, 18 * scale, 4 * scale);
      ctx.fill();

      // Swaying tree beside house
      const tx = bx + side * 56 * scale;
      const sway = Math.sin(time * 1.4 + k * 1.7 + side) * 3 * scale;
      ctx.fillStyle = st.treeTrunk;
      ctx.beginPath();
      ctx.roundRect(tx - 4 * scale, groundScreenY - 32 * scale, 8 * scale, 32 * scale, 3 * scale);
      ctx.fill();
      ctx.fillStyle = k % 2 === 0 ? st.treeLeafA : st.treeLeafB;
      ctx.beginPath();
      ctx.arc(tx + sway, groundScreenY - 40 * scale, 18 * scale, 0, Math.PI * 2);
      ctx.arc(tx - 10 * scale + sway * 0.7, groundScreenY - 32 * scale, 12 * scale, 0, Math.PI * 2);
      ctx.arc(tx + 10 * scale + sway * 0.7, groundScreenY - 32 * scale, 12 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Delivery van gently parked/idling on the right side
  const vanX = cx + 135 * scale;
  const vanY = groundScreenY - 38 * scale + Math.sin(time * 5.2) * 0.7;
  ctx.fillStyle = st.vanBody;
  ctx.beginPath();
  ctx.roundRect(vanX, vanY, 64 * scale, 34 * scale, 8 * scale);
  ctx.fill();
  ctx.fillStyle = st.vanCab;
  ctx.beginPath();
  ctx.roundRect(vanX + 46 * scale, vanY + 6 * scale, 26 * scale, 28 * scale, [4 * scale, 8 * scale, 4 * scale, 0]);
  ctx.fill();
  ctx.fillStyle = st.vanStripe;
  ctx.fillRect(vanX + 6 * scale, vanY + 14 * scale, 34 * scale, 7 * scale);
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(vanX + 16 * scale, groundScreenY - 4 * scale, 7 * scale, 0, Math.PI * 2);
  ctx.arc(vanX + 56 * scale, groundScreenY - 4 * scale, 7 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Pavement, road with moving lane marks, and a lawn with bushes and flowers in front
  const below = Math.max(0, view.height - groundScreenY + 40);
  ctx.fillStyle = st.curb;
  ctx.fillRect(0, groundScreenY - 4 * scale, view.width, below);
  ctx.fillStyle = st.ground;
  ctx.fillRect(0, groundScreenY + 2 * scale, view.width, below);
  const roadY = groundScreenY + 30 * scale;
  const roadH = 62 * scale;
  ctx.fillStyle = alpha(PALETTE.inkSoft, 0.32);
  ctx.beginPath();
  ctx.roundRect(-20, roadY, view.width + 40, roadH, 10 * scale);
  ctx.fill();
  ctx.fillStyle = alpha(PALETTE.paper, 0.75);
  for (let x = (cx % (74 * scale)) - 74 * scale; x < view.width; x += 74 * scale) {
    ctx.beginPath();
    ctx.roundRect(x, roadY + roadH / 2 - 3 * scale, 40 * scale, 6 * scale, 3 * scale);
    ctx.fill();
  }
  const lawnY = roadY + roadH + 16 * scale;
  if (lawnY < view.height) {
    ctx.fillStyle = st.treeLeafA;
    ctx.beginPath();
    ctx.moveTo(0, view.height + 20);
    ctx.lineTo(0, lawnY + 10 * scale);
    const step = 120 * scale;
    for (let x = 0; x < view.width + step; x += step) ctx.quadraticCurveTo(x + step / 2, lawnY - 10 * scale, x + step, lawnY + 8 * scale);
    ctx.lineTo(view.width + step, view.height + 20);
    ctx.fill();
    const flowers = [PALETTE.white, PALETTE.lav, PALETTE.peach, PALETTE.red] as const;
    const gap = 46 * scale;
    for (let i = 0; i * gap < view.width + gap; i++) {
      const fx = i * gap + ((i * 37) % 23) * scale;
      const fy = lawnY + (26 + ((i * 53) % 60)) * scale;
      const lean = Math.sin(time * 1.6 + i) * 1.5 * scale;
      if (i % 4 === 1) {
        ctx.fillStyle = st.treeLeafB;
        ctx.beginPath();
        for (const [dx, r] of [[-14, 13], [0, 18], [15, 12]] as const) {
          ctx.moveTo(fx + (dx + r) * scale, fy);
          ctx.arc(fx + dx * scale, fy, r * scale, 0, Math.PI * 2);
        }
        ctx.fill();
        continue;
      }
      ctx.fillStyle = flowers[i % flowers.length] ?? PALETTE.white;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const x = fx + lean + Math.cos(a) * 4.2 * scale;
        const y = fy + Math.sin(a) * 4.2 * scale;
        ctx.moveTo(x + 3 * scale, y);
        ctx.arc(x, y, 3 * scale, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(fx + lean, fy, 2.6 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Landing pad mat under base parcel
  ctx.fillStyle = alpha(PALETTE.ink, 0.12);
  ctx.beginPath();
  ctx.roundRect(cx - 115 * scale, groundScreenY - 2 * scale, 230 * scale, 8 * scale, 4 * scale);
  ctx.fill();
}

function drawScenery(
  ctx: CanvasRenderingContext2D,
  view: CanvasView,
  world: World,
  scale: number,
  towerTopScreenY: number,
  time: number,
): void {
  const camFloor = world.camY / CONFIG.floorHeight;
  const sky = sampleSky(camFloor);

  const bg = ctx.createLinearGradient(0, 0, 0, view.height);
  bg.addColorStop(0, sky.top);
  bg.addColorStop(1, sky.bot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, view.width, view.height);

  // Night stars & celestial props (zone 60+)
  if (sky.nightFactor > 0.02) {
    ctx.save();
    ctx.globalAlpha = sky.nightFactor;
    const starCols = Math.max(12, Math.ceil(view.width / 70));
    ctx.fillStyle = SCENE_COLORS.props.star;
    for (let i = 0; i < starCols * 3; i++) {
      const sx = ((i * 197 + 43) % 1000) * 0.001 * view.width;
      const sy = ((i * 313 + 71) % 1000) * 0.001 * view.height;
      const twinkle = 0.45 + 0.55 * Math.sin(time * 2.5 + i * 1.3);
      ctx.globalAlpha = sky.nightFactor * twinkle;
      const r = (1.5 + (i % 3) * 0.9) * Math.min(1.2, scale);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moon
    ctx.globalAlpha = sky.nightFactor * 0.92;
    const moonX = view.width * 0.16;
    const moonY = view.top + 88 * scale;
    ctx.fillStyle = SCENE_COLORS.props.moon;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 28 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = alpha(PALETTE.ink, 0.12);
    ctx.beginPath();
    ctx.arc(moonX - 8 * scale, moonY - 5 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.arc(moonX + 9 * scale, moonY + 7 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Smiling planet on right
    const px = view.width * 0.84;
    const py = view.top + 135 * scale + Math.sin(time * 0.8) * 6;
    ctx.fillStyle = SCENE_COLORS.props.planetBody;
    ctx.beginPath();
    ctx.arc(px, py, 26 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = SCENE_COLORS.props.planetRing;
    ctx.lineWidth = 4 * scale;
    ctx.beginPath();
    ctx.ellipse(px, py + 2 * scale, 42 * scale, 10 * scale, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    // Cute smiling face on planet
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(px - 7 * scale, py - 4 * scale, 2.2 * scale, 0, Math.PI * 2);
    ctx.arc(px + 7 * scale, py - 4 * scale, 2.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(px, py, 6 * scale, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Friendly rocket cruising upward
    const rCycle = (time * 38) % (view.height + 240);
    const rx = view.width * 0.78;
    const ry = view.height + 100 - rCycle;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.fillStyle = SCENE_COLORS.props.rocketFlame;
    ctx.beginPath();
    ctx.moveTo(-6 * scale, 16 * scale);
    ctx.lineTo(0, (30 + Math.sin(time * 30) * 4) * scale);
    ctx.lineTo(6 * scale, 16 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = SCENE_COLORS.props.rocketBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10 * scale, 20 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = SCENE_COLORS.props.rocketFin;
    ctx.beginPath();
    ctx.moveTo(-9 * scale, 8 * scale);
    ctx.lineTo(-16 * scale, 18 * scale);
    ctx.lineTo(-7 * scale, 16 * scale);
    ctx.moveTo(9 * scale, 8 * scale);
    ctx.lineTo(16 * scale, 18 * scale);
    ctx.lineTo(7 * scale, 16 * scale);
    ctx.fill();
    ctx.fillStyle = PALETTE.sky;
    ctx.beginPath();
    ctx.arc(0, -4 * scale, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  // Soft clouds across the full width (fade out high in space)
  const cloudOpacity = camFloor < 58 ? 0.85 : Math.max(0, 0.85 * (1 - (camFloor - 58) / 5));
  if (cloudOpacity > 0.02) {
    const cloudCount = Math.max(4, Math.ceil(view.width / 220));
    const denseBoost = camFloor >= 22 && camFloor <= 42 ? 1.25 : 1;
    for (let i = 0; i < cloudCount; i++) {
      const speed = 10 + (i % 3) * 5;
      const span = view.width + 240;
      const cx = ((i * 250 + time * speed) % span) - 120;
      const baseScreenY = view.top + 60 + ((i * 113) % Math.max(180, Math.floor(view.height * 0.55)));
      const parallaxY = ((baseScreenY + world.camY * 0.18 * scale) % (view.height * 0.85)) + view.top * 0.5;
      const size = (64 + (i % 3) * 26) * scale * denseBoost;
      drawCloud(ctx, cx, parallaxY, size, sky.cloud, cloudOpacity * (0.55 + (i % 2) * 0.25));
    }
  }

  // Zone 10-24: birds and kites
  if (camFloor >= 8 && camFloor <= 28) {
    const alphaZone = Math.min(1, (camFloor - 8) / 2, (28 - camFloor) / 3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alphaZone) * 0.85;
    // Birds
    ctx.strokeStyle = alpha(PALETTE.ink, 0.55);
    ctx.lineWidth = 2.2 * scale;
    ctx.lineCap = "round";
    for (let b = 0; b < 4; b++) {
      const bx = ((b * 310 + time * 42) % (view.width + 160)) - 80;
      const by = view.top + 90 + b * 65 + Math.sin(time * 3 + b) * 8;
      const flap = Math.sin(time * 8 + b * 1.4) * 5 * scale;
      ctx.beginPath();
      ctx.moveTo(bx - 10 * scale, by + flap);
      ctx.quadraticCurveTo(bx - 4 * scale, by - 5 * scale, bx, by);
      ctx.quadraticCurveTo(bx + 4 * scale, by - 5 * scale, bx + 10 * scale, by + flap);
      ctx.stroke();
    }
    // Kites
    for (let k = 0; k < 2; k++) {
      const kx = view.width * (k === 0 ? 0.18 : 0.82) + Math.sin(time * 0.9 + k * 2) * 18;
      const ky = view.top + 140 + k * 90 + Math.cos(time * 1.1 + k) * 12;
      ctx.fillStyle = k === 0 ? PALETTE.flame : PALETTE.lime;
      ctx.beginPath();
      ctx.moveTo(kx, ky - 14 * scale);
      ctx.lineTo(kx + 11 * scale, ky);
      ctx.lineTo(kx, ky + 16 * scale);
      ctx.lineTo(kx - 11 * scale, ky);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = alpha(PALETTE.white, 0.8);
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(kx, ky + 16 * scale);
      ctx.quadraticCurveTo(kx + Math.sin(time * 5 + k) * 12, ky + 32 * scale, kx - 8 * scale, ky + 48 * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Zone 25-39: hot-air balloon
  if (camFloor >= 22 && camFloor <= 42) {
    const a = Math.min(1, (camFloor - 22) / 3, (42 - camFloor) / 3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    const bx = view.width * 0.82 + Math.sin(time * 0.4) * 24;
    const by = view.top + 160 + Math.cos(time * 0.7) * 14;
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.arc(bx, by, 24 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.ellipse(bx, by, 11 * scale, 24 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.inkSoft;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(bx - 8 * scale, by + 22 * scale);
    ctx.lineTo(bx - 6 * scale, by + 34 * scale);
    ctx.moveTo(bx + 8 * scale, by + 22 * scale);
    ctx.lineTo(bx + 6 * scale, by + 34 * scale);
    ctx.stroke();
    ctx.fillStyle = PALETTE.peachDeep;
    ctx.beginPath();
    ctx.roundRect(bx - 8 * scale, by + 34 * scale, 16 * scale, 11 * scale, 3 * scale);
    ctx.fill();
    ctx.restore();
  }

  // Zone 40-59: sunset plane trailing a banner
  if (camFloor >= 37 && camFloor <= 62) {
    const a = Math.min(1, (camFloor - 37) / 3, (62 - camFloor) / 3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    const px = ((time * 58) % (view.width + 320)) - 100;
    const py = view.top + 115 + Math.sin(time * 2) * 8;
    // Banner
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.roundRect(px - 88 * scale, py - 9 * scale, 64 * scale, 18 * scale, 4 * scale);
    ctx.fill();
    ctx.strokeStyle = PALETTE.lavInk;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(px - 24 * scale, py);
    ctx.lineTo(px - 14 * scale, py);
    ctx.stroke();
    // Plane body
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.ellipse(px, py, 16 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.roundRect(px - 4 * scale, py - 15 * scale, 8 * scale, 12 * scale, 3 * scale);
    ctx.fill();
    ctx.restore();
  }

  // Ground street (zone 0-9, visible near bottom until scrolled off)
  const groundScreenY = towerTopScreenY + world.camY * scale;
  drawStreetScene(ctx, view, scale, groundScreenY, view.width / 2 - world.camX * scale, time);
}

function drawParcelBox(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  bottomY: number,
  widthWorld: number,
  look: ParcelLook,
  contentOffsetWorld: number,
  scale: number,
  time: number,
  options: {
    rotate?: number;
    squashAge?: number;
    isGolden?: boolean;
    perfect?: boolean;
    glowStreak?: boolean;
  } = {},
): void {
  const w = Math.max(4, widthWorld * scale);
  const h = CONFIG.floorHeight * scale;
  const depthY = 9 * scale;
  const skewX = 7 * scale;
  const pal = PARCEL_PALETTES[look];

  let sx = 1;
  let sy = 1;
  if (options.squashAge !== undefined && options.squashAge < 0.35) {
    const t = options.squashAge / 0.35;
    const sq = Math.exp(-9 * t) * Math.sin(t * Math.PI * 3.5) * 0.16;
    sy = 1 - sq;
    sx = 1 + sq * 0.6;
  }

  ctx.save();
  ctx.translate(centerX, bottomY);
  if (options.rotate) ctx.rotate(options.rotate);
  ctx.scale(sx, sy);

  // Move origin to top-left of front face
  ctx.translate(-w / 2, -h);

  // Soft glow when streak >= 5
  if (options.glowStreak) {
    const pulse = 0.22 + 0.1 * Math.sin(time * 6);
    ctx.strokeStyle = alpha(PALETTE.gold, pulse);
    ctx.lineWidth = 8 * scale;
    ctx.beginPath();
    ctx.roundRect(-2 * scale, -2 * scale, w + 4 * scale, h + 4 * scale, 8 * scale);
    ctx.stroke();
  }

  // Top face (3D depth)
  ctx.fillStyle = gradCache.top[look] ?? pal.topLeft;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(skewX, -depthY);
  ctx.lineTo(w - skewX, -depthY);
  ctx.lineTo(w, 1);
  ctx.closePath();
  ctx.fill();

  // Front face
  const r = Math.min(6 * scale, w * 0.25);
  ctx.fillStyle = gradCache.front[look] ?? pal.frontMid;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, r);
  ctx.fill();

  // Clipped tape, label, shine & inner shading
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, r);
  ctx.clip();

  const contentCenterX = w / 2 + contentOffsetWorld * scale;
  const tapeW = (look === "lav" ? 16 : 22) * scale;
  ctx.fillStyle = gradCache.tape[look] ?? pal.tapeTop;
  ctx.fillRect(contentCenterX - tapeW / 2, 0, tapeW, h);

  if (look === "lav") {
    // Gift horizontal ribbon
    ctx.fillRect(0, h * 0.42, w, 10 * scale);
  } else {
    // Shipping label / stamp
    const lblX = contentCenterX + 26 * scale;
    const lblY = h * 0.22;
    const lblW = 30 * scale;
    const lblH = 22 * scale;
    ctx.fillStyle = pal.labelBg;
    ctx.beginPath();
    ctx.roundRect(lblX, lblY, lblW, lblH, 3 * scale);
    ctx.fill();
    ctx.fillStyle = alpha(pal.labelInk, 0.55);
    ctx.fillRect(lblX + 4 * scale, lblY + 5 * scale, lblW - 10 * scale, 3 * scale);
    ctx.fillRect(lblX + 4 * scale, lblY + 11 * scale, lblW - 14 * scale, 2.5 * scale);
    ctx.fillStyle = alpha(PALETTE.red, 0.5);
    ctx.beginPath();
    ctx.arc(lblX + lblW - 7 * scale, lblY + lblH - 6 * scale, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft top highlight & bottom shade (no outline)
  ctx.fillStyle = alpha(PALETTE.white, 0.24);
  ctx.fillRect(0, 0, w, 4 * scale);
  ctx.fillStyle = alpha(pal.shadow, 0.22);
  ctx.fillRect(0, h - 5 * scale, w, 5 * scale);

  // Gold sheen sweep
  if (options.isGolden || look === "gold") {
    const sweep = ((time * 1.1) % 2.4) - 0.6;
    const gx = sweep * w;
    ctx.fillStyle = alpha(PALETTE.white, 0.35);
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx + 18 * scale, 0);
    ctx.lineTo(gx - 6 * scale, h);
    ctx.lineTo(gx - 24 * scale, h);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

function drawBalloonsOnParcel(ctx: CanvasRenderingContext2D, cx: number, topY: number, parcelW: number, scale: number, time: number): void {
  const colors = SCENE_COLORS.props.balloonColors;
  const offsets = [-0.32, 0, 0.32];
  for (let i = 0; i < offsets.length; i++) {
    const off = offsets[i] ?? 0;
    const ax = cx + parcelW * off * scale;
    const bx = ax + Math.sin(time * 3.2 + i * 1.5) * 6 * scale;
    const by = topY - (48 + (i === 1 ? 12 : 0)) * scale;

    ctx.strokeStyle = alpha(PALETTE.inkSoft, 0.7);
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(ax, topY);
    ctx.quadraticCurveTo((ax + bx) / 2, topY - 22 * scale, bx, by + 13 * scale);
    ctx.stroke();

    ctx.fillStyle = colors[i % colors.length] ?? PALETTE.red;
    ctx.beginPath();
    ctx.ellipse(bx, by, 11 * scale, 14 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = alpha(PALETTE.white, 0.45);
    ctx.beginPath();
    ctx.ellipse(bx - 3.5 * scale, by - 4.5 * scale, 3 * scale, 5 * scale, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Share of the swing the trolley follows; the rest leans the rope. */
const TROLLEY_FOLLOW = 0.74;
/** Rail height above the hanging parcel, in world units. */
const CRANE_ABOVE = 72;

function drawCrane(
  ctx: CanvasRenderingContext2D,
  view: CanvasView,
  world: World,
  p: ActiveParcel,
  parcelScreenX: number,
  parcelTopScreenY: number,
  craneAnchorTopY: number,
  scale: number,
  time: number,
): void {
  const cr = SCENE_COLORS.crane;
  // The trolley runs along the rail with the parcel and lags a little, so the rope leans with the swing.
  const middleX = view.width / 2 + (p.anchorX - world.camX) * scale;
  const trolleyX = middleX + (parcelScreenX - middleX) * TROLLEY_FOLLOW;
  const rawCraneY = craneAnchorTopY - CRANE_ABOVE * scale;
  const craneY = world.phase === "playing" ? Math.max(view.top + 22 * scale, rawCraneY) : rawCraneY;
  if (craneY < -80) return;

  // Coral crane rail over the whole width, with soft joints
  ctx.fillStyle = cr.armDark;
  ctx.fillRect(0, craneY - 12 * scale, view.width, 13 * scale);
  ctx.fillStyle = cr.armMid;
  ctx.fillRect(0, craneY - 12 * scale, view.width, 9 * scale);
  ctx.fillStyle = cr.armLight;
  ctx.fillRect(0, craneY - 11 * scale, view.width, 2.5 * scale);
  ctx.fillStyle = cr.jointLight;
  for (let x = ((((-world.camX * scale) % (120 * scale)) + 120 * scale) % (120 * scale)) - 60 * scale; x < view.width + 20; x += 120 * scale) {
    ctx.beginPath();
    ctx.arc(x, craneY - 6 * scale, 3.4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rope leaning with swing (only attached while spawning / swinging)
  if (p.state !== "falling") {
    ctx.strokeStyle = cr.rope;
    ctx.lineWidth = 3 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(trolleyX, craneY + 8 * scale);
    ctx.lineTo(parcelScreenX, parcelTopScreenY - 10 * scale);
    ctx.stroke();

    // Claw holding parcel
    ctx.strokeStyle = cr.jointDark;
    ctx.lineWidth = 4 * scale;
    ctx.beginPath();
    ctx.arc(parcelScreenX, parcelTopScreenY - 2 * scale, 14 * scale, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    // Open claw left hanging at trolley
    const clawY = craneY + 28 * scale;
    ctx.strokeStyle = cr.rope;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(trolleyX, craneY + 8 * scale);
    ctx.lineTo(trolleyX, clawY);
    ctx.stroke();

    ctx.strokeStyle = cr.jointDark;
    ctx.lineWidth = 4 * scale;
    ctx.beginPath();
    ctx.moveTo(trolleyX - 18 * scale, clawY + 12 * scale);
    ctx.quadraticCurveTo(trolleyX - 14 * scale, clawY, trolleyX, clawY);
    ctx.quadraticCurveTo(trolleyX + 14 * scale, clawY, trolleyX + 18 * scale, clawY + 12 * scale);
    ctx.stroke();
  }

  // Friendly coral & gold trolley carriage
  ctx.fillStyle = cr.armMid;
  ctx.beginPath();
  ctx.roundRect(trolleyX - 24 * scale, craneY - 20 * scale, 48 * scale, 26 * scale, 10 * scale);
  ctx.fill();
  ctx.fillStyle = cr.armLight;
  ctx.beginPath();
  ctx.roundRect(trolleyX - 20 * scale, craneY - 17 * scale, 40 * scale, 8 * scale, 4 * scale);
  ctx.fill();
  ctx.fillStyle = cr.jointLight;
  ctx.beginPath();
  ctx.arc(trolleyX, craneY - 5 * scale, 8 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Windsock on the trolley (active or 1-parcel preview)
  if (p.windVisual !== 0) {
    const dir = p.windVisual;
    const poleX = trolleyX + 26 * scale;
    const poleTopY = craneY - 34 * scale;
    ctx.strokeStyle = PALETTE.inkSoft;
    ctx.lineWidth = 2.5 * scale;
    ctx.beginPath();
    ctx.moveTo(poleX, craneY - 16 * scale);
    ctx.lineTo(poleX, poleTopY);
    ctx.stroke();

    const flutter = Math.sin(time * 13) * 3.5 * scale;
    const sockLen = (p.windIsPreview ? 26 : 36) * scale * dir;
    for (let s = 0; s < 3; s++) {
      const f0 = s / 3;
      const f1 = (s + 1) / 3;
      const x0 = poleX + sockLen * f0;
      const x1 = poleX + sockLen * f1;
      const y0 = poleTopY + flutter * f0;
      const y1 = poleTopY + flutter * f1;
      const r0 = (7 - s * 1.4) * scale;
      const r1 = (7 - (s + 1) * 1.4) * scale;
      ctx.fillStyle = s % 2 === 0 ? cr.windsockA : cr.windsockB;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - r0);
      ctx.lineTo(x1, y1 - r1);
      ctx.lineTo(x1, y1 + r1);
      ctx.lineTo(x0, y0 + r0);
      ctx.closePath();
      ctx.fill();
    }

    if (p.windIsPreview) {
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.roundRect(poleX + dir * 20 * scale - 24 * scale, poleTopY - 26 * scale, 48 * scale, 16 * scale, 8 * scale);
      ctx.fill();
      ctx.fillStyle = PALETTE.flame;
      ctx.font = stageFont(10 * scale);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Wind!", poleX + dir * 20 * scale, poleTopY - 18 * scale);
    }
  }

  // Balloon slow counter near the crane
  if (world.slowRemaining > 0) {
    const bx = trolleyX - 48 * scale;
    const by = craneY - 4 * scale;
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.roundRect(bx - 22 * scale, by - 13 * scale, 44 * scale, 26 * scale, 13 * scale);
    ctx.fill();
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.ellipse(bx - 8 * scale, by, 5.5 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = stageFont(13 * scale);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`x${world.slowRemaining}`, bx + 1 * scale, by + 0.5 * scale);
  }
}

function drawWindStreaks(ctx: CanvasRenderingContext2D, view: CanvasView, windDir: -1 | 0 | 1, isPreview: boolean, scale: number, time: number): void {
  if (windDir === 0) return;
  ctx.save();
  ctx.strokeStyle = alpha(PALETTE.white, isPreview ? 0.32 : 0.6);
  ctx.lineWidth = (isPreview ? 2 : 3) * scale;
  ctx.lineCap = "round";
  const count = isPreview ? 5 : 10;
  for (let i = 0; i < count; i++) {
    const speed = (isPreview ? 140 : 280) * windDir;
    const rawX = (i * 193 + time * speed) % (view.width + 160);
    const x = rawX < -80 ? rawX + view.width + 160 : rawX;
    const y = view.top + 40 + ((i * 97) % Math.max(200, view.height - view.top - 100));
    const len = (isPreview ? 34 : 58) * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5 * windDir, y - 5 * scale, x + len * windDir, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeightSignAndFlag(
  ctx: CanvasRenderingContext2D,
  floor: Floor,
  sx: number,
  syTop: number,
  scale: number,
  time: number,
): void {
  const isMilestone = floor.index === 10 || floor.index === 25 || floor.index === 40 || floor.index === 60;
  const isDecade = floor.index > 0 && floor.index % 10 === 0;
  if (!isMilestone && !isDecade) return;

  const halfW = (floor.width * scale) / 2;

  // Height sign on the left side every 10 floors
  if (isDecade) {
    const signX = sx - halfW - 26 * scale;
    const signY = syTop + (CONFIG.floorHeight * scale) / 2;
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.roundRect(signX - 18 * scale, signY - 12 * scale, 36 * scale, 24 * scale, 12 * scale);
    ctx.fill();
    ctx.fillStyle = PALETTE.lime;
    ctx.font = stageFont(12 * scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${floor.index}`, signX, signY + 0.5 * scale);
  }

  // Milestone pennant flag on the right side (10, 25, 40, 60)
  if (isMilestone) {
    const fx = sx + halfW + 6 * scale;
    const fy = syTop + 6 * scale;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.5 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(fx, fy + 26 * scale);
    ctx.lineTo(fx, fy - 18 * scale);
    ctx.stroke();

    const wave = Math.sin(time * 6 + floor.index) * 3 * scale;
    ctx.fillStyle = floor.index === 60 ? PALETTE.gold : floor.index === 40 ? PALETTE.lavInk : floor.index === 25 ? PALETTE.skyDeep : PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 18 * scale);
    ctx.lineTo(fx + 32 * scale, fy - 11 * scale + wave);
    ctx.lineTo(fx, fy - 2 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.white;
    ctx.font = stageFont(9 * scale);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${floor.index}`, fx + 4 * scale, fy - 10 * scale + wave * 0.4);
  }
}

/** World scale, and where the top of the tower sits: always low enough for the whole crane to fit under the score bar. */
export function stageOf(view: CanvasView): { scale: number; towerTopScreenY: number } {
  // 0.4: the widest parcel stays on a phone screen at both ends of its swing.
  const scale = Math.min(0.4 * view.width, 250, (view.height - view.top) * 0.36) / CONFIG.initialWidth;
  const room = CONFIG.hangHeight + CONFIG.floorHeight + CRANE_ABOVE + 26;
  return { scale, towerTopScreenY: Math.max(view.top + room * scale, view.height * 0.62) };
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  view: CanvasView,
  world: World,
  sprites: SpriteSet<BuddySpriteKey>,
  fx: VisualFX,
  shakeOffset: { readonly x: number; readonly y: number },
  dt: number,
  time: number,
): void {
  const { scale, towerTopScreenY } = stageOf(view);

  ensureParcelGradients(ctx, scale);

  const screenX = (wx: number) => view.width / 2 + (wx - world.camX) * scale;
  const screenY = (wy: number) => towerTopScreenY - (wy - world.camY) * scale;

  ctx.save();
  ctx.translate(shakeOffset.x, shakeOffset.y);

  // 1. Background sky & parallax props
  drawScenery(ctx, view, world, scale, towerTopScreenY, time);

  // 2. Wind streaks in air
  if (world.phase === "playing") {
    drawWindStreaks(ctx, view, world.parcel.windVisual, world.parcel.windIsPreview, scale, time);
  }

  // 3. Tower floors (only draw those within viewport for 60fps on tall towers!)
  const floorPxH = CONFIG.floorHeight * scale;
  const glowStreak = world.streak >= 5;
  for (let i = 0; i < world.floors.length; i++) {
    const f = world.floors[i];
    if (!f) continue;
    const wyBottom = i * CONFIG.floorHeight;
    const syBottom = screenY(wyBottom);
    const syTop = syBottom - floorPxH;
    if (syTop > view.height + 60 || syBottom < -60) continue;

    const sway = swayForFloor(i, world.floorsPlaced, time);
    const sx = screenX(f.x + sway);
    drawParcelBox(ctx, sx, syBottom, f.width, f.look, f.contentOffset, scale, time, {
      squashAge: f.age,
      isGolden: f.look === "gold",
      perfect: f.perfect,
      glowStreak: glowStreak && i >= world.floors.length - 8,
    });
    drawHeightSignAndFlag(ctx, f, sx, syTop, scale, time);
  }

  // 5. Tumbling debris pieces
  for (const d of world.debris) {
    const sx = screenX(d.x);
    const sy = screenY(d.y);
    if (sy > view.height + 160 || sy < -160) continue;
    drawParcelBox(ctx, sx, sy, d.width, d.look, d.contentOffset, scale, time, { rotate: d.angle });
  }

  // 6. Active swinging / falling parcel + crane (crane stays at top during gameover pan so it doesn't pop out)
  if (world.phase === "playing" || world.phase === "gameover") {
    const p = world.parcel;
    let spawnSlide = 0;
    if (p.state === "spawning") {
      const t = p.spawnTimer / CONFIG.nextParcelDelay;
      spawnSlide = -t * t * 90;
    }
    const px = screenX(p.x);
    const pyBottom = screenY(p.y) + spawnSlide * scale;
    const pyTop = pyBottom - floorPxH;
    const craneAnchorTopY = screenY(world.floors.length * CONFIG.floorHeight + CONFIG.hangHeight) - floorPxH;

    drawCrane(ctx, view, world, p, px, pyTop, craneAnchorTopY, scale, time);

    if (world.phase === "playing") {
      if (p.hasBalloons) {
        drawBalloonsOnParcel(ctx, px, pyTop - 4 * scale, p.width, scale, time);
      }

      const swingTilt = p.state === "swinging" ? ((p.x - p.anchorX) / CONFIG.swingAmplitude) * -0.06 : 0;
      drawParcelBox(ctx, px, pyBottom, p.width, p.look, p.contentOffset, scale, time, {
        rotate: swingTilt,
        isGolden: p.isGolden,
      });
    }
  }

  // 6b. Buddy on the top floor, in front of the falling parcel: it lands behind them and they hop onto it
  const topFloor = world.floors[world.floors.length - 1];
  if (topFloor) {
    const topSway = swayForFloor(world.floorsPlaced, world.floorsPlaced, time);
    const topSurfaceY = world.floors.length * CONFIG.floorHeight;
    const bx = screenX(topFloor.x + topSway);
    const by = screenY(topSurfaceY + world.buddy.hopY);
    const footY = screenY(topSurfaceY);

    if (footY > -120 && footY < view.height + 120) {
      // Soft shadow under feet
      const shadowScale = Math.max(0.45, 1 - Math.abs(world.buddy.hopY) / 160);
      ctx.fillStyle = alpha(PALETTE.ink, 0.16 * shadowScale);
      ctx.beginPath();
      ctx.ellipse(bx, footY - 1 * scale, 22 * scale * shadowScale, 5.5 * scale * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      let spriteKey: BuddySpriteKey = "buddyIdle";
      let rot = 0;
      let bScaleX = 1;
      let bScaleY = 1;

      if (world.buddy.mood === "cheer") {
        spriteKey = "buddyCheer";
        bScaleY = 1 + Math.sin(time * 16) * 0.05;
      } else if (world.buddy.mood === "wobble") {
        spriteKey = "buddyWobble";
        rot = Math.sin(time * 24) * 0.22;
      } else if (world.buddy.mood === "cover") {
        spriteKey = "buddyCover";
      } else {
        // Look up / lean subtly toward the swinging parcel + idle breathing
        const dx = world.parcel.x - topFloor.x;
        rot = Math.max(-0.14, Math.min(0.14, dx / 900));
        const breath = Math.sin(time * 3.1) * 0.025;
        bScaleY = 1 + breath;
        bScaleX = 1 - breath * 0.6;
      }

      drawSprite(ctx, sprites[spriteKey], bx, by + 4 * scale, 76 * scale, {
        anchorX: 0.5,
        anchorY: 1,
        rotate: rot,
        scaleX: bScaleX,
        scaleY: bScaleY,
      });
    }
  }

  // First parcel: show what to do
  if (world.phase === "playing" && world.floorsPlaced === 0 && world.parcel.state === "swinging") {
    const pulse = 1 + Math.sin(time * 7) * 0.06;
    ctx.save();
    ctx.translate(view.width / 2, screenY(CONFIG.floorHeight * 3.1));
    ctx.scale(pulse, pulse);
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.roundRect(-46, -21, 92, 42, 21);
    ctx.fill();
    ctx.fillStyle = PALETTE.lime;
    ctx.font = stageFont(22);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Tap!", 0, 1);
    ctx.restore();
  }

  // 7. Coin shower particles
  for (const c of world.coins) {
    const cx = screenX(c.x);
    const cy = screenY(c.y);
    const spinW = Math.max(0.22, Math.abs(Math.cos(c.phase)));
    const r = 10 * scale;
    ctx.save();
    ctx.globalAlpha = Math.min(1, c.life * 2.5);
    ctx.translate(cx, cy);
    ctx.fillStyle = PARCEL_PALETTES.gold.frontBot;
    ctx.beginPath();
    ctx.ellipse(2 * scale, 1 * scale, r * spinW, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * spinW, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.ellipse(-2 * scale * spinW, -3 * scale, 2.5 * scale * spinW, 3.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 8. Dust puffs & perfect edge flashes
  for (let i = fx.dust.length - 1; i >= 0; i--) {
    const d = fx.dust[i];
    if (!d) continue;
    d.life -= dt;
    if (d.life <= 0) {
      fx.dust.splice(i, 1);
      continue;
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy -= 18 * dt;
    const t = d.life / d.maxLife;
    ctx.fillStyle = alpha(PALETTE.paper, t * 0.78);
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.radius * (1.4 - t * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = fx.flashes.length - 1; i >= 0; i--) {
    const fl = fx.flashes[i];
    if (!fl) continue;
    fl.life -= dt;
    if (fl.life <= 0) {
      fx.flashes.splice(i, 1);
      continue;
    }
    const t = fl.life / fl.maxLife;
    ctx.save();
    ctx.strokeStyle = alpha(PALETTE.white, t);
    ctx.lineWidth = 5 * scale * t;
    ctx.lineCap = "round";
    const half = (fl.width * scale) / 2;
    ctx.beginPath();
    ctx.moveTo(fl.x - half - 14 * scale * (1 - t), fl.y);
    ctx.lineTo(fl.x + half + 14 * scale * (1 - t), fl.y);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
