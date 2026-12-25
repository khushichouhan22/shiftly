import { CUSTOMER_LOOKS, MOODS, buddyArt, customerArt } from "@/assets/arcade/people";
import { PALETTE, alpha } from "@/assets/arcade/palette";
import { SCENE_COLORS, SHIFT_RUSH_ART } from "@/assets/arcade/shift-rush";
import { BUDDY_KEYS, type BuddyKey } from "@/components/ui";
import { drawSprite, type SpriteSet } from "../shell/sprites";
import { stageFont } from "../shell/useCanvas";
import { STATION_ORDER, isStationFree, type StageLayout, type StationBox } from "./layout";
import { CONFIG, NEEDS, type Boss, type Customer, type Need, type StationKey, type World } from "./logic";

type SpriteSpec = Record<string, { readonly art: ReturnType<typeof customerArt>; readonly width: number }>;

function customerSprites(): SpriteSpec {
  const map: SpriteSpec = {};
  for (const mood of MOODS) {
    for (const look of CUSTOMER_LOOKS) {
      map[`cust_${look}_${mood}`] = { art: customerArt(look, mood), width: 136 };
    }
  }
  for (const mood of MOODS) {
    map[`boss_${mood}`] = { art: customerArt(CONFIG.bossLook, mood), width: 240 };
  }
  return map;
}

function buildSpriteSet(player: BuddyKey, customers: SpriteSpec): SpriteSpec {
  const buddies: SpriteSpec = {};
  for (const buddy of Object.values(getClerks(player))) {
    buddies[`buddy_${buddy}_idle`] = { art: buddyArt(buddy, "headset"), width: 110 };
    buddies[`buddy_${buddy}_work`] = { art: buddyArt(buddy, "thumbs"), width: 110 };
    buddies[`buddy_${buddy}_cheer`] = { art: buddyArt(buddy, "cheer"), width: 110 };
  }
  return {
    parcel: { art: SHIFT_RUSH_ART.parcel, width: 76 },
    refund: { art: SHIFT_RUSH_ART.refund, width: 76 },
    repair: { art: SHIFT_RUSH_ART.repair, width: 76 },
    sofaIcon: { art: SHIFT_RUSH_ART.sofaIcon, width: 76 },
    cup: { art: SHIFT_RUSH_ART.cup, width: 52 },
    coin: { art: SHIFT_RUSH_ART.coin, width: 34 },
    crown: { art: SHIFT_RUSH_ART.crown, width: 46 },
    sparkle: { art: SHIFT_RUSH_ART.sparkle, width: 28 },
    ...buddies,
    ...customers,
  };
}

const CUSTOMER_SPRITES = customerSprites();
/** Only the three buddies behind the desks are drawn, so each player's buddy has its own set. */
export const SPRITE_SETS = Object.fromEntries(BUDDY_KEYS.map((key) => [key, buildSpriteSet(key, CUSTOMER_SPRITES)])) as Record<BuddyKey, SpriteSpec>;

export interface DragVisual {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly hoverStation: StationKey | null;
}

export interface FlyingCoin {
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  t: number;
  duration: number;
}

export function stepFlyingCoins(coins: FlyingCoin[], dt: number): FlyingCoin[] {
  const next: FlyingCoin[] = [];
  for (const coin of coins) {
    coin.t += dt / coin.duration;
    if (coin.t < 1) {
      if (coin.t >= 0) {
        const u = 1 - (1 - coin.t) * (1 - coin.t);
        coin.x = coin.startX + (coin.targetX - coin.startX) * u;
        coin.y = coin.startY + (coin.targetY - coin.startY) * u - Math.sin(coin.t * Math.PI) * 34;
      }
      next.push(coin);
    }
  }
  return next;
}

export interface SceneCache {
  key: string;
  bg: HTMLCanvasElement | null;
  stations: Partial<Record<StationKey, HTMLCanvasElement>>;
  stationsPad: number;
  iconsReady: boolean;
  skyGrad: CanvasGradient | null;
  doorGrad: CanvasGradient | null;
  vignetteGrad: CanvasGradient | null;
  sortBuf: Customer[];
}

export function createSceneCache(): SceneCache {
  return {
    key: "",
    bg: null,
    stations: {},
    stationsPad: 14,
    iconsReady: false,
    skyGrad: null,
    doorGrad: null,
    vignetteGrad: null,
    sortBuf: [],
  };
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = Math.max(0, Math.min(1, t)) - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

function patienceColor(ratio: number): string {
  if (ratio > CONFIG.moodCalmMin) return PALETTE.lime;
  if (ratio > CONFIG.moodWorriedMin) return PALETTE.gold;
  if (ratio > CONFIG.moodAngryMin) return PALETTE.flame;
  return PALETTE.red;
}

function ensureCache(cache: SceneCache, layout: StageLayout, sprites: SpriteSet<string>): void {
  const iconsReady = Boolean(sprites.parcel && sprites.refund && sprites.repair && sprites.sofaIcon);
  const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const key = `${layout.width}x${layout.height}x${layout.top}x${dpr}`;
  if (cache.key === key && cache.iconsReady === iconsReady) return;

  cache.key = key;
  cache.iconsReady = iconsReady;

  const bg = document.createElement("canvas");
  bg.width = Math.max(1, Math.round(layout.width * dpr));
  bg.height = Math.max(1, Math.round(layout.height * dpr));
  const bctx = bg.getContext("2d");
  if (bctx) {
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawStaticBackground(bctx, layout, sprites);

    const win = layout.windows[0];
    if (win) {
      const sg = bctx.createLinearGradient(0, win.cy - win.r, 0, win.cy + win.r);
      sg.addColorStop(0, SCENE_COLORS.windowSkyTop);
      sg.addColorStop(1, SCENE_COLORS.windowSkyBottom);
      cache.skyGrad = sg;
    }

    const dg = bctx.createLinearGradient(0, 0, layout.door.w, layout.door.h);
    dg.addColorStop(0, SCENE_COLORS.doorLight);
    dg.addColorStop(1, SCENE_COLORS.doorDark);
    cache.doorGrad = dg;

    const vg = bctx.createRadialGradient(
      layout.width / 2,
      layout.height / 2,
      Math.min(layout.width, layout.height) * 0.3,
      layout.width / 2,
      layout.height / 2,
      Math.max(layout.width, layout.height) * 0.72,
    );
    vg.addColorStop(0, alpha(PALETTE.red, 0));
    vg.addColorStop(1, PALETTE.red);
    cache.vignetteGrad = vg;
  }
  cache.bg = bg;

  const pad = cache.stationsPad;
  for (const stKey of STATION_ORDER) {
    const st = layout.stations[stKey];
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round((st.w + pad * 2) * dpr));
    c.height = Math.max(1, Math.round((st.h + pad * 2) * dpr));
    const sctx = c.getContext("2d");
    if (sctx) {
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sctx.translate(pad, pad);
      drawStaticStation(sctx, st, sprites);
    }
    cache.stations[stKey] = c;
  }
}

