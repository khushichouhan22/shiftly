import { createRng, type Rng } from "../shell/rng";

export type ParcelLook = "cardboard" | "lav" | "sky" | "peach" | "lime" | "gold";
export type WindDir = -1 | 0 | 1;
export type BuddyMood = "idle" | "cheer" | "wobble" | "cover";
export type GamePhase = "playing" | "gameover" | "ended";

export const CONFIG = {
  initialWidth: 200,
  floorHeight: 52,
  hangHeight: 230,
  swingAmplitude: 145,
  swingPeriodStart: 2.9,
  swingPeriodStep: 0.045,
  swingPeriodMin: 1.25,
  gravity: 2600,
  nextParcelDelay: 0.25,
  tapBufferMax: 0.15,
  perfectThreshold: 9,
  perfectWidenEvery: 3,
  perfectWidenAmount: 14,
  minOverlapToStick: 6,
  minWidthAfterCut: 26,
  freshParcelWidth: 90,
  maxHearts: 3,
  basePoints: 20,
  perfectBonus: 40,
  maxMultiplier: 5,
  goldenEvery: 10,
  balloonStartFloor: 6,
  balloonBlockSize: 12,
  balloonSlowFactor: 0.6, // 40% slower -> 60% speed
  balloonSlowCount: 5,
  windStartFloor: 20,
  windBlockSize: 5,
  windSpeed: 45,
  gameOverDuration: 1.6,
  buddyGravity: 2600,
  buddyHop: 620,
  buddyPerfectHop: 720,
} as const;

const REGULAR_LOOKS: readonly Exclude<ParcelLook, "gold">[] = ["cardboard", "lav", "sky", "peach", "lime"];

export interface Floor {
  readonly index: number;
  x: number;
  width: number;
  readonly look: ParcelLook;
  readonly contentOffset: number;
  readonly perfect: boolean;
  readonly widened: boolean;
  /** Seconds since this floor landed, for squash-and-stretch. */
  age: number;
}

export interface ActiveParcel {
  floorNumber: number;
  state: "spawning" | "swinging" | "falling";
  spawnTimer: number;
  swingTime: number;
  period: number;
  startDir: -1 | 1;
  anchorX: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  look: ParcelLook;
  contentOffset: number;
  isGolden: boolean;
  hasBalloons: boolean;
  isSlow: boolean;
  windActive: WindDir;
  windVisual: WindDir;
  windIsPreview: boolean;
  windNext: WindDir;
}

export interface DebrisPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  width: number;
  look: ParcelLook;
  contentOffset: number;
  life: number;
}

export interface CoinParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  phase: number;
  life: number;
}

export interface BuddyState {
  mood: BuddyMood;
  timer: number;
  hopY: number;
  hopVy: number;
}

export type GameEvent =
  | { readonly type: "released"; readonly x: number; readonly y: number }
  | {
      readonly type: "landed";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly perfect: boolean;
      readonly widened: boolean;
      readonly golden: boolean;
      readonly balloons: boolean;
      readonly cutWidth: number;
      readonly cutDir: -1 | 0 | 1;
      readonly streak: number;
      readonly multiplier: number;
      readonly points: number;
    }
  | { readonly type: "coin"; readonly x: number; readonly y: number }
  | { readonly type: "miss"; readonly x: number; readonly y: number; readonly width: number; readonly hearts: number }
  | { readonly type: "tooNarrow"; readonly x: number; readonly y: number; readonly overlap: number; readonly hearts: number }
  | { readonly type: "gameOver" }
  | { readonly type: "ended" };

export interface World {
  readonly seed: number;
  readonly rng: Rng;
  phase: GamePhase;
  score: number;
  floorsPlaced: number;
  perfectDrops: number;
  streak: number;
  bestStreak: number;
  hearts: number;
  nextWidth: number;
  slowRemaining: number;
  balloonBlockIndex: number;
  balloonFloor: number;
  windSchedule: WindDir[];
  lastRegularLook: Exclude<ParcelLook, "gold">;
  floors: Floor[];
  parcel: ActiveParcel;
  debris: DebrisPiece[];
  coins: CoinParticle[];
  buddy: BuddyState;
  /** The camera follows the top floor sideways too, so a leaning tower stays in the middle. */
  camX: number;
  camY: number;
  targetCamY: number;
  tapBuffer: number;
  gameOverTimer: number;
  gameOverStartCamX: number;
  gameOverStartCamY: number;
  events: GameEvent[];
}

