import { CUSTOMER_LOOKS, type CustomerLook, type Mood } from "@/assets/arcade/people";
import { createRng, type Rng } from "../shell/rng";

export const NEEDS = ["parcel", "refund", "repair"] as const;
export type Need = (typeof NEEDS)[number];
export type StationKey = Need | "sofa";

export const CONFIG = {
  shiftDuration: 80,
  doorWalkTime: 0.7,
  actionWalkTime: 0.22,
  hopBackTime: 0.25,
  leavingTime: 0.55,
  spawnRetryTime: 0.3,
  spawnIntervalStart: 2.4,
  spawnIntervalEnd: 0.82,
  spawnJitter: 0.15,
  gentleCount: 3,
  gentlePatience: 16,
  gentleInterval: 2.8,
  patienceStart: 13,
  patienceEnd: 6.5,
  vipUnlockTime: 25,
  vipChance: 0.12,
  vipPatienceFactor: 0.75,
  vipScoreMultiplier: 2,
  moodCalmMin: 0.6,
  moodWorriedMin: 0.35,
  moodAngryMin: 0.15,
  deskServiceTime: 1.1,
  deskQueuePatienceRate: 0.5,
  wrongDeskPatiencePenalty: 0.25,
  sofaTime: 2.0,
  sofaPoints: 50,
  baseServePoints: 100,
  patienceBonusPoints: 60,
  comboThresholds: [0, 4, 9, 16] as const,
  maxHearts: 3,
  waitingSpots: 6,
  clearingGraceTime: 5.0,
  bossPatience: 15,
  bossNeedsCount: 5,
  bossServiceTime: 0.5,
  bossStepBackTime: 0.35,
  bossHitPoints: 250,
  bossWrongPenaltySec: 2.5,
  bossCalmBonus: 1000,
  bossHeartBonus: 300,
  bossLook: "beanie" as CustomerLook,
  endDelay: 1.2,
} as const;

export type CustomerState =
  | "entering"
  | "waiting"
  | "walkingToDesk"
  | "walkingToSofa"
  | "hopping"
  | "queued"
  | "serving"
  | "sofa"
  | "leavingHappy"
  | "storming";

export interface Customer {
  id: number;
  look: CustomerLook;
  need: Need;
  vip: boolean;
  spot: number;
  patience: number;
  maxPatience: number;
  mood: Mood;
  state: CustomerState;
  stateTimer: number;
  stateDuration: number;
  targetStation: StationKey | null;
  fromStation: StationKey | null;
  usedSofa: boolean;
  warnedAngry: boolean;
  shakeTimer: number;
}

export type BossState = "entering" | "waiting" | "serving" | "steppingBack" | "hopping" | "cheering" | "storming";

export interface Boss {
  id: number;
  look: CustomerLook;
  needs: readonly Need[];
  step: number;
  patience: number;
  maxPatience: number;
  mood: Mood;
  state: BossState;
  stateTimer: number;
  stateDuration: number;
  activeDesk: Need | null;
  fromStation: StationKey | null;
  shakeTimer: number;
}

export interface Desk {
  need: Need;
  serving: number | null;
  queued: number | null;
  serviceTimer: number;
  cheerTimer: number;
}

export interface Sofa {
  occupant: number | null;
  timer: number;
}

export type GamePhase = "shift" | "clearing" | "boss" | "ended";

export type WorldEvent =
  | { type: "doorOpen" }
  | { type: "spawn"; id: number; need: Need; vip: boolean }
  | { type: "angry"; id: number; spot: number }
  | { type: "serveStart"; target: Need; id: number }
  | { type: "served"; target: Need; id: number; points: number; multiplier: number; vip: boolean }
  | { type: "sofaStart"; id: number }
  | { type: "sofaDone"; id: number; points: number }
  | { type: "deskFull"; target: StationKey; id: number }
  | { type: "wrongDesk"; target: Need; id: number }
  | { type: "stormOut"; id: number; heartsLeft: number }
  | { type: "bossAppear" }
  | { type: "bossServeStart"; target: Need }
  | { type: "bossStepServed"; target: Need; points: number; multiplier: number; step: number }
  | { type: "bossWrong"; target: Need }
  | { type: "bossCalmed"; bonus: number; heartsLeft: number }
  | { type: "bossStormOut"; heartsLeft: number };

