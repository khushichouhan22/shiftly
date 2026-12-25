import {
  drawCannonUnit,
  drawLiveOfficeDetails,
  drawMoodBubble,
  drawNextBubbleHolder,
  drawStaticOfficeBackdrop,
  drawSunMeter,
  type BackdropMetrics,
} from "@/assets/arcade/calm-cannon";
import { alpha, PALETTE } from "@/assets/arcade/palette";
import type { Mood as CustomerMood } from "@/assets/arcade/people";
import type { BuddyKey } from "@/components/ui";
import type { Effects } from "../shell/effects";
import { drawSprite, type SpriteSet } from "../shell/sprites";
import {
  cellX,
  cellY,
  CONFIG,
  gridSlideOffsetY,
  traceAimPath,
  type World,
} from "./logic";

export type SpriteKey =
  | "buddy_idle"
  | "buddy_cheer"
  | "buddy_nervous"
  | `cust_${"tuft" | "bun" | "glasses" | "beanie"}_${CustomerMood}`;

export interface StageLayout {
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly R: number;
  readonly boardLeft: number;
  readonly boardTop: number;
  readonly cannonX: number;
  readonly cannonY: number;
  readonly nextX: number;
  readonly nextY: number;
  readonly sunX: number;
  readonly sunY: number;
  readonly dangerPxY: number;
}

export function computeLayout(width: number, height: number, top: number): StageLayout {
  const R = Math.max(10, Math.min(width / 18.6, (height - top - 12) / 24.6));
  const boardLeft = (width - CONFIG.boardWidth * R) / 2;
  const boardTop = top + Math.max(4, (height - top - 12 - 24.6 * R) * 0.3);
  const cannonX = boardLeft + CONFIG.cannonX * R;
  const cannonY = boardTop + CONFIG.cannonY * R;
  return {
    width,
    height,
    top,
    R,
    boardLeft,
    boardTop,
    cannonX,
    cannonY,
    nextX: boardLeft + 4.3 * R,
    nextY: cannonY + 0.35 * R,
    sunX: boardLeft + 13.7 * R,
    sunY: cannonY + 0.35 * R,
    dangerPxY: boardTop + CONFIG.dangerY * R,
  };
}

export interface BackdropCache {
  canvas: HTMLCanvasElement | null;
  key: string;
}

export function createBackdropCache(): BackdropCache {
  return { canvas: null, key: "" };
}

function getBackdrop(cache: BackdropCache, layout: StageLayout): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const key = `${layout.width}x${layout.height}x${layout.top}x${dpr}`;
  if (cache.canvas && cache.key === key) return cache.canvas;

  const canvas = cache.canvas ?? document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(layout.width * dpr));
  canvas.height = Math.max(1, Math.round(layout.height * dpr));
  const bctx = canvas.getContext("2d");
  if (!bctx) return null;
  bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const metrics: BackdropMetrics = {
    width: layout.width,
    height: layout.height,
    top: layout.top,
    boardLeft: layout.boardLeft,
    boardTop: layout.boardTop,
    R: layout.R,
  };
  drawStaticOfficeBackdrop(bctx, metrics);
  cache.canvas = canvas;
  cache.key = key;
  return canvas;
}

function boardToCustomerMood(world: World): CustomerMood {
  if (world.phase !== "playing" || world.boardMoodRatio <= 0.28) return "happy";
  if (world.boardMoodRatio <= 0.5) return "calm";
  if (world.boardMoodRatio <= 0.72) return "worried";
  if (world.boardMoodRatio <= 0.88) return "angry";
  return "furious";
}

const PHONE_QUEUE = ["tuft", "glasses", "beanie", "bun"] as const;