export function getMultiplier(streak: number): number {
  return Math.min(CONFIG.maxMultiplier, 1 + Math.floor(streak / 2));
}

export function baseSwingPeriod(floorNumber: number): number {
  return Math.max(CONFIG.swingPeriodMin, CONFIG.swingPeriodStart - (floorNumber - 1) * CONFIG.swingPeriodStep);
}

/** Lazily resolves and caches the wind direction for any floor >= 1. */
export function getWindForFloor(world: World, floorNumber: number): WindDir {
  if (floorNumber < CONFIG.windStartFloor) return 0;
  const block = Math.floor((floorNumber - CONFIG.windStartFloor) / CONFIG.windBlockSize);
  while (world.windSchedule.length <= block) {
    const prev: WindDir = world.windSchedule.length === 0 ? 0 : (world.windSchedule[world.windSchedule.length - 1] ?? 0);
    const choices = ([-1, 0, 1] as const).filter((d) => d !== prev);
    world.windSchedule.push(world.rng.pick(choices));
  }
  return world.windSchedule[block] ?? 0;
}

function getBalloonFloorFor(world: World, floorNumber: number): number {
  if (floorNumber < CONFIG.balloonStartFloor) return -1;
  const block = Math.floor((floorNumber - CONFIG.balloonStartFloor) / CONFIG.balloonBlockSize);
  while (world.balloonBlockIndex < block) {
    world.balloonBlockIndex += 1;
    const start = CONFIG.balloonStartFloor + world.balloonBlockIndex * CONFIG.balloonBlockSize;
    const end = start + CONFIG.balloonBlockSize - 1;
    world.balloonFloor = world.rng.int(start, end);
  }
  return world.balloonFloor;
}

function pickLook(world: World, isGolden: boolean): ParcelLook {
  if (isGolden) return "gold";
  const choices = REGULAR_LOOKS.filter((l) => l !== world.lastRegularLook);
  const chosen = world.rng.pick(choices);
  world.lastRegularLook = chosen;
  return chosen;
}

function createNextParcel(world: World, immediate: boolean): ActiveParcel {
  const floorNumber = world.floorsPlaced + 1;
  const isGolden = floorNumber % CONFIG.goldenEvery === 0;
  const hasBalloons = floorNumber === getBalloonFloorFor(world, floorNumber);
  const isSlow = world.slowRemaining > 0;
  const period = baseSwingPeriod(floorNumber) / (isSlow ? CONFIG.balloonSlowFactor : 1);
  const startDir: -1 | 1 = world.rng.chance(0.5) ? 1 : -1;
  const topFloor = world.floors[world.floors.length - 1] ?? { x: 0, width: CONFIG.initialWidth };
  const anchorX = topFloor.x;
  const topY = world.floors.length * CONFIG.floorHeight;

  const windActive = getWindForFloor(world, floorNumber);
  const windNext = getWindForFloor(world, floorNumber + 1);
  const windIsPreview = windActive === 0 && windNext !== 0;
  const windVisual: WindDir = windActive !== 0 ? windActive : windNext;

  return {
    floorNumber,
    state: immediate ? "swinging" : "spawning",
    spawnTimer: immediate ? 0 : CONFIG.nextParcelDelay,
    swingTime: 0,
    period,
    startDir,
    anchorX,
    x: anchorX - startDir * CONFIG.swingAmplitude,
    y: topY + CONFIG.hangHeight,
    vx: 0,
    vy: 0,
    width: world.nextWidth,
    look: pickLook(world, isGolden),
    contentOffset: 0,
    isGolden,
    hasBalloons,
    isSlow,
    windActive,
    windVisual,
    windIsPreview,
    windNext,
  };
}

export function createWorld(seed: number): World {
  const rng = createRng(seed);
  const baseFloor: Floor = {
    index: 0,
    x: 0,
    width: CONFIG.initialWidth,
    look: "cardboard",
    contentOffset: 0,
    perfect: false,
    widened: false,
    age: 10,
  };

  const world: World = {
    seed,
    rng,
    phase: "playing",
    score: 0,
    floorsPlaced: 0,
    perfectDrops: 0,
    streak: 0,
    bestStreak: 0,
    hearts: CONFIG.maxHearts,
    nextWidth: CONFIG.initialWidth,
    slowRemaining: 0,
    balloonBlockIndex: -1,
    balloonFloor: -1,
    windSchedule: [],
    lastRegularLook: "cardboard",
    floors: [baseFloor],
    // Filled immediately below once world exists.
    parcel: null as unknown as ActiveParcel,
    debris: [],
    coins: [],
    buddy: { mood: "idle", timer: 0, hopY: 0, hopVy: 0 },
    camX: 0,
    camY: CONFIG.floorHeight,
    targetCamY: CONFIG.floorHeight,
    tapBuffer: 0,
    gameOverTimer: 0,
    gameOverStartCamX: 0,
    gameOverStartCamY: CONFIG.floorHeight,
    events: [],
  };

  world.parcel = createNextParcel(world, true);
  return world;
}