export interface World {
  seed: number;
  rng: Rng;
  phase: GamePhase;
  elapsed: number;
  clearingTimer: number;
  endTimer: number;
  finished: boolean;
  score: number;
  streak: number;
  bestStreak: number;
  helped: number;
  hearts: number;
  bossResult: "Calmed" | "Left";
  nextId: number;
  spawnedCount: number;
  spawnTimer: number;
  gentleNeeds: readonly Need[];
  spots: (number | null)[];
  customers: Customer[];
  desks: Record<Need, Desk>;
  sofa: Sofa;
  boss: Boss | null;
  selectedId: number | null;
  doorTimer: number;
  events: WorldEvent[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function getMultiplier(streak: number): number {
  const [, x2, x3, x4] = CONFIG.comboThresholds;
  if (streak >= x4) return 4;
  if (streak >= x3) return 3;
  if (streak >= x2) return 2;
  return 1;
}

export function getMood(ratio: number): Mood {
  if (ratio > CONFIG.moodCalmMin) return "calm";
  if (ratio > CONFIG.moodWorriedMin) return "worried";
  if (ratio > CONFIG.moodAngryMin) return "angry";
  return "furious";
}

export function getBossMood(step: number): Mood {
  const moods: readonly Mood[] = ["furious", "angry", "worried", "calm", "happy"];
  return moods[clamp(step, 0, moods.length - 1)] ?? "happy";
}

export function getProgress(world: World): number {
  if (world.phase === "shift") {
    return clamp(1 - world.elapsed / CONFIG.shiftDuration, 0, 1);
  }
  if (world.phase === "clearing") {
    return 0;
  }
  if (world.boss) {
    return clamp(world.boss.patience / world.boss.maxPatience, 0, 1);
  }
  return 0;
}

export function getResult(world: World): {
  score: number;
  stats: readonly { readonly label: string; readonly value: string }[];
} {
  return {
    score: world.score,
    stats: [
      { label: "Helped", value: String(world.helped) },
      { label: "Best streak", value: String(world.bestStreak) },
      { label: "Boss", value: world.bossResult },
    ],
  };
}

export function createWorld(seed: number): World {
  const rng = createRng(seed);
  return {
    seed,
    rng,
    phase: "shift",
    elapsed: 0,
    clearingTimer: 0,
    endTimer: 0,
    finished: false,
    score: 0,
    streak: 0,
    bestStreak: 0,
    helped: 0,
    hearts: CONFIG.maxHearts,
    bossResult: "Left",
    nextId: 1,
    spawnedCount: 0,
    spawnTimer: 0.2,
    gentleNeeds: rng.shuffle(NEEDS),
    spots: Array.from({ length: CONFIG.waitingSpots }, () => null),
    customers: [],
    desks: {
      parcel: { need: "parcel", serving: null, queued: null, serviceTimer: 0, cheerTimer: 0 },
      refund: { need: "refund", serving: null, queued: null, serviceTimer: 0, cheerTimer: 0 },
      repair: { need: "repair", serving: null, queued: null, serviceTimer: 0, cheerTimer: 0 },
    },
    sofa: { occupant: null, timer: 0 },
    boss: null,
    selectedId: null,
    doorTimer: 0,
    events: [],
  };
}

function findFreeSpot(world: World): number {
  const free: number[] = [];
  for (let i = 0; i < world.spots.length; i++) {
    if (world.spots[i] === null) free.push(i);
  }
  if (free.length === 0) return -1;
  return world.rng.pick(free);
}

function nextSpawnInterval(world: World): number {
  if (world.spawnedCount < CONFIG.gentleCount) {
    return CONFIG.gentleInterval;
  }
  const t = clamp(world.elapsed / CONFIG.shiftDuration, 0, 1);
  const base = lerp(CONFIG.spawnIntervalStart, CONFIG.spawnIntervalEnd, t);
  return base * world.rng.range(1 - CONFIG.spawnJitter, 1 + CONFIG.spawnJitter);
}

function spawnCustomer(world: World): boolean {
  const spot = findFreeSpot(world);
  if (spot < 0) return false;

  const index = world.spawnedCount;
  const isGentle = index < CONFIG.gentleCount;
  const need = isGentle ? (world.gentleNeeds[index] ?? world.rng.pick(NEEDS)) : world.rng.pick(NEEDS);
  const t = clamp(world.elapsed / CONFIG.shiftDuration, 0, 1);
  const basePatience = isGentle ? CONFIG.gentlePatience : lerp(CONFIG.patienceStart, CONFIG.patienceEnd, t);
  const vip = !isGentle && world.elapsed >= CONFIG.vipUnlockTime && world.rng.chance(CONFIG.vipChance);
  const maxPatience = vip ? basePatience * CONFIG.vipPatienceFactor : basePatience;

  const customer: Customer = {
    id: world.nextId++,
    look: world.rng.pick(CUSTOMER_LOOKS),
    need,
    vip,
    spot,
    patience: maxPatience,
    maxPatience,
    mood: "calm",
    state: "entering",
    stateTimer: CONFIG.doorWalkTime,
    stateDuration: CONFIG.doorWalkTime,
    targetStation: null,
    fromStation: null,
    usedSofa: false,
    warnedAngry: false,
    shakeTimer: 0,
  };

  world.spots[spot] = customer.id;
  world.customers.push(customer);
  world.spawnedCount += 1;
  world.doorTimer = 0.6;
  world.events.push({ type: "doorOpen" }, { type: "spawn", id: customer.id, need, vip });
  return true;
}

function spawnBoss(world: World): void {
  const needs: Need[] = [];
  for (let i = 0; i < CONFIG.bossNeedsCount; i++) {
    const prev = needs[i - 1];
    const choices = prev ? NEEDS.filter((n) => n !== prev) : NEEDS;
    needs.push(world.rng.pick(choices));
  }

  const boss: Boss = {
    id: world.nextId++,
    look: CONFIG.bossLook,
    needs,
    step: 0,
    patience: CONFIG.bossPatience,
    maxPatience: CONFIG.bossPatience,
    mood: "furious",
    state: "entering",
    stateTimer: CONFIG.doorWalkTime,
    stateDuration: CONFIG.doorWalkTime,
    activeDesk: null,
    fromStation: null,
    shakeTimer: 0,
  };

  world.phase = "boss";
  world.boss = boss;
  world.selectedId = null;
  world.doorTimer = 0.8;
  world.events.push({ type: "doorOpen" }, { type: "bossAppear" });
}

function clearCustomerFromStations(world: World, id: number): void {
  for (const need of NEEDS) {
    const desk = world.desks[need];
    if (desk.serving === id) {
      desk.serving = null;
      desk.serviceTimer = 0;
    }
    if (desk.queued === id) {
      desk.queued = null;
    }
  }
  if (world.sofa.occupant === id) {
    world.sofa.occupant = null;
    world.sofa.timer = 0;
  }
}

function stormOutCustomer(world: World, c: Customer): void {
  if (world.spots[c.spot] === c.id) {
    world.spots[c.spot] = null;
  }
  clearCustomerFromStations(world, c.id);
  if (world.selectedId === c.id) world.selectedId = null;

  c.state = "storming";
  c.stateTimer = CONFIG.leavingTime;
  c.stateDuration = CONFIG.leavingTime;
  c.mood = "furious";
  world.streak = 0;
  world.hearts = Math.max(0, world.hearts - 1);
  world.doorTimer = 0.6;
  world.events.push({ type: "doorOpen" }, { type: "stormOut", id: c.id, heartsLeft: world.hearts });

  if (world.hearts <= 0 && world.phase !== "ended") {
    world.bossResult = "Left";
    world.phase = "ended";
    world.endTimer = CONFIG.endDelay;
  }
}

function promoteDeskQueue(world: World, desk: Desk): void {
  if (desk.serving !== null || desk.queued === null) return;
  const queuedCustomer = world.customers.find((c) => c.id === desk.queued);
  desk.serving = desk.queued;
  desk.queued = null;
  if (queuedCustomer && queuedCustomer.state === "queued") {
    queuedCustomer.state = "serving";
    queuedCustomer.stateTimer = CONFIG.deskServiceTime;
    queuedCustomer.stateDuration = CONFIG.deskServiceTime;
    desk.serviceTimer = CONFIG.deskServiceTime;
    world.events.push({ type: "serveStart", target: desk.need, id: queuedCustomer.id });
  }
}

function finishCustomerService(world: World, desk: Desk, c: Customer): void {
  const ratio = clamp(c.patience / c.maxPatience, 0, 1);
  const multiplier = getMultiplier(world.streak);
  const base = CONFIG.baseServePoints + Math.round(CONFIG.patienceBonusPoints * ratio);
  const points = base * multiplier * (c.vip ? CONFIG.vipScoreMultiplier : 1);

  world.score += points;
  world.streak += 1;
  world.bestStreak = Math.max(world.bestStreak, world.streak);
  world.helped += 1;
  desk.cheerTimer = 0.65;
  desk.serving = null;
  desk.serviceTimer = 0;

  c.mood = "happy";
  c.state = "leavingHappy";
  c.stateTimer = CONFIG.leavingTime;
  c.stateDuration = CONFIG.leavingTime;

  world.events.push({
    type: "served",
    target: desk.need,
    id: c.id,
    points,
    multiplier,
    vip: c.vip,
  });

  promoteDeskQueue(world, desk);
}

function isActiveOnFloor(c: Customer): boolean {
  return c.state !== "leavingHappy" && c.state !== "storming";
}

function isFloorEmpty(world: World): boolean {
  return !world.customers.some(isActiveOnFloor);
}

function drainCustomerPatience(world: World, c: Customer, amount: number): boolean {
  c.patience = Math.max(0, c.patience - amount);
  const ratio = c.patience / c.maxPatience;
  c.mood = getMood(ratio);
  if (c.mood === "furious" && !c.warnedAngry && c.patience > 0) {
    c.warnedAngry = true;
    world.events.push({ type: "angry", id: c.id, spot: c.spot });
  }
  if (c.patience <= 0) {
    stormOutCustomer(world, c);
    return true;
  }
  return false;
}

function arriveAtDesk(world: World, c: Customer, target: Need, immediateDrop: boolean): void {
  const desk = world.desks[target];
  if (desk.serving === c.id) {
    c.state = "serving";
    c.stateTimer = CONFIG.deskServiceTime;
    c.stateDuration = CONFIG.deskServiceTime;
    desk.serviceTimer = CONFIG.deskServiceTime;
    world.events.push({ type: "serveStart", target, id: c.id });
    return;
  }
  if (desk.queued === c.id) {
    c.state = "queued";
    c.stateTimer = 0;
    c.stateDuration = 0;
    return;
  }
  // Fallback if spot wasn't pre-claimed (e.g. if arriving from a state transition)
  if (desk.serving === null) {
    if (world.spots[c.spot] === c.id) world.spots[c.spot] = null;
    desk.serving = c.id;
    c.state = "serving";
    c.stateTimer = CONFIG.deskServiceTime;
    c.stateDuration = CONFIG.deskServiceTime;
    desk.serviceTimer = CONFIG.deskServiceTime;
    world.events.push({ type: "serveStart", target, id: c.id });
  } else if (desk.queued === null) {
    if (world.spots[c.spot] === c.id) world.spots[c.spot] = null;
    desk.queued = c.id;
    c.state = "queued";
    c.stateTimer = 0;
    c.stateDuration = 0;
  } else if (!immediateDrop) {
    c.state = "hopping";
    c.stateTimer = CONFIG.hopBackTime;
    c.stateDuration = CONFIG.hopBackTime;
    c.fromStation = target;
    world.events.push({ type: "deskFull", target, id: c.id });
  }
}

function stepCustomers(world: World, dt: number): void {
  for (const c of world.customers) {
    if (c.shakeTimer > 0) c.shakeTimer = Math.max(0, c.shakeTimer - dt);

    switch (c.state) {
      case "entering": {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          c.state = "waiting";
          c.stateTimer = 0;
          c.stateDuration = 0;
        }
        break;
      }
      case "waiting": {
        drainCustomerPatience(world, c, dt);
        break;
      }
      case "walkingToDesk": {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          const target = c.targetStation;
          if (target && target !== "sofa") {
            arriveAtDesk(world, c, target, false);
          } else {
            c.state = "waiting";
          }
        }
        break;
      }
      case "walkingToSofa": {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          c.state = "sofa";
          c.stateTimer = CONFIG.sofaTime;
          c.stateDuration = CONFIG.sofaTime;
          world.sofa.timer = CONFIG.sofaTime;
          world.events.push({ type: "sofaStart", id: c.id });
        }
        break;
      }
      case "hopping": {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          c.state = "waiting";
          c.stateTimer = 0;
          c.stateDuration = 0;
          c.fromStation = null;
          c.targetStation = null;
        }
        break;
      }
      case "queued": {
        drainCustomerPatience(world, c, dt * CONFIG.deskQueuePatienceRate);
        break;
      }
      case "serving": {
        c.stateTimer -= dt;
        const target = c.targetStation;
        if (target && target !== "sofa") {
          const desk = world.desks[target];
          desk.serviceTimer = Math.max(0, c.stateTimer);
          if (c.stateTimer <= 0) {
            finishCustomerService(world, desk, c);
          }
        }
        break;
      }
      case "sofa": {
        c.stateTimer -= dt;
        world.sofa.timer = Math.max(0, c.stateTimer);
        if (c.stateTimer <= 0) {
          world.sofa.occupant = null;
          world.sofa.timer = 0;
          c.usedSofa = true;
          c.patience = c.maxPatience;
          c.mood = "calm";
          c.warnedAngry = false;
          world.score += CONFIG.sofaPoints;
          c.state = "hopping";
          c.stateTimer = CONFIG.hopBackTime;
          c.stateDuration = CONFIG.hopBackTime;
          c.fromStation = "sofa";
          c.targetStation = null;
          world.events.push({ type: "sofaDone", id: c.id, points: CONFIG.sofaPoints });
        }
        break;
      }
      case "leavingHappy":
      case "storming": {
        c.stateTimer -= dt;
        break;
      }
    }
  }

  world.customers = world.customers.filter(
    (c) => (c.state !== "leavingHappy" && c.state !== "storming") || c.stateTimer > 0,
  );
}