function drawCustomers(
  ctx: CanvasRenderingContext2D,
  layout: StageLayout,
  sprites: SpriteSet<SpriteKey>,
  world: World,
  time: number,
  reducedMotion: boolean,
): void {
  const { width, boardLeft, boardTop, R } = layout;
  const boardRight = boardLeft + CONFIG.boardWidth * R;
  const mood = boardToCustomerMood(world);
  const deskY = boardTop + 22.85 * R;
  const t = reducedMotion ? 0 : time;

  // Phones have no room at the sides: the queue stands in front of the desk instead.
  if (boardLeft < 72) {
    const room = layout.height - (deskY + R * 2);
    if (room < 64) return;
    const size = Math.min(width * 0.23, room * 0.88);
    PHONE_QUEUE.forEach((look, i) => {
      const x = width * (0.14 + i * 0.24);
      const y = layout.height - 12 - (i % 2) * R * 0.5;
      const bob = Math.sin(t * 2.3 + i * 1.3) * 0.03;
      ctx.fillStyle = alpha(PALETTE.ink, 0.1);
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.32, size * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      drawSprite(ctx, sprites[`cust_${look}_${mood}`], x, y, size, { anchorX: 0.5, anchorY: 1, scaleX: 1 - bob * 0.6, scaleY: 1 + bob });
    });
    return;
  }
  const size = Math.min(boardLeft * 0.62, R * 3.8);

  const slots: readonly { look: "tuft" | "bun" | "glasses" | "beanie"; x: number; y: number; phase: number; minSide: number }[] = [
    { look: "tuft", x: Math.max(size * 0.55, boardLeft * 0.34), y: deskY - R * 0.45, phase: 0, minSide: 72 },
    { look: "bun", x: Math.min(width - size * 0.55, boardRight + (width - boardRight) * 0.66), y: deskY + R * 0.2, phase: 1.4, minSide: 72 },
    { look: "glasses", x: Math.max(size * 0.55, boardLeft * 0.66), y: deskY + R * 0.55, phase: 2.3, minSide: 155 },
    { look: "beanie", x: Math.min(width - size * 0.55, boardRight + (width - boardRight) * 0.34), y: deskY - R * 0.2, phase: 3.1, minSide: 155 },
  ];

  for (const s of slots) {
    if (boardLeft < s.minSide) continue;
    const sprite = sprites[`cust_${s.look}_${mood}`];
    const bob = Math.sin(t * 2.3 + s.phase) * 0.03;
    ctx.fillStyle = alpha(PALETTE.ink, 0.1);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, size * 0.32, size * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    drawSprite(ctx, sprite, s.x, s.y, size, {
      anchorX: 0.5,
      anchorY: 1,
      scaleX: 1 - bob * 0.6,
      scaleY: 1 + bob,
    });
  }
}