/** Triggers a parcel drop, or remembers the tap briefly if one is still falling / arriving. */
export function dropAction(world: World): void {
  if (world.phase !== "playing") return;
  const p = world.parcel;
  if (p.state === "swinging") {
    p.state = "falling";
    p.vy = 0;
    p.vx = p.windActive * CONFIG.windSpeed;
    world.tapBuffer = 0;
    world.events.push({ type: "released", x: p.x, y: p.y });
    return;
  }
  world.tapBuffer = CONFIG.tapBufferMax;
}

function spawnCoins(world: World, x: number, y: number): void {
  for (let i = 0; i < 16; i++) {
    world.coins.push({
      x: x + world.rng.range(-48, 48),
      y: y + world.rng.range(10, 40),
      vx: world.rng.range(-190, 190),
      vy: world.rng.range(220, 460),
      spin: world.rng.range(6, 14),
      phase: world.rng.range(0, Math.PI * 2),
      life: 1.5,
    });
  }
}

function enterGameOver(world: World): void {
  world.phase = "gameover";
  world.gameOverTimer = 0;
  world.gameOverStartCamX = world.camX;
  world.gameOverStartCamY = world.camY;
  world.buddy.mood = "cover";
  world.buddy.timer = 99;
  world.events.push({ type: "gameOver" });
}

function consumeSlowCharge(world: World, p: ActiveParcel): void {
  if (p.isSlow) {
    world.slowRemaining = Math.max(0, world.slowRemaining - 1);
  }
}

/** The new parcel slides in under the buddy: they start one floor lower and jump up onto it. */
function hopOnto(world: World, speed: number): void {
  world.buddy.hopY = -CONFIG.floorHeight;
  world.buddy.hopVy = speed;
}