function stepBoss(world: World, dt: number): void {
  const boss = world.boss;
  if (!boss) return;
  if (boss.shakeTimer > 0) boss.shakeTimer = Math.max(0, boss.shakeTimer - dt);

  switch (boss.state) {
    case "entering": {
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.state = "waiting";
        boss.stateTimer = 0;
        boss.stateDuration = 0;
      }
      break;
    }
    case "waiting": {
      boss.patience = Math.max(0, boss.patience - dt);
      if (boss.patience <= 0) {
        bossStormOut(world, boss);
      }
      break;
    }
    case "hopping": {
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.state = "waiting";
        boss.stateTimer = 0;
        boss.stateDuration = 0;
        boss.fromStation = null;
      }
      break;
    }
    case "serving": {
      boss.stateTimer -= dt;
      const target = boss.activeDesk;
      if (target) {
        world.desks[target].serviceTimer = Math.max(0, boss.stateTimer);
      }
      if (boss.stateTimer <= 0 && target) {
        const multiplier = getMultiplier(world.streak);
        const points = CONFIG.bossHitPoints * multiplier;
        world.score += points;
        world.streak += 1;
        world.bestStreak = Math.max(world.bestStreak, world.streak);
        world.desks[target].cheerTimer = 0.65;
        world.desks[target].serviceTimer = 0;
        boss.step += 1;
        boss.mood = getBossMood(boss.step);

        world.events.push({
          type: "bossStepServed",
          target,
          points,
          multiplier,
          step: boss.step,
        });

        if (boss.step >= CONFIG.bossNeedsCount) {
          const bonus = CONFIG.bossCalmBonus + CONFIG.bossHeartBonus * world.hearts;
          world.score += bonus;
          world.helped += 1;
          world.bossResult = "Calmed";
          boss.state = "cheering";
          boss.stateTimer = CONFIG.endDelay;
          boss.stateDuration = CONFIG.endDelay;
          for (const need of NEEDS) world.desks[need].cheerTimer = CONFIG.endDelay;
          world.phase = "ended";
          world.endTimer = CONFIG.endDelay;
          world.events.push({ type: "bossCalmed", bonus, heartsLeft: world.hearts });
        } else {
          boss.state = "steppingBack";
          boss.stateTimer = CONFIG.bossStepBackTime;
          boss.stateDuration = CONFIG.bossStepBackTime;
          boss.fromStation = target;
          boss.activeDesk = null;
        }
      }
      break;
    }
    case "steppingBack": {
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.state = "waiting";
        boss.stateTimer = 0;
        boss.stateDuration = 0;
        boss.fromStation = null;
      }
      break;
    }
    case "cheering":
    case "storming": {
      break;
    }
  }
}