function drawAimGuide(
  ctx: CanvasRenderingContext2D,
  world: World,
  layout: StageLayout,
  time: number,
  reducedMotion: boolean,
): void {
  if (world.phase !== "playing" || world.shot || !world.current) return;
  const trace = traceAimPath(world);
  const { points, landingCell } = trace;
  if (points.length < 2) return;

  const { boardLeft, boardTop, R } = layout;
  const spacing = 0.72 * R;
  const phase = reducedMotion ? 0 : (time * 3.8 * R) % spacing;

  ctx.save();
  let carried = phase;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) continue;
    const ax = boardLeft + a.x * R;
    const ay = boardTop + a.y * R;
    const bx = boardLeft + b.x * R;
    const by = boardTop + b.y * R;
    const dx = bx - ax;
    const dy = by - ay;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 1) continue;
    const ux = dx / segLen;
    const uy = dy / segLen;

    let d = carried;
    while (d <= segLen) {
      // Skip dots right inside the cannon muzzle.
      if (!(i === 0 && d < R * 2.1)) {
        const px = ax + ux * d;
        const py = ay + uy * d;
        ctx.fillStyle = alpha(PALETTE.ink, 0.14);
        ctx.beginPath();
        ctx.arc(px, py + 1.5, Math.max(2.2, R * 0.15), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = alpha(PALETTE.white, 0.92);
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2.2, R * 0.15), 0, Math.PI * 2);
        ctx.fill();
      }
      d += spacing;
    }
    carried = d - segLen;
  }

  if (landingCell) {
    const gx = boardLeft + landingCell.x * R;
    const gy = boardTop + landingCell.y * R;
    drawMoodBubble(ctx, gx, gy, R * 0.94, world.current, { alpha: 0.34, time });
    ctx.strokeStyle = alpha(PALETTE.white, 0.65);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx, gy, R * 0.94, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSwapBadge(ctx: CanvasRenderingContext2D, layout: StageLayout): void {
  const { cannonX, nextX, nextY, R } = layout;
  const mx = (cannonX + nextX) * 0.5 + R * 0.15;
  const my = nextY - R * 0.15;
  const r = R * 0.36;
  ctx.save();
  ctx.strokeStyle = alpha(PALETTE.inkSoft, 0.55);
  ctx.lineWidth = Math.max(1.8, R * 0.1);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(mx, my, r, Math.PI * 0.18, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx, my, r, Math.PI * 1.18, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  layout: StageLayout,
  backdropCache: BackdropCache,
  sprites: SpriteSet<SpriteKey>,
  world: World,
  effects: Effects,
  _buddy: BuddyKey,
  time: number,
  reducedMotion: boolean,
): void {
  const { width, height, boardLeft, boardTop, R } = layout;

  const shake = effects.offset();
  ctx.save();
  ctx.translate(shake.x, shake.y);

  // Cached static office background + board glass panel + desk
  const bg = getBackdrop(backdropCache, layout);
  if (bg) {
    ctx.drawImage(bg, 0, 0, width, height);
  } else {
    ctx.fillStyle = PALETTE.lavSoft;
    ctx.fillRect(0, 0, width, height);
  }

  // Live background details (clouds, swaying lamps & plant)
  drawLiveOfficeDetails(ctx, { width, height, top: layout.top, boardLeft, boardTop, R }, time, reducedMotion);

  // Customers at the sides reacting to the board mood
  drawCustomers(ctx, layout, sprites, world, time, reducedMotion);

  // Danger line (blinks red when moods are within 2 rows)
  ctx.save();
  const blink = world.dangerClose ? (reducedMotion ? 0.85 : 0.45 + 0.45 * Math.sin(time * 7.5)) : 0.28;
  ctx.strokeStyle = world.dangerClose ? alpha(PALETTE.red, blink) : alpha(PALETTE.inkSoft, blink);
  ctx.lineWidth = Math.max(2, R * 0.1);
  ctx.setLineDash([R * 0.45, R * 0.35]);
  ctx.beginPath();
  ctx.moveTo(boardLeft + R * 0.2, layout.dangerPxY);
  ctx.lineTo(boardLeft + CONFIG.boardWidth * R - R * 0.2, layout.dangerPxY);
  ctx.stroke();
  ctx.restore();

  // Aim guide + ghost landing bubble
  drawAimGuide(ctx, world, layout, time, reducedMotion);

  // Eye-tracking target (flying bubble if active, otherwise aim direction)
  const lookTargetX = world.shot ? world.shot.x : CONFIG.cannonX + Math.sin(world.aimAngle) * 10;
  const lookTargetY = world.shot ? world.shot.y : CONFIG.cannonY - Math.cos(world.aimAngle) * 10;

  // Wobble lookup map for landed impact ripples
  const slideOffset = gridSlideOffsetY(world);
  const wobbleMap = new Map<number, { dx: number; dy: number }>();
  for (const w of world.wobbles) {
    const t = w.age / w.duration;
    const damp = Math.sin(t * Math.PI * 3) * (1 - t);
    wobbleMap.set(w.r * 32 + w.c, { dx: w.dx * damp, dy: w.dy * damp });
  }

  // Board bubbles
  const breathePhase = reducedMotion ? 0 : time * 2.2;
  for (let r = 0; r < world.rows.length; r++) {
    const row = world.rows[r];
    if (!row) continue;
    const cyR = cellY(r, slideOffset);
    for (let c = 0; c < row.cells.length; c++) {
      const mood = row.cells[c];
      if (!mood) continue;
      const cxR = cellX(row.shifted, c);
      const wob = wobbleMap.get(r * 32 + c);
      const px = boardLeft + (cxR + (wob?.dx ?? 0)) * R;
      const py = boardTop + (cyR + (wob?.dy ?? 0)) * R;
      const breath = reducedMotion ? 0 : Math.sin(breathePhase + r * 0.7 + c * 1.1) * 0.024;
      const dx = lookTargetX - cxR;
      const dy = lookTargetY - cyR;
      const d = Math.hypot(dx, dy) || 1;
      drawMoodBubble(ctx, px, py, R * 0.96, mood, {
        lookX: dx / d,
        lookY: dy / d,
        scaleX: 1 - breath,
        scaleY: 1 + breath,
        time,
      });
    }
  }

  // Popping bubbles (turn happy for a moment before popping)
  for (const p of world.popping) {
    const px = boardLeft + p.x * R;
    const py = boardTop + p.y * R;
    const excite = reducedMotion ? 1 : 1.08 + Math.sin(time * 24) * 0.06;
    drawMoodBubble(ctx, px, py, R * 0.98, p.mood, {
      happy: true,
      scaleX: excite,
      scaleY: excite,
      time,
    });
  }

  // Falling bubbles (happy, drop with gravity & bounce once on desk)
  for (const f of world.falling) {
    const px = boardLeft + f.x * R;
    const py = boardTop + f.y * R;
    const sq = f.bounced && f.bounceAge < 0.1 ? 0.14 : 0;
    drawMoodBubble(ctx, px, py, R * 0.94, f.mood, {
      happy: true,
      scaleX: 1 + sq,
      scaleY: 1 - sq,
      time,
    });
  }

  // Floating happy bubbles (deep breath / game over)
  for (const fl of world.floating) {
    const t = fl.age / fl.duration;
    const sway = Math.sin(fl.age * 5 + fl.x) * 0.25 * R;
    const px = boardLeft + fl.x * R + sway;
    const py = boardTop + fl.y * R;
    drawMoodBubble(ctx, px, py, R * 0.94, fl.mood, {
      happy: true,
      alpha: Math.max(0, 1 - t * t),
      time,
    });
  }

  // Flying shot bubble
  if (world.shot) {
    const sx = boardLeft + world.shot.x * R;
    const sy = boardTop + world.shot.y * R;
    drawMoodBubble(ctx, sx, sy, R * 0.95, world.shot.kind, {
      lookX: world.shot.vx / CONFIG.shotSpeed,
      lookY: world.shot.vy / CONFIG.shotSpeed,
      scaleX: 0.96,
      scaleY: 1.04,
      time,
    });
  }

  // Next bubble holder & swap indicator
  drawNextBubbleHolder(ctx, layout.nextX, layout.nextY, R, world.next, reducedMotion ? 0 : time);
  drawSwapBadge(ctx, layout);

  // Cannon
  const aimLookX = Math.sin(world.aimAngle);
  const aimLookY = -Math.cos(world.aimAngle);
  drawCannonUnit(
    ctx,
    layout.cannonX,
    layout.cannonY,
    R,
    world.aimAngle,
    world.cannonKick,
    world.current,
    aimLookX,
    aimLookY,
    reducedMotion ? 0 : time,
  );

  // Sunshine meter
  drawSunMeter(
    ctx,
    layout.sunX,
    layout.sunY,
    R,
    world.sunshine / CONFIG.sunshineGoal,
    world.sunPending || world.current === "sun",
    reducedMotion ? 0 : time,
  );

  // Player's buddy beside the desk
  const buddySprite =
    world.buddyMood === "cheer"
      ? sprites.buddy_cheer
      : world.buddyMood === "nervous"
        ? sprites.buddy_nervous
        : sprites.buddy_idle;
  const wideDesktop = boardLeft >= 72;
  const buddyX = wideDesktop ? boardLeft + CONFIG.boardWidth * R + R * 1.45 : boardLeft + 16.5 * R;
  const buddyY = layout.cannonY + R * 1.15;
  const buddySize = wideDesktop ? R * 3.1 : R * 2.55;
  const buddyBob = reducedMotion ? 0 : Math.sin(time * (world.buddyMood === "cheer" ? 8 : 2.8)) * 0.04;
  ctx.fillStyle = alpha(PALETTE.ink, 0.12);
  ctx.beginPath();
  ctx.ellipse(buddyX, buddyY, buddySize * 0.3, buddySize * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSprite(ctx, buddySprite, buddyX, buddyY, buddySize, {
    anchorX: 0.5,
    anchorY: 1,
    scaleX: 1 - buddyBob * 0.5,
    scaleY: 1 + buddyBob,
  });

  // Gentle screen calm-down wash when game ends
  if (world.phase === "ending" || world.phase === "ended") {
    const k = world.phase === "ended" ? 1 : 1 - world.endTimer / CONFIG.endDelay;
    ctx.fillStyle = alpha(PALETTE.cream, 0.28 * k);
    ctx.fillRect(0, 0, width, height);
  }

  // Juice effects (rings, bursts, rising score labels)
  effects.draw(ctx);

  ctx.restore();
}
