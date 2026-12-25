import { describe, expect, it } from "vitest";
import { createRng } from "../shell/rng";
import { baseSwingPeriod, CONFIG, createWorld, dropAction, getMultiplier, getWindForFloor, step, type World } from "./logic";

const DT = 1 / 60;

function assertFiniteWorld(world: World): void {
  expect(Number.isFinite(world.score)).toBe(true);
  expect(Number.isFinite(world.camY)).toBe(true);
  expect(Number.isFinite(world.targetCamY)).toBe(true);
  expect(Number.isFinite(world.parcel.x)).toBe(true);
  expect(Number.isFinite(world.parcel.y)).toBe(true);
  expect(Number.isFinite(world.parcel.vx)).toBe(true);
  expect(Number.isFinite(world.parcel.vy)).toBe(true);
  expect(Number.isFinite(world.parcel.width)).toBe(true);
  for (const f of world.floors) {
    expect(Number.isFinite(f.x)).toBe(true);
    expect(Number.isFinite(f.width)).toBe(true);
  }
  for (const d of world.debris) {
    expect(Number.isFinite(d.x)).toBe(true);
    expect(Number.isFinite(d.y)).toBe(true);
    expect(Number.isFinite(d.angle)).toBe(true);
  }
}

function advanceUntil(world: World, pred: () => boolean, maxSeconds = 20): number {
  let elapsed = 0;
  const maxSteps = Math.ceil(maxSeconds / DT);
  for (let i = 0; i < maxSteps; i++) {
    if (pred()) return elapsed;
    step(world, DT);
    elapsed += DT;
  }
  return elapsed;
}

/** Places a swinging parcel at a chosen offset from the floor below and drops it. */
function dropAtOffset(world: World, targetOffsetX: number): void {
  if (world.parcel.state === "spawning") {
    advanceUntil(world, () => world.parcel.state === "swinging", 1);
  }
  const topFloor = world.floors[world.floors.length - 1];
  expect(topFloor).toBeDefined();
  const p = world.parcel;
  const fallTime = Math.sqrt((2 * CONFIG.hangHeight) / CONFIG.gravity);
  const windDrift = p.windActive * CONFIG.windSpeed * fallTime;
  p.x = (topFloor?.x ?? 0) + targetOffsetX - windDrift;
  p.state = "falling";
  p.vy = 0;
  p.vx = p.windActive * CONFIG.windSpeed;
  advanceUntil(world, () => world.parcel !== p || world.phase !== "playing", 3);
}

function simulatePlayer(seed: number, skill: "good" | "clumsy"): { score: number; floors: number; ended: boolean } {
  const world = createWorld(seed);
  const brain = createRng(seed ^ 0x9e3779b9);
  const fallTime = Math.sqrt((2 * CONFIG.hangHeight) / CONFIG.gravity);
  let aimNoise = skill === "good" ? brain.range(-4, 4) : brain.range(-120, 120);
  let lastFloor = world.parcel.floorNumber;
  let steps = 0;
  const maxSteps = 60 * 180; // cap simulated run at 3 minutes so a godlike player still terminates in test

  while (world.phase !== "ended" && steps < maxSteps) {
    if (world.phase === "playing" && world.parcel.state === "swinging") {
      if (world.parcel.floorNumber !== lastFloor) {
        lastFloor = world.parcel.floorNumber;
        // Good player is sharp early and gets slightly shakier at high speeds, clumsy player is erratic
        const spread = skill === "good" ? Math.min(28, 3 + world.floorsPlaced * 0.65) : 135;
        aimNoise = brain.range(-spread, spread);
      }
      const topX = world.floors[world.floors.length - 1]?.x ?? 0;
      const desiredX = topX - world.parcel.windActive * CONFIG.windSpeed * fallTime + aimNoise;
      const omega = (Math.PI * 2) / world.parcel.period;
      const vxSwing = world.parcel.startDir * CONFIG.swingAmplitude * omega * Math.sin(omega * world.parcel.swingTime);
      const nextX = world.parcel.x + vxSwing * DT;
      const crossed = (world.parcel.x <= desiredX && nextX >= desiredX) || (world.parcel.x >= desiredX && nextX <= desiredX);
      if (crossed || (skill === "clumsy" && brain.chance(0.03))) {
        dropAction(world);
      }
    }
    step(world, DT);
    if (steps % 120 === 0) assertFiniteWorld(world);
    steps++;
  }

  // If the good player survived 3 minutes without losing, ensure finite state too
  assertFiniteWorld(world);
  return { score: world.score, floors: world.floorsPlaced, ended: world.phase === "ended" };
}