function bossStormOut(world: World, boss: Boss): void {
  boss.state = "storming";
  boss.stateTimer = CONFIG.endDelay;
  boss.stateDuration = CONFIG.endDelay;
  boss.mood = "furious";
  world.hearts = Math.max(0, world.hearts - 1);
  world.streak = 0;
  world.bossResult = "Left";
  world.doorTimer = 0.8;
  world.phase = "ended";
  world.endTimer = CONFIG.endDelay;
  world.events.push({ type: "doorOpen" }, { type: "bossStormOut", heartsLeft: world.hearts });
}

export function step(world: World, rawDt: number): void {
  if (!Number.isFinite(rawDt) || rawDt <= 0 || world.finished) return;
  const dt = rawDt;

  if (world.doorTimer > 0) world.doorTimer = Math.max(0, world.doorTimer - dt);
  for (const need of NEEDS) {
    const desk = world.desks[need];
    if (desk.cheerTimer > 0) desk.cheerTimer = Math.max(0, desk.cheerTimer - dt);
  }

  if (world.phase === "ended") {
    // Let leaving animations continue smoothly during the 1.2s closing beat.
    for (const c of world.customers) {
      if (c.state === "leavingHappy" || c.state === "storming") {
        c.stateTimer -= dt;
      }
    }
    world.endTimer = Math.max(0, world.endTimer - dt);
    if (world.endTimer <= 0) {
      world.finished = true;
    }
    return;
  }

  if (world.phase === "shift") {
    world.elapsed += dt;
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0 && world.elapsed < CONFIG.shiftDuration) {
      if (spawnCustomer(world)) {
        world.spawnTimer = nextSpawnInterval(world);
      } else {
        world.spawnTimer = CONFIG.spawnRetryTime;
      }
    }

    stepCustomers(world, dt);
    if (world.phase !== "shift") return;

    if (world.elapsed >= CONFIG.shiftDuration) {
      world.phase = "clearing";
      world.clearingTimer = 0;
      if (isFloorEmpty(world)) {
        spawnBoss(world);
      }
    }
    return;
  }

  if (world.phase === "clearing") {
    world.clearingTimer += dt;
    stepCustomers(world, dt);
    if (world.phase !== "clearing") return;

    if (isFloorEmpty(world)) {
      spawnBoss(world);
      return;
    }

    if (world.clearingTimer >= CONFIG.clearingGraceTime) {
      for (const c of world.customers) {
        if (isActiveOnFloor(c)) {
          c.mood = "happy";
          c.state = "leavingHappy";
          c.stateTimer = CONFIG.leavingTime;
          c.stateDuration = CONFIG.leavingTime;
        }
      }
      world.spots.fill(null);
      for (const need of NEEDS) {
        world.desks[need].serving = null;
        world.desks[need].queued = null;
        world.desks[need].serviceTimer = 0;
      }
      world.sofa.occupant = null;
      world.sofa.timer = 0;
      world.selectedId = null;
      spawnBoss(world);
    }
    return;
  }

  if (world.phase === "boss") {
    // Finish lingering happy-leave animations from the clearing phase.
    stepCustomers(world, dt);
    stepBoss(world, dt);
  }
}