function resolveLanding(world: World, impactX: number): void {
  const topFloor = world.floors[world.floors.length - 1];
  if (!topFloor) return;
  const topY = world.floors.length * CONFIG.floorHeight;
  const p = world.parcel;
  const offset = Math.abs(impactX - topFloor.x);

  // 1. PERFECT drop
  if (offset <= CONFIG.perfectThreshold) {
    world.streak += 1;
    world.perfectDrops += 1;
    world.bestStreak = Math.max(world.bestStreak, world.streak);

    const canWiden = world.streak % CONFIG.perfectWidenEvery === 0 && p.width < CONFIG.initialWidth;
    const landedWidth = canWiden ? Math.min(CONFIG.initialWidth, p.width + CONFIG.perfectWidenAmount) : p.width;
    const landedX = topFloor.x;
    const multiplier = getMultiplier(world.streak);
    const points = (CONFIG.basePoints + CONFIG.perfectBonus) * multiplier * (p.isGolden ? 2 : 1);
    world.score += points;

    world.floors.push({
      index: world.floorsPlaced + 1,
      x: landedX,
      width: landedWidth,
      look: p.look,
      contentOffset: p.contentOffset,
      perfect: true,
      widened: canWiden,
      age: 0,
    });
    world.floorsPlaced += 1;
    world.nextWidth = landedWidth;
    world.targetCamY = world.floors.length * CONFIG.floorHeight;

    world.buddy.mood = "cheer";
    world.buddy.timer = 0.9;
    hopOnto(world, CONFIG.buddyPerfectHop);

    if (p.hasBalloons) world.slowRemaining = CONFIG.balloonSlowCount;
    else consumeSlowCharge(world, p);

    if (p.isGolden) {
      spawnCoins(world, landedX, topY);
      world.events.push({ type: "coin", x: landedX, y: topY });
    }

    world.events.push({
      type: "landed",
      x: landedX,
      y: topY,
      width: landedWidth,
      perfect: true,
      widened: canWiden,
      golden: p.isGolden,
      balloons: p.hasBalloons,
      cutWidth: 0,
      cutDir: 0,
      streak: world.streak,
      multiplier,
      points,
    });

    world.parcel = createNextParcel(world, false);
    return;
  }

  // 2. Compute overlap against the floor below (or fresh 90-wide target centered on it)
  const targetWidth = Math.max(topFloor.width, p.width);
  const targetLeft = topFloor.x - targetWidth / 2;
  const targetRight = topFloor.x + targetWidth / 2;
  const parcelLeft = impactX - p.width / 2;
  const parcelRight = impactX + p.width / 2;
  const overlapLeft = Math.max(targetLeft, parcelLeft);
  const overlapRight = Math.min(targetRight, parcelRight);
  const overlap = Math.max(0, overlapRight - overlapLeft);

  // 2a. Total miss (overlap <= 6): whole parcel tumbles off, lose 1 heart, width stays
  if (overlap <= CONFIG.minOverlapToStick) {
    const dir: -1 | 1 = impactX >= topFloor.x ? 1 : -1;
    world.debris.push({
      x: impactX,
      y: topY,
      vx: dir * 95 + p.vx,
      vy: 70,
      angle: 0,
      spin: dir * 4.2,
      width: p.width,
      look: p.look,
      contentOffset: p.contentOffset,
      life: 2.5,
    });

    world.hearts -= 1;
    world.streak = 0;
    world.nextWidth = p.width;
    consumeSlowCharge(world, p);

    world.buddy.mood = "cover";
    world.buddy.timer = 1.05;

    world.events.push({ type: "miss", x: impactX, y: topY, width: p.width, hearts: world.hearts });

    if (world.hearts <= 0) {
      enterGameOver(world);
    } else {
      world.parcel = createNextParcel(world, false);
    }
    return;
  }

  // 2b. Cut leaves narrower than 26: lose 1 heart, send fresh 90-wide parcel centered on last floor
  if (overlap < CONFIG.minWidthAfterCut) {
    const dir: -1 | 1 = impactX >= topFloor.x ? 1 : -1;
    const cutWidth = p.width - overlap;
    if (cutWidth > 0) {
      const cutX = dir > 0 ? overlapRight + cutWidth / 2 : overlapLeft - cutWidth / 2;
      world.debris.push({
        x: cutX,
        y: topY,
        vx: dir * 140,
        vy: 110,
        angle: 0,
        spin: dir * 5.6,
        width: cutWidth,
        look: p.look,
        contentOffset: p.contentOffset + (impactX - cutX),
        life: 2.5,
      });
    }
    const stayX = (overlapLeft + overlapRight) / 2;
    world.debris.push({
      x: stayX,
      y: topY,
      vx: -dir * 45,
      vy: 50,
      angle: 0,
      spin: -dir * 3.1,
      width: overlap,
      look: p.look,
      contentOffset: p.contentOffset + (impactX - stayX),
      life: 2.5,
    });

    world.hearts -= 1;
    world.streak = 0;
    world.nextWidth = CONFIG.freshParcelWidth;
    consumeSlowCharge(world, p);

    world.buddy.mood = "cover";
    world.buddy.timer = 1.05;

    world.events.push({ type: "tooNarrow", x: impactX, y: topY, overlap, hearts: world.hearts });

    if (world.hearts <= 0) {
      enterGameOver(world);
    } else {
      world.parcel = createNextParcel(world, false);
    }
    return;
  }

  // 2c. Normal cut landing
  const newX = (overlapLeft + overlapRight) / 2;
  const newWidth = overlap;
  const cutWidth = p.width - overlap;
  const cutDir: -1 | 1 = impactX > topFloor.x ? 1 : -1;
  if (cutWidth > 0) {
    const cutX = cutDir > 0 ? overlapRight + cutWidth / 2 : overlapLeft - cutWidth / 2;
    world.debris.push({
      x: cutX,
      y: topY,
      vx: cutDir * 135,
      vy: 115,
      angle: 0,
      spin: cutDir * 5.2,
      width: cutWidth,
      look: p.look,
      contentOffset: p.contentOffset + (impactX - cutX),
      life: 2.5,
    });
  }

  world.streak = 0;
  const points = CONFIG.basePoints * (p.isGolden ? 2 : 1);
  world.score += points;

  world.floors.push({
    index: world.floorsPlaced + 1,
    x: newX,
    width: newWidth,
    look: p.look,
    contentOffset: p.contentOffset + (impactX - newX),
    perfect: false,
    widened: false,
    age: 0,
  });
  world.floorsPlaced += 1;
  world.nextWidth = newWidth;
  world.targetCamY = world.floors.length * CONFIG.floorHeight;

  const isBadCut = cutWidth > p.width * 0.28;
  world.buddy.mood = isBadCut ? "wobble" : "idle";
  world.buddy.timer = isBadCut ? 0.85 : 0;
  hopOnto(world, CONFIG.buddyHop);

  if (p.hasBalloons) world.slowRemaining = CONFIG.balloonSlowCount;
  else consumeSlowCharge(world, p);

  if (p.isGolden) {
    spawnCoins(world, newX, topY);
    world.events.push({ type: "coin", x: newX, y: topY });
  }

  world.events.push({
    type: "landed",
    x: newX,
    y: topY,
    width: newWidth,
    perfect: false,
    widened: false,
    golden: p.isGolden,
    balloons: p.hasBalloons,
    cutWidth,
    cutDir,
    streak: 0,
    multiplier: 1,
    points,
  });

  world.parcel = createNextParcel(world, false);
}