describe("Parcel Tower logic", () => {
  it("matches every rule number in CONFIG", () => {
    expect(CONFIG.initialWidth).toBe(200);
    expect(CONFIG.floorHeight).toBe(52);
    expect(CONFIG.hangHeight).toBe(230);
    expect(CONFIG.swingAmplitude).toBe(165);
    expect(CONFIG.swingPeriodStart).toBe(2.9);
    expect(CONFIG.swingPeriodStep).toBe(0.045);
    expect(CONFIG.swingPeriodMin).toBe(1.25);
    expect(CONFIG.gravity).toBe(2600);
    expect(CONFIG.nextParcelDelay).toBe(0.25);
    expect(CONFIG.tapBufferMax).toBe(0.15);
    expect(CONFIG.perfectThreshold).toBe(9);
    expect(CONFIG.perfectWidenEvery).toBe(3);
    expect(CONFIG.perfectWidenAmount).toBe(14);
    expect(CONFIG.minOverlapToStick).toBe(6);
    expect(CONFIG.minWidthAfterCut).toBe(26);
    expect(CONFIG.freshParcelWidth).toBe(90);
    expect(CONFIG.maxHearts).toBe(3);
    expect(CONFIG.basePoints).toBe(20);
    expect(CONFIG.perfectBonus).toBe(40);
    expect(CONFIG.maxMultiplier).toBe(5);
    expect(CONFIG.goldenEvery).toBe(10);
    expect(CONFIG.balloonStartFloor).toBe(6);
    expect(CONFIG.balloonBlockSize).toBe(12);
    expect(CONFIG.balloonSlowFactor).toBe(0.6);
    expect(CONFIG.balloonSlowCount).toBe(5);
    expect(CONFIG.windStartFloor).toBe(20);
    expect(CONFIG.windBlockSize).toBe(5);
    expect(CONFIG.windSpeed).toBe(45);
  });

  it("repeats the exact same game for the same seed", () => {
    const run = (seed: number) => {
      const w = createWorld(seed);
      const log: number[] = [];
      for (let i = 0; i < 600; i++) {
        if (i % 45 === 10) dropAction(w);
        step(w, DT);
        log.push(Math.round(w.parcel.x * 100), w.score, w.hearts);
      }
      return log;
    };
    expect(run(4242)).toEqual(run(4242));
    expect(run(4242)).not.toEqual(run(9999));
  });

  it("swings with sine amplitude 165, decreasing period down to 1.25s, and random start directions", () => {
    expect(baseSwingPeriod(1)).toBeCloseTo(2.9);
    expect(baseSwingPeriod(2)).toBeCloseTo(2.855);
    expect(baseSwingPeriod(50)).toBe(1.25);

    const dirs = new Set<number>();
    for (let s = 1; s <= 20; s++) dirs.add(createWorld(s).parcel.startDir);
    expect(dirs.size).toBe(2);

    const w = createWorld(1);
    const startX = w.parcel.x;
    expect(Math.abs(startX)).toBeCloseTo(165, 5);
    expect(w.parcel.y).toBe(CONFIG.floorHeight + CONFIG.hangHeight);
    step(w, w.parcel.period / 4);
    expect(Math.abs(w.parcel.x)).toBeLessThan(1e-6);
    step(w, w.parcel.period / 4);
    expect(w.parcel.x).toBeCloseTo(-startX, 5);
  });

  it("remembers a buffered tap for at most 0.15s and waits 0.25s after landing", () => {
    const w = createWorld(7);
    dropAction(w);
    expect(w.parcel.state).toBe("falling");

    // Tap right at start of fall -> buffer expires long before landing + 0.25s spawn
    dropAction(w);
    expect(w.tapBuffer).toBe(0.15);
    advanceUntil(w, () => w.parcel.floorNumber === 2, 2);
    expect(w.parcel.state).toBe("spawning");
    expect(w.parcel.spawnTimer).toBeCloseTo(0.25, 1);

    // Wait until < 0.15s left in spawning, then tap -> buffered drop fires immediately when swinging starts
    advanceUntil(w, () => w.parcel.spawnTimer <= 0.1, 1);
    dropAction(w);
    advanceUntil(w, () => w.parcel.state !== "spawning", 1);
    expect(w.parcel.state).toBe("falling");

    // Verify tapBuffer expires after 0.15s even if held in spawning artificially
    const w2 = createWorld(8);
    w2.parcel.state = "spawning";
    w2.parcel.spawnTimer = 0.25;
    dropAction(w2);
    expect(w2.tapBuffer).toBe(0.15);
    for (let i = 0; i < 10; i++) step(w2, DT); // 10/60 = 0.166s > 0.15s
    expect(w2.tapBuffer).toBe(0);
    advanceUntil(w2, () => w2.parcel.state !== "spawning", 1);
    expect(w2.parcel.state).toBe("swinging");
  });

  it("awards perfect streak, multiplier up to 5, and widens every 3rd perfect up to 200", () => {
    const w = createWorld(11);
    // First cut down to 160 so we can verify widening
    dropAtOffset(w, 40);
    expect(w.floors[1]?.width).toBe(160);
    expect(w.score).toBe(20);
    expect(w.streak).toBe(0);

    // 1st perfect
    dropAtOffset(w, 5);
    expect(w.streak).toBe(1);
    expect(getMultiplier(1)).toBe(1);
    expect(w.score).toBe(20 + 60 * 1);

    // 2nd perfect -> multiplier 2
    dropAtOffset(w, -6);
    expect(w.streak).toBe(2);
    expect(getMultiplier(2)).toBe(2);
    expect(w.score).toBe(80 + 60 * 2);

    // 3rd perfect -> widens by 14 (160 -> 174), multiplier still 2
    dropAtOffset(w, 0);
    expect(w.streak).toBe(3);
    expect(w.floors[w.floors.length - 1]?.width).toBe(174);
    expect(w.nextWidth).toBe(174);
    expect(w.score).toBe(200 + 60 * 2);

    // Keep getting perfects up to streak 10 -> multiplier caps at 5 and width caps at 200
    for (let i = 4; i <= 10; i++) dropAtOffset(w, 0);
    expect(w.streak).toBe(10);
    expect(getMultiplier(10)).toBe(5);
    expect(w.nextWidth).toBe(200);
  });

  it("handles total misses (<= 6 overlap) and narrow cuts (< 26 overlap)", () => {
    const w = createWorld(12);
    // Total miss: parcel 200 wide, offset 195 -> overlap 5 <= 6
    dropAtOffset(w, 195);
    expect(w.hearts).toBe(2);
    expect(w.floorsPlaced).toBe(0);
    expect(w.nextWidth).toBe(200);
    expect(w.debris.length).toBe(1);

    // Cut down to width 40
    dropAtOffset(w, 160);
    expect(w.floors[1]?.width).toBe(40);
    expect(w.floorsPlaced).toBe(1);

    // Overlap = 20 (< 26, > 6) -> loses a heart, sends fresh 90 wide parcel
    dropAtOffset(w, 20);
    expect(w.hearts).toBe(1);
    expect(w.nextWidth).toBe(90);
    expect(w.parcel.width).toBe(90);

    // Fresh 90-wide parcel landed dead centre stays 90 wide centered on last floor
    const prevX = w.floors[w.floors.length - 1]?.x ?? 0;
    dropAtOffset(w, 0);
    expect(w.floors[w.floors.length - 1]?.width).toBe(90);
    expect(w.floors[w.floors.length - 1]?.x).toBe(prevX);
  });

  it("gives double points and coins on every 10th floor", () => {
    const w = createWorld(15);
    for (let i = 1; i <= 9; i++) dropAtOffset(w, 0);
    expect(w.floorsPlaced).toBe(9);
    const scoreBefore10 = w.score;
    w.events = [];
    expect(w.parcel.isGolden).toBe(true);
    dropAtOffset(w, 0);
    // Streak = 10 -> multiplier 5, golden doubles: 60 * 5 * 2 = 600
    expect(w.score - scoreBefore10).toBe(600);
    expect(w.coins.length).toBeGreaterThan(0);
    expect(w.events.some((e) => e.type === "coin")).toBe(true);
  });

  it("spawns one balloon parcel every 12 floors from floor 6 and slows next 5 parcels by 40%", () => {
    const w = createWorld(21);
    const balloonFloors: number[] = [];
    for (let i = 1; i <= 29; i++) {
      if (w.parcel.hasBalloons) balloonFloors.push(w.parcel.floorNumber);
      dropAtOffset(w, 0);
    }
    expect(balloonFloors.length).toBe(2);
    expect(balloonFloors[0]).toBeGreaterThanOrEqual(6);
    expect(balloonFloors[0]).toBeLessThanOrEqual(17);
    expect(balloonFloors[1]).toBeGreaterThanOrEqual(18);
    expect(balloonFloors[1]).toBeLessThanOrEqual(29);

    // Check slow factor for exactly 5 parcels after landing a balloon parcel
    const w2 = createWorld(21);
    const targetFloor = balloonFloors[0] ?? 6;
    for (let i = 1; i < targetFloor; i++) dropAtOffset(w2, 0);
    expect(w2.parcel.hasBalloons).toBe(true);
    dropAtOffset(w2, 0);
    expect(w2.slowRemaining).toBe(5);

    for (let k = 0; k < 5; k++) {
      const f = w2.parcel.floorNumber;
      expect(w2.parcel.isSlow).toBe(true);
      expect(w2.parcel.period).toBeCloseTo(baseSwingPeriod(f) / 0.6, 5);
      dropAtOffset(w2, 0);
    }
    expect(w2.slowRemaining).toBe(0);
    expect(w2.parcel.isSlow).toBe(false);
    expect(w2.parcel.period).toBeCloseTo(baseSwingPeriod(w2.parcel.floorNumber), 5);
  });

  it("applies wind every 5 floors from floor 20 without repeating twice in a row", () => {
    const w = createWorld(33);
    for (let f = 1; f < 20; f++) {
      expect(getWindForFloor(w, f)).toBe(0);
    }
    const blocks = [20, 25, 30, 35, 40, 45].map((f) => getWindForFloor(w, f));
    expect(blocks[0]).not.toBe(0);
    for (let i = 1; i < blocks.length; i++) {
      expect(blocks[i]).not.toBe(blocks[i - 1]);
    }

    // Also verify floor 19 previews floor 20's wind and floor 20 pushes falling parcel at 45/s
    for (let i = 1; i <= 18; i++) dropAtOffset(w, 0);
    expect(w.parcel.floorNumber).toBe(19);
    expect(w.parcel.windActive).toBe(0);
    expect(w.parcel.windIsPreview).toBe(true);
    expect(w.parcel.windVisual).toBe(blocks[0]);

    dropAtOffset(w, 0);
    expect(w.parcel.floorNumber).toBe(20);
    expect(w.parcel.windActive).toBe(blocks[0]);
    advanceUntil(w, () => w.parcel.state === "swinging", 1);
    dropAction(w);
    expect(w.parcel.vx).toBe((blocks[0] ?? 0) * 45);
  });

  it("ends cleanly after game over camera pan", () => {
    const w = createWorld(55);
    dropAtOffset(w, 0);
    dropAtOffset(w, 0);
    expect(w.camY).toBeGreaterThan(CONFIG.floorHeight);

    // Miss 3 times to trigger game over
    dropAtOffset(w, 250);
    dropAtOffset(w, 250);
    dropAtOffset(w, 250);
    expect(w.hearts).toBe(0);
    expect(w.phase).toBe("gameover");

    advanceUntil(w, () => w.phase === "ended", 3);
    expect(w.phase).toBe("ended");
    expect(w.camY).toBeCloseTo(CONFIG.floorHeight, 2);
    expect(w.events.some((e) => e.type === "ended")).toBe(true);
  });

  it("simulated good player scores far more than clumsy player and clumsy always ends", () => {
    const goodScores: number[] = [];
    const clumsyScores: number[] = [];
    for (const seed of [101, 202, 303, 404, 505]) {
      const good = simulatePlayer(seed, "good");
      const clumsy = simulatePlayer(seed, "clumsy");
      expect(good.ended).toBe(true);
      expect(clumsy.ended).toBe(true);
      goodScores.push(good.score);
      clumsyScores.push(clumsy.score);
    }
    goodScores.sort((a, b) => a - b);
    clumsyScores.sort((a, b) => a - b);
    const goodMedian = goodScores[2] ?? 0;
    const clumsyMedian = clumsyScores[2] ?? 0;
    expect(goodMedian).toBeGreaterThan(clumsyMedian * 4);
    expect(goodMedian).toBeGreaterThan(1000);
  });
});