export function selectCustomer(world: World, id: number | null): void {
  if (world.phase === "ended") return;
  if (id === null) {
    world.selectedId = null;
    return;
  }
  if (world.boss && world.boss.id === id && world.boss.state === "waiting") {
    world.selectedId = id;
    return;
  }
  const c = world.customers.find((item) => item.id === id && item.state === "waiting");
  if (c) world.selectedId = c.id;
}

/** Waiting spots ordered left-to-right across the two rows for intuitive Left/Right cycling. */
const SPOT_ORDER_X = [0, 3, 1, 4, 2, 5] as const;

export function getSelectableWaiting(world: World): Customer[] {
  const bySpot = new Map<number, Customer>();
  for (const c of world.customers) {
    if (c.state === "waiting") bySpot.set(c.spot, c);
  }
  const list: Customer[] = [];
  for (const spot of SPOT_ORDER_X) {
    const c = bySpot.get(spot);
    if (c) list.push(c);
  }
  return list;
}

export function cycleSelection(world: World, dir: -1 | 1): void {
  if (world.phase === "ended") return;
  if (world.boss) {
    if (world.boss.state === "waiting") world.selectedId = world.boss.id;
    return;
  }
  const waiting = getSelectableWaiting(world);
  if (waiting.length === 0) {
    world.selectedId = null;
    return;
  }
  const currentIdx = waiting.findIndex((c) => c.id === world.selectedId);
  if (currentIdx < 0) {
    const pick = dir > 0 ? waiting[0] : waiting[waiting.length - 1];
    world.selectedId = pick ? pick.id : null;
    return;
  }
  const nextIdx = (currentIdx + dir + waiting.length) % waiting.length;
  const next = waiting[nextIdx];
  world.selectedId = next ? next.id : null;
}