function stepParticles(world: World, dt: number): void {
  for (const d of world.debris) {
    d.life -= dt;
    d.vy -= CONFIG.gravity * 0.65 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.angle += d.spin * dt;
  }
  world.debris = world.debris.filter((d) => d.life > 0);

  for (const c of world.coins) {
    c.life -= dt;
    c.vy -= CONFIG.gravity * 0.55 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.phase += c.spin * dt;
  }
  world.coins = world.coins.filter((c) => c.life > 0);

  for (const f of world.floors) {
    f.age += dt;
  }

  if (world.buddy.timer > 0) {
    world.buddy.timer -= dt;
    if (world.buddy.timer <= 0 && world.phase === "playing") {
      world.buddy.mood = "idle";
      world.buddy.timer = 0;
    }
  }
  if (world.buddy.hopY !== 0 || world.buddy.hopVy !== 0) {
    world.buddy.hopVy -= CONFIG.buddyGravity * dt;
    world.buddy.hopY += world.buddy.hopVy * dt;
    if (world.buddy.hopY <= 0 && world.buddy.hopVy < 0) {
      world.buddy.hopY = 0;
      world.buddy.hopVy = 0;
    }
  }
}

export function step(world: World, dt: number): void {
  if (dt <= 0 || world.phase === "ended") return;

  stepParticles(world, dt);

  if (world.phase === "gameover") {
    world.gameOverTimer += dt;
    const t = Math.min(1, world.gameOverTimer / CONFIG.gameOverDuration);
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    world.camX = world.gameOverStartCamX * (1 - ease);
    world.camY = world.gameOverStartCamY + (CONFIG.floorHeight - world.gameOverStartCamY) * ease;
    if (world.gameOverTimer >= CONFIG.gameOverDuration) {
      world.phase = "ended";
      world.events.push({ type: "ended" });
    }
    return;
  }

  // Smooth camera tracking
  const camAlpha = 1 - Math.exp(-7.5 * dt);
  world.camX += ((world.floors[world.floors.length - 1]?.x ?? 0) - world.camX) * camAlpha;
  world.camY += (world.targetCamY - world.camY) * camAlpha;

  // Input buffer decays in real time so a tap while falling expires after 0.15s
  if (world.tapBuffer > 0) {
    world.tapBuffer = Math.max(0, world.tapBuffer - dt);
  }

  const p = world.parcel;
  if (p.state === "spawning") {
    p.spawnTimer -= dt;
    if (p.spawnTimer <= 0) {
      p.state = "swinging";
      p.spawnTimer = 0;
      p.swingTime = 0;
      if (world.tapBuffer > 0) {
        dropAction(world);
        return;
      }
    }
  }

  if (p.state === "swinging") {
    p.swingTime += dt;
    const omega = (Math.PI * 2) / p.period;
    p.x = p.anchorX - p.startDir * CONFIG.swingAmplitude * Math.cos(omega * p.swingTime);
    p.y = world.floors.length * CONFIG.floorHeight + CONFIG.hangHeight;
  } else if (p.state === "falling") {
    const prevX = p.x;
    const prevY = p.y;
    const prevVy = p.vy;
    const nextVy = prevVy + CONFIG.gravity * dt;
    p.y = prevY - (prevVy + nextVy) * 0.5 * dt;
    p.vy = nextVy;
    p.x = prevX + p.vx * dt;

    const topY = world.floors.length * CONFIG.floorHeight;
    if (p.y <= topY) {
      const dy = prevY - p.y;
      const frac = dy > 0 ? (prevY - topY) / dy : 1;
      const impactX = prevX + (p.x - prevX) * frac;
      p.y = topY;
      p.x = impactX;
      resolveLanding(world, impactX);
    }
  }
}