const MAT_COLORS = [PALETTE.lav, PALETTE.sky, PALETTE.lime, PALETTE.sky, PALETTE.lime, PALETTE.lav] as const;

function drawStaticBackground(ctx: CanvasRenderingContext2D, layout: StageLayout, sprites: SpriteSet<string>): void {
  const { width, height, wallBottom, door, rug, spots, stageLeft, stageW, isWide } = layout;

  // Back wall
  const wallGrad = ctx.createLinearGradient(0, 0, 0, wallBottom);
  wallGrad.addColorStop(0, SCENE_COLORS.wallTop);
  wallGrad.addColorStop(1, SCENE_COLORS.wallBottom);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, wallBottom);

  // Floor
  const floorGrad = ctx.createLinearGradient(0, wallBottom, 0, height);
  floorGrad.addColorStop(0, SCENE_COLORS.floorTop);
  floorGrad.addColorStop(1, SCENE_COLORS.floorBottom);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, wallBottom, width, height - wallBottom);

  // Subtle floor board bands
  ctx.fillStyle = alpha(PALETTE.white, 0.14);
  for (let y = wallBottom + 28; y < height; y += 54) {
    ctx.fillRect(0, y, width, 2);
  }

  // Baseboard trim
  ctx.fillStyle = SCENE_COLORS.trim;
  ctx.fillRect(0, wallBottom - 6, width, 10);

  // Door frame & sunlit hallway behind door
  ctx.fillStyle = SCENE_COLORS.woodDark;
  ctx.beginPath();
  ctx.roundRect(door.x - 6, door.y - 6, door.w + 12, door.h + 6, [14, 14, 0, 0]);
  ctx.fill();
  ctx.fillStyle = SCENE_COLORS.wallTop;
  ctx.beginPath();
  ctx.roundRect(door.x, door.y, door.w, door.h, [10, 10, 0, 0]);
  ctx.fill();

  // Desktop wall extras: shelves with parcels + notice board
  if (isWide) {
    const shelfX = stageLeft + stageW * 0.15;
    const shelfY = wallBottom - 44;
    ctx.fillStyle = alpha(PALETTE.ink, 0.08);
    ctx.beginPath();
    ctx.roundRect(shelfX + 3, shelfY + 4, 104, 10, 5);
    ctx.fill();
    ctx.fillStyle = SCENE_COLORS.woodLight;
    ctx.beginPath();
    ctx.roundRect(shelfX, shelfY, 104, 10, 5);
    ctx.fill();
    drawSprite(ctx, sprites.parcel, shelfX + 28, shelfY - 12, 34);
    drawSprite(ctx, sprites.parcel, shelfX + 68, shelfY - 10, 28, { rotate: -0.08 });

    // Notice board on right wall
    const boardW = 104;
    const boardH = 62;
    const boardX = stageLeft + stageW - 146;
    const boardY = wallBottom - boardH - 28;
    ctx.fillStyle = alpha(PALETTE.ink, 0.09);
    ctx.beginPath();
    ctx.roundRect(boardX + 2, boardY + 4, boardW, boardH, 12);
    ctx.fill();
    ctx.fillStyle = SCENE_COLORS.corkFrame;
    ctx.beginPath();
    ctx.roundRect(boardX, boardY, boardW, boardH, 12);
    ctx.fill();
    ctx.fillStyle = SCENE_COLORS.cork;
    ctx.beginPath();
    ctx.roundRect(boardX + 6, boardY + 6, boardW - 12, boardH - 12, 8);
    ctx.fill();

    // Pastel sticky notes
    const notes: [number, number, string, number][] = [
      [boardX + 14, boardY + 13, SCENE_COLORS.noteLime, -0.06],
      [boardX + 44, boardY + 16, SCENE_COLORS.notePink, 0.05],
      [boardX + 70, boardY + 14, SCENE_COLORS.noteBlue, -0.04],
      [boardX + 28, boardY + 35, SCENE_COLORS.noteBlue, 0.04],
    ];
    for (const [nx, ny, col, rot] of notes) {
      ctx.save();
      ctx.translate(nx + 10, ny + 10);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-10, -10, 22, 18, 3);
      ctx.fill();
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.arc(0, -7, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Rug shadow and body
  ctx.fillStyle = alpha(PALETTE.ink, 0.08);
  ctx.beginPath();
  ctx.roundRect(rug.x + 2, rug.y + 6, rug.w, rug.h, rug.r);
  ctx.fill();

  ctx.fillStyle = SCENE_COLORS.rugOuter;
  ctx.beginPath();
  ctx.roundRect(rug.x, rug.y, rug.w, rug.h, rug.r);
  ctx.fill();

  ctx.fillStyle = SCENE_COLORS.rugInner;
  ctx.beginPath();
  ctx.roundRect(rug.x + 10, rug.y + 8, rug.w - 20, rug.h - 16, Math.max(12, rug.r - 8));
  ctx.fill();

  ctx.strokeStyle = SCENE_COLORS.rugStripe;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(rug.x + 16, rug.y + 14, rug.w - 32, rug.h - 28, Math.max(10, rug.r - 12));
  ctx.stroke();

  // Woven dots across the rug
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rug.x + 20, rug.y + 18, rug.w - 40, rug.h - 36, Math.max(8, rug.r - 16));
  ctx.clip();
  ctx.fillStyle = alpha(PALETTE.peach, 0.5);
  const gap = 30;
  for (let row = 0; row * gap * 0.62 < rug.h; row++) {
    for (let x = rug.x + (row % 2 ? gap / 2 : 0); x < rug.x + rug.w; x += gap) {
      ctx.beginPath();
      ctx.ellipse(x, rug.y + 26 + row * gap * 0.62, 3.4, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Six waiting mats, one colour each
  spots.forEach((spot, i) => {
    const rw = layout.custSize * 0.5 * spot.scale;
    const rh = rw * 0.36;
    const color = MAT_COLORS[i % MAT_COLORS.length] ?? PALETTE.lav;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = alpha(PALETTE.paper, 0.55);
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, rw * 0.78, rh * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, rw * 0.6, rh * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawStaticStation(ctx: CanvasRenderingContext2D, st: StationBox, sprites: SpriteSet<string>): void {
  const { w, h, key } = st;

  // Soft floor shadow
  ctx.fillStyle = alpha(PALETTE.ink, 0.14);
  ctx.beginPath();
  ctx.ellipse(w / 2, h + 2, w * 0.45, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (key === "sofa") {
    // Wooden sofa legs
    ctx.fillStyle = SCENE_COLORS.woodDark;
    ctx.beginPath();
    ctx.roundRect(14, h - 10, 10, 12, 4);
    ctx.roundRect(w - 24, h - 10, 10, 12, 4);
    ctx.fill();

    // Backrest
    const backGrad = ctx.createLinearGradient(0, 6, 0, h * 0.6);
    backGrad.addColorStop(0, SCENE_COLORS.sofaLight);
    backGrad.addColorStop(1, SCENE_COLORS.sofaMid);
    ctx.fillStyle = backGrad;
    ctx.beginPath();
    ctx.roundRect(8, 6, w - 16, h * 0.56, 20);
    ctx.fill();

    // Seat cushions
    const seatGrad = ctx.createLinearGradient(0, h * 0.38, 0, h - 6);
    seatGrad.addColorStop(0, SCENE_COLORS.sofaMid);
    seatGrad.addColorStop(1, SCENE_COLORS.sofaDeep);
    ctx.fillStyle = seatGrad;
    ctx.beginPath();
    ctx.roundRect(6, h * 0.42, w - 12, h * 0.52, 16);
    ctx.fill();

    // Squishy armrests
    ctx.fillStyle = SCENE_COLORS.sofaLight;
    ctx.beginPath();
    ctx.roundRect(0, h * 0.3, 18, h * 0.62, 9);
    ctx.roundRect(w - 18, h * 0.3, 18, h * 0.62, 9);
    ctx.fill();

    // Gloss highlight
    ctx.fillStyle = alpha(PALETTE.white, 0.38);
    ctx.beginPath();
    ctx.roundRect(22, 12, w * 0.45, 7, 4);
    ctx.fill();

    // Sign pill on front cushion
    const badgeR = Math.min(22, w * 0.22, h * 0.24);
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.69, badgeR, 0, Math.PI * 2);
    ctx.fill();
    drawSprite(ctx, sprites.sofaIcon, w / 2, h * 0.69, badgeR * 1.45);
    return;
  }

  const paletteMap: Record<Need, [string, string, string]> = {
    parcel: [SCENE_COLORS.parcelCounterLight, SCENE_COLORS.parcelCounterMid, SCENE_COLORS.parcelCounterDeep],
    refund: [SCENE_COLORS.refundCounterLight, SCENE_COLORS.refundCounterMid, SCENE_COLORS.refundCounterDeep],
    repair: [SCENE_COLORS.repairCounterLight, SCENE_COLORS.repairCounterMid, SCENE_COLORS.repairCounterDeep],
  };
  const [light, mid, deep] = paletteMap[key];

  // Counter front body
  const bodyGrad = ctx.createLinearGradient(0, 14, 0, h);
  bodyGrad.addColorStop(0, mid);
  bodyGrad.addColorStop(1, deep);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(3, 14, w - 6, h - 14, 18);
  ctx.fill();

  // Counter lip / tabletop
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, 24, 12);
  ctx.fill();

  // Soft white gloss on tabletop
  ctx.fillStyle = alpha(PALETTE.white, 0.45);
  ctx.beginPath();
  ctx.roundRect(10, 4, w * 0.42, 6, 3);
  ctx.fill();

  // Big sign badge on front
  const badgeR = Math.min(27, w * 0.28, h * 0.3);
  ctx.fillStyle = alpha(PALETTE.ink, 0.08);
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.6 + 2, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.6, badgeR, 0, Math.PI * 2);
  ctx.fill();

  drawSprite(ctx, sprites[key], w / 2, h * 0.6, badgeR * 1.55);
}

function drawDynamicWallDetails(
  ctx: CanvasRenderingContext2D,
  world: World,
  layout: StageLayout,
  cache: SceneCache,
  time: number,
): void {
  // Windows with drifting clouds
  for (let i = 0; i < layout.windows.length; i++) {
    const win = layout.windows[i];
    if (!win) continue;
    ctx.save();
    // Window frame drop shadow
    ctx.fillStyle = alpha(PALETTE.ink, 0.09);
    ctx.beginPath();
    ctx.arc(win.cx, win.cy + 4, win.r + 5, 0, Math.PI * 2);
    ctx.fill();

    // Outer white frame
    ctx.fillStyle = SCENE_COLORS.windowFrame;
    ctx.beginPath();
    ctx.arc(win.cx, win.cy, win.r + 5, 0, Math.PI * 2);
    ctx.fill();

    // Sky circle
    ctx.beginPath();
    ctx.arc(win.cx, win.cy, win.r, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = cache.skyGrad ?? SCENE_COLORS.windowSkyTop;
    ctx.fillRect(win.cx - win.r, win.cy - win.r, win.r * 2, win.r * 2);

    // Drifting cloud
    const span = win.r * 2.8;
    const cx = win.cx - span / 2 + ((time * 9 + i * 32) % span);
    const cy = win.cy - win.r * 0.08 + Math.sin(time * 0.7 + i) * 2;
    ctx.fillStyle = alpha(PALETTE.white, 0.9);
    for (const [dx, dy, r] of [[-0.26, 0.07, 0.22], [0, -0.05, 0.28], [0.3, 0.07, 0.2]] as const) {
      ctx.beginPath();
      ctx.arc(cx + dx * win.r, cy + dy * win.r, r * win.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Window crossbars
    ctx.strokeStyle = SCENE_COLORS.windowFrame;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(win.cx - win.r, win.cy);
    ctx.lineTo(win.cx + win.r, win.cy);
    ctx.moveTo(win.cx, win.cy - win.r);
    ctx.lineTo(win.cx, win.cy + win.r);
    ctx.stroke();
    ctx.restore();
  }

  // Wall clock showing shift time
  const { clock } = layout;
  ctx.fillStyle = alpha(PALETTE.ink, 0.09);
  ctx.beginPath();
  ctx.arc(clock.cx, clock.cy + 3, clock.r + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(clock.cx, clock.cy, clock.r + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.beginPath();
  ctx.arc(clock.cx, clock.cy, clock.r, 0, Math.PI * 2);
  ctx.fill();

  const shiftFrac = Math.min(1, world.elapsed / CONFIG.shiftDuration);
  const handAngle = -Math.PI / 2 + shiftFrac * Math.PI * 2;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(clock.cx, clock.cy);
  ctx.lineTo(clock.cx + Math.cos(handAngle) * (clock.r * 0.66), clock.cy + Math.sin(handAngle) * (clock.r * 0.66));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(clock.cx, clock.cy);
  ctx.lineTo(clock.cx, clock.cy - clock.r * 0.42);
  ctx.stroke();
  ctx.fillStyle = PALETTE.flame;
  ctx.beginPath();
  ctx.arc(clock.cx, clock.cy, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Swinging door
  const { door } = layout;
  const open = Math.min(1, world.doorTimer / 0.45);
  ctx.save();
  ctx.translate(door.x, door.y);
  ctx.scale(1 - open * 0.68, 1);
  ctx.fillStyle = cache.doorGrad ?? SCENE_COLORS.doorLight;
  ctx.beginPath();
  ctx.roundRect(0, 0, door.w, door.h, [10, 10, 0, 0]);
  ctx.fill();
  ctx.fillStyle = alpha(PALETTE.white, 0.45);
  ctx.beginPath();
  ctx.roundRect(door.w * 0.16, door.h * 0.12, door.w * 0.68, door.h * 0.34, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(door.w * 0.82, door.h * 0.56, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Swinging ceiling lamp
  const { lamp } = layout;
  const swing = Math.sin(time * 1.45) * 0.07;
  ctx.save();
  ctx.translate(lamp.x, lamp.y);
  ctx.rotate(swing);
  ctx.strokeStyle = PALETTE.inkSoft;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, lamp.len);
  ctx.stroke();

  // Warm glow cone
  ctx.fillStyle = alpha(SCENE_COLORS.lampGlow, 0.24);
  ctx.beginPath();
  ctx.moveTo(-14, lamp.len + 12);
  ctx.lineTo(14, lamp.len + 12);
  ctx.lineTo(44, lamp.len + 85);
  ctx.lineTo(-44, lamp.len + 85);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = SCENE_COLORS.lampShadeDeep;
  ctx.beginPath();
  ctx.ellipse(0, lamp.len + 13, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SCENE_COLORS.lampShade;
  ctx.beginPath();
  ctx.moveTo(-8, lamp.len);
  ctx.lineTo(8, lamp.len);
  ctx.lineTo(20, lamp.len + 13);
  ctx.lineTo(-20, lamp.len + 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Swaying potted plant
  const { plant } = layout;
  ctx.save();
  ctx.translate(plant.x, plant.y);
  ctx.scale(plant.scale, plant.scale);
  ctx.fillStyle = alpha(PALETTE.ink, 0.1);
  ctx.beginPath();
  ctx.ellipse(0, 14, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const leaves: [number, number, number][] = [
    [-0.45, 28, 0.85],
    [-0.18, 36, 1.0],
    [0.08, 40, 1.05],
    [0.32, 34, 0.95],
    [0.55, 26, 0.82],
  ];
  for (let i = 0; i < leaves.length; i++) {
    const leaf = leaves[i];
    if (!leaf) continue;
    const [baseRot, len, scale] = leaf;
    const sway = Math.sin(time * 1.7 + i * 0.8) * 0.06;
    ctx.save();
    ctx.translate(0, -8);
    ctx.rotate(baseRot + sway);
    ctx.fillStyle = i % 2 === 0 ? SCENE_COLORS.leafLight : SCENE_COLORS.leafDeep;
    ctx.beginPath();
    ctx.ellipse(0, -len * 0.5, 8 * scale, len * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = SCENE_COLORS.plantPot;
  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.lineTo(14, -10);
  ctx.lineTo(10, 13);
  ctx.lineTo(-10, 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = SCENE_COLORS.plantPotDeep;
  ctx.beginPath();
  ctx.roundRect(-16, -14, 32, 7, 3.5);
  ctx.fill();
  ctx.restore();
}

function getClerks(playerBuddy: BuddyKey): Record<Need, BuddyKey> {
  const others = BUDDY_KEYS.filter((b) => b !== playerBuddy);
  return {
    parcel: others[0] ?? "buddy-1",
    refund: playerBuddy,
    repair: others[1] ?? "buddy-2",
  };
}

function drawDeskClerk(
  ctx: CanvasRenderingContext2D,
  world: World,
  st: StationBox,
  need: Need,
  clerkBuddy: BuddyKey,
  sprites: SpriteSet<string>,
  time: number,
): void {
  const desk = world.desks[need];
  const bossWorking = world.boss?.state === "serving" && world.boss.activeDesk === need;
  const working = desk.serving !== null || bossWorking;
  const cheering = desk.cheerTimer > 0 || world.bossResult === "Calmed";

  const pose = cheering ? "cheer" : working ? "work" : "idle";
  const sprite = sprites[`buddy_${clerkBuddy}_${pose}`];
  const size = Math.min(st.w * 0.72, 86);
  const bob = cheering
    ? -Math.abs(Math.sin(time * 9)) * 9
    : working
      ? -Math.abs(Math.sin(time * 14)) * 5
      : Math.sin(time * 2.8 + st.cx * 0.02) * 2.2;
  const rot = cheering ? Math.sin(time * 10) * 0.07 : working ? Math.sin(time * 14) * 0.05 : 0;

  drawSprite(ctx, sprite, st.clerkX, st.clerkY + bob, size, {
    anchorX: 0.5,
    anchorY: 0.85,
    rotate: rot,
  });

  if (working || cheering) {
    for (let i = 0; i < 2; i++) {
      const ang = time * 4 + i * Math.PI;
      const sx = st.clerkX + Math.cos(ang) * (size * 0.42);
      const sy = st.clerkY - size * 0.65 + Math.sin(ang * 1.4) * 7;
      drawSprite(ctx, sprites.sparkle, sx, sy, 18, { rotate: time * 3 + i });
    }
  }
}

function drawStations(
  ctx: CanvasRenderingContext2D,
  world: World,
  layout: StageLayout,
  cache: SceneCache,
  sprites: SpriteSet<string>,
  clerks: Record<Need, BuddyKey>,
  drag: DragVisual | null,
  time: number,
): void {
  for (const key of STATION_ORDER) {
    const st = layout.stations[key];
    if (key !== "sofa") {
      drawDeskClerk(ctx, world, st, key, clerks[key], sprites, time);
    }

    const hovered = drag !== null && drag.hoverStation === key && isStationFree(world, key, drag.id);
    const scale = hovered ? 1.07 : 1;
    const stationImg = cache.stations[key];

    if (hovered) {
      ctx.save();
      ctx.fillStyle = alpha(PALETTE.lime, 0.32 + Math.sin(time * 10) * 0.1);
      ctx.beginPath();
      ctx.roundRect(st.x - 8, st.y - 8, st.w + 16, st.h + 16, 24);
      ctx.fill();
      ctx.restore();
    }

    if (stationImg) {
      const pad = cache.stationsPad;
      ctx.save();
      ctx.translate(st.cx, st.cy);
      ctx.scale(scale, scale);
      ctx.drawImage(stationImg, -st.w / 2 - pad, -st.h / 2 - pad, st.w + pad * 2, st.h + pad * 2);
      ctx.restore();
    }

    // Steaming cup beside the sofa
    if (key === "sofa") {
      const cupX = Math.min(layout.width - 18, st.x + st.w - 10);
      const cupY = st.y + st.h * 0.35;
      drawSprite(ctx, sprites.cup, cupX, cupY, Math.min(36, st.w * 0.34));
      for (let i = 0; i < 2; i++) {
        const p = (time * 0.7 + i * 0.5) % 1;
        ctx.strokeStyle = alpha(PALETTE.white, (1 - p) * 0.65);
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cupX - 4 + i * 7 + Math.sin(p * 6 + i) * 3, cupY - 12 - p * 18);
        ctx.lineTo(cupX - 4 + i * 7 - Math.sin(p * 6 + i) * 2, cupY - 17 - p * 18);
        ctx.stroke();
      }
    }
  }
}

function drawBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  need: Need,
  ratio: number,
  sprites: SpriteSet<string>,
  time: number,
  shake: boolean,
): void {
  const bx = x + (shake ? Math.sin(time * 38) * 2.5 : 0);
  const by = y + (shake ? Math.cos(time * 32) * 1.4 : 0);

  // Soft shadow
  ctx.fillStyle = alpha(PALETTE.ink, 0.14);
  ctx.beginPath();
  ctx.arc(bx, by + 3, radius, 0, Math.PI * 2);
  ctx.fill();

  // White bubble
  ctx.fillStyle = PALETTE.paper;
  ctx.beginPath();
  ctx.arc(bx, by, radius, 0, Math.PI * 2);
  ctx.fill();

  // Patience track & arc
  const ringR = radius - 3;
  ctx.strokeStyle = alpha(PALETTE.muted, 0.9);
  ctx.lineWidth = Math.max(3.5, radius * 0.18);
  ctx.beginPath();
  ctx.arc(bx, by, ringR, 0, Math.PI * 2);
  ctx.stroke();

  if (ratio > 0) {
    ctx.strokeStyle = patienceColor(ratio);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(bx, by, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, ratio)));
    ctx.stroke();
  }

  drawSprite(ctx, sprites[need], bx, by, radius * 1.25);
}

function interpolatePos(
  from: { x: number; y: number },
  to: { x: number; y: number },
  t: number,
  hopHeight: number,
): { x: number; y: number; lift: number } {
  const u = Math.max(0, Math.min(1, t));
  const eu = easeOutCubic(u);
  const hop = Math.sin(u * Math.PI) * hopHeight;
  return {
    x: from.x + (to.x - from.x) * eu,
    y: from.y + (to.y - from.y) * eu - hop,
    lift: hop,
  };
}

function stationCoord(layout: StageLayout, key: StationKey): { x: number; y: number } {
  const st = layout.stations[key];
  return { x: st.serveX, y: st.serveY };
}

function resolveCustomerPose(
  c: Customer,
  layout: StageLayout,
  time: number,
): { x: number; y: number; scale: number; scaleX: number; scaleY: number; rotate: number; alpha: number; lift: number } {
  const spot = layout.spots[c.spot] ?? { x: layout.width / 2, y: layout.bossHome.y, scale: 1 };
  const doorPoint = { x: layout.door.x + layout.door.w * 0.5, y: layout.wallBottom + 6 };
  const dur = Math.max(0.001, c.stateDuration);
  const prog = 1 - Math.max(0, c.stateTimer) / dur;

  let x = spot.x;
  let y = spot.y;
  let scale = spot.scale;
  let scaleX = 1;
  let scaleY = 1;
  let rotate = 0;
  let opacity = 1;
  let lift = 0;

  switch (c.state) {
    case "entering": {
      const p = interpolatePos(doorPoint, spot, prog, 0);
      const stepHop = Math.abs(Math.sin(prog * Math.PI * 4)) * 9;
      x = p.x;
      y = p.y - stepHop;
      lift = stepHop;
      scale = (0.72 + 0.28 * prog) * spot.scale;
      rotate = Math.sin(prog * Math.PI * 4) * 0.06;
      break;
    }
    case "waiting": {
      const breath = Math.sin(time * 3.1 + c.id) * 0.025;
      scaleX = 1 - breath;
      scaleY = 1 + breath;
      if (c.mood === "furious") {
        x += Math.sin(time * 38 + c.id) * 2.2;
        const stamp = Math.abs(Math.sin(time * 18)) * 4;
        y -= stamp;
        lift = stamp;
      }
      if (c.shakeTimer > 0) {
        rotate = Math.sin(c.shakeTimer * 42) * 0.2;
      }
      break;
    }
    case "walkingToDesk":
    case "walkingToSofa": {
      const target = c.targetStation ? stationCoord(layout, c.targetStation) : spot;
      const p = interpolatePos(spot, target, prog, 18);
      x = p.x;
      y = p.y;
      lift = p.lift;
      scale = spot.scale + (0.94 - spot.scale) * prog;
      rotate = Math.sin(prog * Math.PI * 3) * 0.07;
      break;
    }
    case "hopping": {
      const from = c.fromStation ? stationCoord(layout, c.fromStation) : { x: spot.x, y: spot.y - 16 };
      const p = interpolatePos(from, spot, prog, 26);
      x = p.x;
      y = p.y;
      lift = p.lift;
      if (prog > 0.8) {
        scaleX = 1.1;
        scaleY = 0.9;
      }
      if (c.shakeTimer > 0) {
        rotate = Math.sin(c.shakeTimer * 42) * 0.2;
      }
      break;
    }
    case "queued": {
      const st = c.targetStation && c.targetStation !== "sofa" ? layout.stations[c.targetStation] : layout.stations.parcel;
      x = st.queueX;
      y = st.queueY;
      scale = 0.88;
      if (c.mood === "furious") {
        x += Math.sin(time * 36) * 2;
      }
      break;
    }
    case "serving": {
      const st = c.targetStation && c.targetStation !== "sofa" ? layout.stations[c.targetStation] : layout.stations.parcel;
      x = st.serveX;
      y = st.serveY;
      scale = 0.92;
      const bounce = Math.abs(Math.sin(time * 12)) * 3;
      y -= bounce;
      lift = bounce;
      break;
    }
    case "sofa": {
      const st = layout.stations.sofa;
      x = st.serveX;
      y = st.serveY;
      scale = 0.88;
      const breathe = Math.sin(time * 2.4) * 0.03;
      scaleX = 1.04 - breathe;
      scaleY = 0.94 + breathe;
      break;
    }
    case "leavingHappy": {
      const start = c.targetStation && c.targetStation !== "sofa" ? layout.stations[c.targetStation] : spot;
      const sx = "serveX" in start ? start.serveX : start.x;
      const sy = "serveY" in start ? start.serveY : start.y;
      const jump = Math.sin(prog * Math.PI) * 24;
      x = sx;
      y = sy - jump - prog * 28;
      lift = jump + 12;
      scale = 0.94 * (1 - prog * 0.35);
      opacity = Math.max(0, 1 - prog * 1.15);
      break;
    }
    case "storming": {
      const start = c.targetStation && c.targetStation !== "sofa" ? layout.stations[c.targetStation] : spot;
      const sx = "queueX" in start ? start.queueX : start.x;
      const sy = "queueY" in start ? start.queueY : start.y;
      const p = interpolatePos({ x: sx, y: sy }, doorPoint, prog, 0);
      const stepHop = Math.abs(Math.sin(prog * Math.PI * 5)) * 10;
      x = p.x;
      y = p.y - stepHop;
      lift = stepHop;
      scale = spot.scale * (1 - 0.35 * prog);
      opacity = Math.max(0, 1 - prog * 0.9);
      rotate = Math.sin(prog * Math.PI * 5) * 0.1;
      break;
    }
  }

  return { x, y, scale, scaleX, scaleY, rotate, alpha: opacity, lift };
}

function drawCustomer(
  ctx: CanvasRenderingContext2D,
  world: World,
  c: Customer,
  layout: StageLayout,
  sprites: SpriteSet<string>,
  drag: DragVisual | null,
  time: number,
): void {
  const isDragged = drag !== null && drag.id === c.id;
  const pose = resolveCustomerPose(c, layout, time);
  const drawX = isDragged ? drag.x : pose.x;
  const drawY = isDragged ? drag.y + layout.custSize * 0.34 : pose.y;
  const scale = isDragged ? 1.14 : pose.scale;
  const size = layout.custSize * scale;

  // Selection ring under feet
  if (world.selectedId === c.id && c.state === "waiting" && !isDragged) {
    const pulse = 1 + Math.sin(time * 7) * 0.08;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(drawX, drawY, size * 0.36 * pulse, size * 0.13 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.lime;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(drawX, drawY, size * 0.31 * pulse, size * 0.1 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Soft oval shadow under feet
  const shadowScale = isDragged ? 0.8 : Math.max(0.55, 1 - pose.lift * 0.015);
  ctx.fillStyle = alpha(PALETTE.ink, isDragged ? 0.18 : 0.13 * pose.alpha);
  ctx.beginPath();
  ctx.ellipse(
    drawX,
    isDragged ? drawY + 14 : drawY + pose.lift,
    size * 0.27 * shadowScale,
    size * 0.09 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  const sprite = sprites[`cust_${c.look}_${c.mood}`];
  drawSprite(ctx, sprite, drawX, drawY, size, {
    anchorX: 0.5,
    anchorY: 0.94,
    scaleX: isDragged ? 1.02 : pose.scaleX,
    scaleY: isDragged ? 1.02 : pose.scaleY,
    rotate: isDragged ? drag.angle : pose.rotate,
    alpha: pose.alpha,
  });

  // VIP crown
  if (c.vip && pose.alpha > 0.2) {
    drawSprite(ctx, sprites.crown, drawX, drawY - size * 0.92, size * 0.34, {
      rotate: isDragged ? drag.angle * 0.6 : Math.sin(time * 4 + c.id) * 0.06,
      alpha: pose.alpha,
    });
  }

  // Need bubble
  const showBubble =
    c.state === "entering" ||
    c.state === "waiting" ||
    c.state === "queued" ||
    c.state === "hopping" ||
    c.state === "walkingToDesk" ||
    c.state === "walkingToSofa";
  if (showBubble) {
    const ratio = c.patience / c.maxPatience;
    const bubbleR = Math.max(17, size * 0.24);
    const bx = drawX;
    const by = Math.max(layout.top + bubbleR + 4, drawY - size * (c.vip ? 1.18 : 1.04));
    drawBubble(ctx, bx, by, bubbleR, c.need, ratio, sprites, time, ratio <= 0.25);
  }
}

function drawBoss(
  ctx: CanvasRenderingContext2D,
  boss: Boss,
  layout: StageLayout,
  sprites: SpriteSet<string>,
  drag: DragVisual | null,
  time: number,
): void {
  const isDragged = drag !== null && drag.id === boss.id;
  const home = layout.bossHome;
  const doorPoint = { x: layout.door.x + layout.door.w * 0.5, y: layout.wallBottom + 12 };
  const dur = Math.max(0.001, boss.stateDuration);
  const prog = 1 - Math.max(0, boss.stateTimer) / dur;

  let x = home.x;
  let y = home.y;
  let scale = 1;
  let rotate = 0;
  let lift = 0;
  let opacity = 1;

  switch (boss.state) {
    case "entering": {
      const p = interpolatePos(doorPoint, home, prog, 0);
      const stepHop = Math.abs(Math.sin(prog * Math.PI * 4)) * 14;
      x = p.x;
      y = p.y - stepHop;
      lift = stepHop;
      scale = 0.55 + 0.45 * easeOutBack(prog);
      rotate = Math.sin(prog * Math.PI * 4) * 0.05;
      break;
    }
    case "waiting": {
      if (boss.mood === "furious") {
        x += Math.sin(time * 32) * 3;
        const stamp = Math.abs(Math.sin(time * 14)) * 5;
        y -= stamp;
        lift = stamp;
      } else {
        y += Math.sin(time * 3) * 2;
      }
      if (boss.shakeTimer > 0) rotate = Math.sin(boss.shakeTimer * 40) * 0.16;
      break;
    }
    case "serving": {
      const target = boss.activeDesk ? stationCoord(layout, boss.activeDesk) : home;
      const slide = Math.min(1, prog * 3);
      x = home.x + (target.x - home.x) * easeOutCubic(slide);
      y = home.y + (target.y - home.y) * easeOutCubic(slide) - Math.abs(Math.sin(time * 16)) * 5;
      scale = 0.72;
      break;
    }
    case "steppingBack":
    case "hopping": {
      const from = boss.fromStation ? stationCoord(layout, boss.fromStation) : { x: home.x, y: home.y + 30 };
      const p = interpolatePos(from, home, prog, 28);
      x = p.x;
      y = p.y;
      lift = p.lift;
      scale = 0.72 + 0.28 * prog;
      break;
    }
    case "cheering": {
      const jump = Math.abs(Math.sin(time * 8)) * 18;
      y -= jump;
      lift = jump;
      rotate = Math.sin(time * 9) * 0.06;
      break;
    }
    case "storming": {
      const p = interpolatePos(home, doorPoint, prog, 0);
      const stepHop = Math.abs(Math.sin(prog * Math.PI * 5)) * 14;
      x = p.x;
      y = p.y - stepHop;
      lift = stepHop;
      scale = 1 - 0.4 * prog;
      opacity = Math.max(0, 1 - prog);
      break;
    }
  }

  const drawX = isDragged ? drag.x : x;
  const drawY = isDragged ? drag.y + layout.bossSize * 0.3 : y;
  const size = layout.bossSize * (isDragged ? 1.06 : scale);

  // Soft shadow
  ctx.fillStyle = alpha(PALETTE.ink, 0.17 * opacity);
  ctx.beginPath();
  ctx.ellipse(drawX, drawY + (isDragged ? 16 : lift), size * 0.28, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  const sprite = sprites[`boss_${boss.mood}`];
  drawSprite(ctx, sprite, drawX, drawY, size, {
    anchorX: 0.5,
    anchorY: 0.94,
    rotate: isDragged ? drag.angle : rotate,
    alpha: opacity,
  });

  if (boss.state !== "cheering" && boss.state !== "storming") {
    const need = boss.needs[boss.step];
    if (need) {
      const ratio = boss.patience / boss.maxPatience;
      const bubbleR = Math.max(24, layout.custSize * 0.34);
      const bx = drawX;
      const by = Math.max(layout.top + bubbleR + 6, drawY - size * 0.96);
      drawBubble(ctx, bx, by, bubbleR, need, ratio, sprites, time, boss.mood === "furious");

      // Five progress pips under the boss bubble
      const pipY = by + bubbleR + 10;
      const spacing = 14;
      const startX = bx - ((CONFIG.bossNeedsCount - 1) * spacing) / 2;
      for (let i = 0; i < CONFIG.bossNeedsCount; i++) {
        ctx.fillStyle = i < boss.step ? PALETTE.lime : alpha(PALETTE.ink, 0.2);
        ctx.beginPath();
        ctx.arc(startX + i * spacing, pipY, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawServiceMeters(ctx: CanvasRenderingContext2D, world: World, layout: StageLayout): void {
  for (const need of NEEDS) {
    const desk = world.desks[need];
    const bossHere = world.boss?.state === "serving" && world.boss.activeDesk === need;
    if (desk.serving === null && !bossHere) continue;
    const total = bossHere ? CONFIG.bossServiceTime : CONFIG.deskServiceTime;
    const frac = 1 - Math.max(0, desk.serviceTimer) / total;
    const st = layout.stations[need];
    drawProgressPill(ctx, st.cx, st.y + 13, st.w * 0.7, frac, PALETTE.lime);
  }
  if (world.sofa.occupant !== null) {
    const frac = 1 - Math.max(0, world.sofa.timer) / CONFIG.sofaTime;
    const st = layout.stations.sofa;
    drawProgressPill(ctx, st.cx, st.y + st.h * 0.9, st.w * 0.6, frac, PALETTE.lime);
  }
}

/** Until the first customer is helped: dots run from them to the right desk. */
function drawFirstMoveHint(ctx: CanvasRenderingContext2D, world: World, layout: StageLayout, time: number): void {
  if (world.helped > 0 || world.phase !== "shift") return;
  const c = world.customers.find((x) => x.state === "waiting");
  const spot = c && layout.spots[c.spot];
  if (!c || !spot || world.desks[c.need].serving !== null) return;
  const st = layout.stations[c.need];
  const pulse = 0.5 + 0.5 * Math.sin(time * 6);

  ctx.save();
  ctx.strokeStyle = alpha(PALETTE.ink, 0.35 + pulse * 0.45);
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(st.x - 5 - pulse * 3, st.y - 5 - pulse * 3, st.w + 10 + pulse * 6, st.h + 10 + pulse * 6, 24);
  ctx.stroke();

  const from = { x: spot.x, y: spot.y + 14 };
  const to = { x: st.cx, y: st.y - layout.custSize * 0.62 };
  const bend = { x: (from.x + to.x) / 2 + (to.x === from.x ? 26 : 0), y: from.y + (to.y - from.y) * 0.25 };
  for (let i = 0; i < 7; i++) {
    const t = (i / 7 + time * 0.5) % 1;
    const u = 1 - t;
    ctx.fillStyle = alpha(PALETTE.ink, Math.sin(t * Math.PI));
    ctx.beginPath();
    ctx.arc(u * u * from.x + 2 * u * t * bend.x + t * t * to.x, u * u * from.y + 2 * u * t * bend.y + t * t * to.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const label = "Drag me!";
  const x = Math.max(64, Math.min(layout.width - 64, spot.x));
  const y = spot.y + 30 + pulse * 3;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.roundRect(x - 50, y - 17, 100, 34, 17);
  ctx.fill();
  ctx.fillStyle = PALETTE.lime;
  ctx.font = stageFont(17);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y + 1);
  ctx.restore();
}

function drawProgressPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  frac: number,
  color: string,
): void {
  const h = 9;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.fillStyle = PALETTE.paper;
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(6, w * Math.max(0, Math.min(1, frac))), h, 5);
  ctx.fill();
}

function drawVignetteAndBanner(
  ctx: CanvasRenderingContext2D,
  world: World,
  layout: StageLayout,
  cache: SceneCache,
  bossBannerTimer: number,
  time: number,
): void {
  const boss = world.boss;
  if (boss && boss.mood === "furious" && boss.state !== "cheering" && boss.state !== "storming" && cache.vignetteGrad) {
    const pulse = 0.14 + Math.sin(time * 6) * 0.05;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = cache.vignetteGrad;
    ctx.fillRect(0, 0, layout.width, layout.height);
    ctx.restore();
  }

  if (bossBannerTimer > 0) {
    const p = 1 - bossBannerTimer / 1.8;
    const pop = p < 0.18 ? easeOutBack(p / 0.18) : p > 0.8 ? 1 - (p - 0.8) / 0.2 : 1;
    const by = layout.top + 46;
    ctx.save();
    ctx.translate(layout.width / 2, by);
    ctx.scale(pop, pop);
    ctx.globalAlpha = Math.max(0, Math.min(1, bossBannerTimer * 2.5));
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.roundRect(-84, -22, 168, 44, 22);
    ctx.fill();
    ctx.font = stageFont(24);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = PALETTE.lime;
    ctx.fillText("Big one!", 0, 1);
    ctx.restore();
  }
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  world: World,
  layout: StageLayout,
  cache: SceneCache,
  sprites: SpriteSet<string>,
  playerBuddy: BuddyKey,
  drag: DragVisual | null,
  coins: readonly FlyingCoin[],
  bossBannerTimer: number,
  time: number,
): void {
  ensureCache(cache, layout, sprites);
  if (cache.bg) {
    ctx.drawImage(cache.bg, 0, 0, layout.width, layout.height);
  }

  drawDynamicWallDetails(ctx, world, layout, cache, time);

  const clerks = getClerks(playerBuddy);
  drawStations(ctx, world, layout, cache, sprites, clerks, drag, time);

  // Depth sort non-dragged customers by ground Y
  cache.sortBuf.length = 0;
  for (const c of world.customers) cache.sortBuf.push(c);
  cache.sortBuf.sort((a, b) => {
    const ay = layout.spots[a.spot]?.y ?? 0;
    const by = layout.spots[b.spot]?.y ?? 0;
    return ay - by;
  });

  for (const c of cache.sortBuf) {
    if (drag && drag.id === c.id) continue;
    drawCustomer(ctx, world, c, layout, sprites, drag, time);
  }

  if (world.boss && (!drag || drag.id !== world.boss.id)) {
    drawBoss(ctx, world.boss, layout, sprites, drag, time);
  }

  drawServiceMeters(ctx, world, layout);
  if (!drag) drawFirstMoveHint(ctx, world, layout, time);

  // Draw dragged customer or boss on top of everything
  if (drag) {
    if (world.boss && world.boss.id === drag.id) {
      drawBoss(ctx, world.boss, layout, sprites, drag, time);
    } else {
      const draggedCustomer = world.customers.find((c) => c.id === drag.id);
      if (draggedCustomer) {
        drawCustomer(ctx, world, draggedCustomer, layout, sprites, drag, time);
      }
    }
  }

  // Flying coins for x3 and x4
  for (const coin of coins) {
    drawSprite(ctx, sprites.coin, coin.x, coin.y, 26, { rotate: coin.t * 8 });
  }

  drawVignetteAndBanner(ctx, world, layout, cache, bossBannerTimer, time);
}