export function hopBack(world: World, customerId: number): boolean {
  if (world.phase === "ended") return false;
  if (world.boss && world.boss.id === customerId && world.boss.state === "waiting") {
    world.boss.state = "hopping";
    world.boss.stateTimer = CONFIG.hopBackTime;
    world.boss.stateDuration = CONFIG.hopBackTime;
    world.boss.fromStation = null;
    return true;
  }
  const c = world.customers.find((item) => item.id === customerId && item.state === "waiting");
  if (!c) return false;
  c.state = "hopping";
  c.stateTimer = CONFIG.hopBackTime;
  c.stateDuration = CONFIG.hopBackTime;
  c.fromStation = null;
  return true;
}

function sendBoss(world: World, boss: Boss, target: StationKey): boolean {
  if (boss.state !== "waiting") return false;
  const currentNeed = boss.needs[boss.step];
  if (!currentNeed) return false;

  if (target === "sofa") {
    boss.state = "hopping";
    boss.stateTimer = CONFIG.hopBackTime;
    boss.stateDuration = CONFIG.hopBackTime;
    boss.fromStation = "sofa";
    world.events.push({ type: "deskFull", target: "sofa", id: boss.id });
    return true;
  }

  if (target !== currentNeed) {
    boss.patience = Math.max(0, boss.patience - CONFIG.bossWrongPenaltySec);
    boss.shakeTimer = 0.35;
    world.streak = 0;
    world.events.push({ type: "bossWrong", target });
    if (boss.patience <= 0) {
      bossStormOut(world, boss);
    } else {
      boss.state = "hopping";
      boss.stateTimer = CONFIG.hopBackTime;
      boss.stateDuration = CONFIG.hopBackTime;
      boss.fromStation = target;
    }
    return true;
  }

  boss.state = "serving";
  boss.activeDesk = target;
  boss.stateTimer = CONFIG.bossServiceTime;
  boss.stateDuration = CONFIG.bossServiceTime;
  world.desks[target].serviceTimer = CONFIG.bossServiceTime;
  world.events.push({ type: "bossServeStart", target });
  return true;
}

export function sendCustomer(world: World, customerId: number, target: StationKey, immediateDrop = false): boolean {
  if (world.phase === "ended") return false;
  if (world.boss && world.boss.id === customerId) {
    return sendBoss(world, world.boss, target);
  }

  const c = world.customers.find((item) => item.id === customerId && item.state === "waiting");
  if (!c) return false;

  if (world.selectedId === c.id) world.selectedId = null;

  if (target === "sofa") {
    if (world.sofa.occupant !== null || c.usedSofa) {
      c.state = "hopping";
      c.stateTimer = CONFIG.hopBackTime;
      c.stateDuration = CONFIG.hopBackTime;
      c.fromStation = "sofa";
      world.events.push({ type: "deskFull", target: "sofa", id: c.id });
      return true;
    }
    world.sofa.occupant = c.id;
    c.targetStation = "sofa";
    if (immediateDrop) {
      c.state = "sofa";
      c.stateTimer = CONFIG.sofaTime;
      c.stateDuration = CONFIG.sofaTime;
      world.sofa.timer = CONFIG.sofaTime;
      world.events.push({ type: "sofaStart", id: c.id });
    } else {
      c.state = "walkingToSofa";
      c.stateTimer = CONFIG.actionWalkTime;
      c.stateDuration = CONFIG.actionWalkTime;
    }
    return true;
  }

  const desk = world.desks[target];
  if (desk.serving !== null && desk.queued !== null) {
    c.state = "hopping";
    c.stateTimer = CONFIG.hopBackTime;
    c.stateDuration = CONFIG.hopBackTime;
    c.fromStation = target;
    world.events.push({ type: "deskFull", target, id: c.id });
    return true;
  }

  if (c.need !== target) {
    c.patience = Math.max(0, c.patience - c.maxPatience * CONFIG.wrongDeskPatiencePenalty);
    c.mood = getMood(c.patience / c.maxPatience);
    c.shakeTimer = 0.35;
    world.streak = 0;
    world.events.push({ type: "wrongDesk", target, id: c.id });
    if (c.patience <= 0) {
      stormOutCustomer(world, c);
    } else {
      c.state = "hopping";
      c.stateTimer = CONFIG.hopBackTime;
      c.stateDuration = CONFIG.hopBackTime;
      c.fromStation = target;
    }
    return true;
  }

  // Right desk with capacity available: claim slot now and free waiting spot.
  if (world.spots[c.spot] === c.id) world.spots[c.spot] = null;
  c.targetStation = target;
  if (desk.serving === null) {
    desk.serving = c.id;
  } else {
    desk.queued = c.id;
  }

  if (immediateDrop) {
    arriveAtDesk(world, c, target, true);
  } else {
    c.state = "walkingToDesk";
    c.stateTimer = CONFIG.actionWalkTime;
    c.stateDuration = CONFIG.actionWalkTime;
  }
  return true;
}

export function getUrgentWaiting(world: World): Customer | null {
  let best: Customer | null = null;
  for (const c of world.customers) {
    if (c.state !== "waiting") continue;
    if (!best || c.patience < best.patience) {
      best = c;
    }
  }
  return best;
}

export function sendSelectedOrUrgent(world: World, target: StationKey): boolean {
  if (world.phase === "ended") return false;
  if (world.boss && world.boss.state === "waiting") {
    return sendBoss(world, world.boss, target);
  }
  const selected = world.selectedId !== null
    ? world.customers.find((c) => c.id === world.selectedId && c.state === "waiting")
    : undefined;
  const candidate = selected ?? getUrgentWaiting(world);
  if (!candidate) return false;
  return sendCustomer(world, candidate.id, target, false);
}
