import { describe, expect, it } from "vitest";
import {
  CONFIG,
  NEEDS,
  createWorld,
  cycleSelection,
  getMood,
  getMultiplier,
  getProgress,
  getResult,
  selectCustomer,
  sendCustomer,
  sendSelectedOrUrgent,
  step,
  type Need,
  type World,
} from "./logic";

const DT = 1 / 60;

function advance(world: World, seconds: number): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    step(world, DT);
    world.events.length = 0;
  }
}

function assertNoNaN(world: World): void {
  expect(Number.isFinite(world.elapsed)).toBe(true);
  expect(Number.isFinite(world.score)).toBe(true);
  expect(Number.isFinite(world.hearts)).toBe(true);
  expect(Number.isFinite(world.streak)).toBe(true);
  expect(Number.isFinite(world.spawnTimer)).toBe(true);
  expect(Number.isFinite(world.clearingTimer)).toBe(true);
  expect(Number.isFinite(world.endTimer)).toBe(true);
  for (const c of world.customers) {
    expect(Number.isFinite(c.patience)).toBe(true);
    expect(Number.isFinite(c.maxPatience)).toBe(true);
    expect(Number.isFinite(c.stateTimer)).toBe(true);
  }
  if (world.boss) {
    expect(Number.isFinite(world.boss.patience)).toBe(true);
    expect(Number.isFinite(world.boss.stateTimer)).toBe(true);
  }
}

function simulateGoodPlayer(seed: number): { score: number; duration: number; world: World } {
  const world = createWorld(seed);
  let ticks = 0;
  while (!world.finished && ticks < 20000) {
    step(world, DT);
    ticks++;

    if (world.boss && world.boss.state === "waiting") {
      const need = world.boss.needs[world.boss.step];
      if (need) sendCustomer(world, world.boss.id, need, true);
      continue;
    }

    const waiting = world.customers
      .filter((c) => c.state === "waiting")
      .sort((a, b) => a.patience / a.maxPatience - b.patience / b.maxPatience);

    for (const c of waiting) {
      const desk = world.desks[c.need];
      if (desk.serving === null || desk.queued === null) {
        sendCustomer(world, c.id, c.need, true);
      } else if (c.patience / c.maxPatience < 0.3 && !c.usedSofa && world.sofa.occupant === null) {
        sendCustomer(world, c.id, "sofa", true);
      }
    }
  }
  return { score: world.score, duration: ticks * DT, world };
}

function simulateClumsyPlayer(seed: number): { score: number; duration: number; world: World } {
  const world = createWorld(seed);
  let ticks = 0;
  let actionCooldown = 0;
  while (!world.finished && ticks < 20000) {
    step(world, DT);
    ticks++;
    actionCooldown -= DT;
    if (actionCooldown > 0) continue;

    if (world.boss && world.boss.state === "waiting") {
      const wrong = NEEDS.find((n) => n !== world.boss?.needs[world.boss.step]) ?? "parcel";
      const pick = ticks % 4 === 0 ? (world.boss.needs[world.boss.step] ?? "parcel") : wrong;
      sendCustomer(world, world.boss.id, pick, true);
      actionCooldown = 1.6;
      continue;
    }

    const waiting = world.customers.filter((c) => c.state === "waiting");
    const target = waiting[0];
    if (target) {
      // Frequently misroutes or reacts slowly.
      const wrong: Need = target.need === "parcel" ? "refund" : "parcel";
      const station = ticks % 3 === 0 ? target.need : wrong;
      sendCustomer(world, target.id, station, true);
      actionCooldown = 2.6;
    }
  }
  return { score: world.score, duration: ticks * DT, world };
}

describe("Shift Rush logic", () => {
  it("spawns the first three gentle customers with one of each need, 16 s patience, 2.8 s apart", () => {
    const world = createWorld(101);
    advance(world, 0.25);
    expect(world.customers).toHaveLength(1);
    const first = world.customers[0];
    expect(first?.maxPatience).toBe(CONFIG.gentlePatience);
    expect(first?.state).toBe("entering");

    // Patience should not drain during the 0.7 s walk-in.
    advance(world, 0.5);
    expect(first?.patience).toBe(CONFIG.gentlePatience);
    advance(world, 0.25);
    expect(first?.state).toBe("waiting");

    // Advance past 2.8 s + 2.8 s so all 3 gentle customers spawn.
    advance(world, 5.8);
    expect(world.spawnedCount).toBe(3);
    const needs = world.customers.map((c) => c.need).sort();
    expect(needs).toEqual(["parcel", "refund", "repair"]);
    for (const c of world.customers) {
      expect(c.maxPatience).toBe(16);
      expect(c.vip).toBe(false);
    }
  });

  it("retries every 0.3 s when all 6 waiting spots are full", () => {
    const world = createWorld(202);
    world.elapsed = 70;
    world.spawnedCount = 30;
    world.spawnTimer = 0.01;
    // Fill all 6 spots manually via spawns.
    for (let i = 0; i < 6; i++) {
      world.spawnTimer = 0.01;
      advance(world, 0.05);
    }
    expect(world.spots.every((s) => s !== null)).toBe(true);

    world.spawnTimer = 0.02;
    advance(world, 0.05);
    expect(world.spawnTimer).toBeCloseTo(CONFIG.spawnRetryTime, 1);
  });

  it("computes moods and multipliers accurately", () => {
    expect(getMood(0.61)).toBe("calm");
    expect(getMood(0.6)).toBe("worried");
    expect(getMood(0.36)).toBe("worried");
    expect(getMood(0.35)).toBe("angry");
    expect(getMood(0.16)).toBe("angry");
    expect(getMood(0.15)).toBe("furious");

    expect(getMultiplier(0)).toBe(1);
    expect(getMultiplier(3)).toBe(1);
    expect(getMultiplier(4)).toBe(2);
    expect(getMultiplier(8)).toBe(2);
    expect(getMultiplier(9)).toBe(3);
    expect(getMultiplier(15)).toBe(3);
    expect(getMultiplier(16)).toBe(4);
    expect(getMultiplier(30)).toBe(4);
  });

  it("serves 1 customer in 1.1 s, queues 1 at half patience drain, and bounces on full desk with no penalty", () => {
    const world = createWorld(303);
    advance(world, 0.95); // c1 waiting
    const c1 = world.customers[0];
    expect(c1).toBeDefined();
    if (!c1) return;
    c1.need = "parcel";
    c1.patience = 10;
    c1.maxPatience = 10;

    // Add two more parcel customers manually at spots 1 and 2.
    world.spawnedCount = 3;
    const c2 = { ...c1, id: 901, spot: 1, patience: 10, maxPatience: 10, state: "waiting" as const };
    const c3 = { ...c1, id: 902, spot: 2, patience: 10, maxPatience: 10, state: "waiting" as const };
    world.spots[1] = c2.id;
    world.spots[2] = c3.id;
    world.customers.push(c2, c3);

    expect(sendCustomer(world, c1.id, "parcel", true)).toBe(true);
    expect(sendCustomer(world, c2.id, "parcel", true)).toBe(true);
    expect(world.desks.parcel.serving).toBe(c1.id);
    expect(world.desks.parcel.queued).toBe(c2.id);

    // 3rd customer dropped on full desk -> hops back with no patience penalty.
    sendCustomer(world, c3.id, "parcel", true);
    expect(c3.state).toBe("hopping");
    expect(c3.patience).toBe(10);

    // Advance 1.0 s: c1 patience stayed at 10 (serving), c2 patience drained at half speed (0.5 s).
    advance(world, 1.0);
    expect(c1.patience).toBe(10);
    expect(c2.patience).toBeCloseTo(9.5, 1);

    // Advance another 0.2 s: c1 finishes at 1.1 s (100 + 60*1 = 160 pts), c2 promoted to serving.
    advance(world, 0.2);
    expect(world.score).toBe(160);
    expect(world.helped).toBe(1);
    expect(world.desks.parcel.serving).toBe(c2.id);
    expect(world.desks.parcel.queued).toBeNull();
  });

  it("penalizes wrong desk by 25% patience and resets combo", () => {
    const world = createWorld(404);
    world.streak = 6;
    advance(world, 0.95);
    const c = world.customers[0];
    expect(c).toBeDefined();
    if (!c) return;
    const wrongNeed: Need = c.need === "parcel" ? "refund" : "parcel";
    const before = c.patience;
    sendCustomer(world, c.id, wrongNeed, true);

    expect(c.patience).toBeCloseTo(before - c.maxPatience * 0.25, 4);
    expect(c.state).toBe("hopping");
    expect(world.streak).toBe(0);
  });

  it("lets a customer use the sofa once for 2 s, reserves their spot, restores full patience, and awards +50", () => {
    const world = createWorld(505);
    advance(world, 0.95);
    const c = world.customers[0];
    expect(c).toBeDefined();
    if (!c) return;
    const spot = c.spot;
    c.patience = 2;

    sendCustomer(world, c.id, "sofa", true);
    expect(c.state).toBe("sofa");
    expect(world.spots[spot]).toBe(c.id);

    advance(world, 2.05);
    expect(world.score).toBe(50);
    expect(c.patience).toBe(c.maxPatience);
    expect(c.usedSofa).toBe(true);
    expect(c.mood).toBe("calm");

    // Finish hopping back and verify sofa rejects a second use with no penalty.
    advance(world, 0.3);
    expect(c.state).toBe("waiting");
    sendCustomer(world, c.id, "sofa", true);
    expect(c.state).toBe("hopping");
    expect(world.sofa.occupant).toBeNull();
  });

  it("handles VIPs after 25 s with 25% less patience and double points", () => {
    // Find a seed that spawns a VIP right after 25 s.
    let vipFound = false;
    for (let s = 1; s <= 40 && !vipFound; s++) {
      const world = createWorld(s);
      world.elapsed = 26;
      world.spawnedCount = 10;
      world.spawnTimer = 0.01;
      advance(world, 0.05);
      const c = world.customers[0];
      if (c?.vip) {
        vipFound = true;
        const expectedBase =
          CONFIG.patienceStart + (CONFIG.patienceEnd - CONFIG.patienceStart) * (world.elapsed / CONFIG.shiftDuration);
        expect(c.maxPatience).toBeCloseTo(expectedBase * 0.75, 1);

        advance(world, 0.68);
        expect(c.state).toBe("waiting");
        sendCustomer(world, c.id, c.need, true);
        advance(world, 1.15);
        expect(world.score).toBe(320); // (100 + 60) * 1 * 2
      }
    }
    expect(vipFound).toBe(true);
  });

  it("loses hearts when patience runs out and ends after 3 lost hearts", () => {
    const world = createWorld(606);
    world.streak = 5;
    advance(world, 0.95);
    const c = world.customers[0];
    if (!c) return;
    c.patience = 0.1;
    advance(world, 0.2);

    expect(world.hearts).toBe(2);
    expect(world.streak).toBe(0);

    // Drop remaining two hearts.
    world.hearts = 1;
    world.spawnTimer = 0.01;
    advance(world, 0.8);
    const nextC = world.customers.find((x) => x.state === "waiting");
    if (nextC) nextC.patience = 0.05;
    advance(world, 0.2);

    expect(world.hearts).toBe(0);
    expect(world.phase).toBe("ended");
    expect(world.finished).toBe(false);
    advance(world, CONFIG.endDelay + 0.05);
    expect(world.finished).toBe(true);
    expect(getResult(world).stats.find((s) => s.label === "Boss")?.value).toBe("Left");
  });

  it("transitions after 80 s (clearing within 5 s), spawns Boss with 5 non-repeating needs, and rewards calming", () => {
    const world = createWorld(707);
    world.elapsed = 79.8;
    world.spawnedCount = 25;
    world.spawnTimer = 5;
    // Put a customer with huge patience on the floor so clearing grace (5 s) is tested.
    advance(world, 0.05);
    world.spawnTimer = 0.01;
    advance(world, 0.05);
    const lingering = world.customers[0];
    expect(lingering).toBeDefined();
    if (lingering) {
      lingering.patience = 50;
      lingering.maxPatience = 50;
    }

    advance(world, 0.3);
    expect(world.phase).toBe("clearing");
    expect(getProgress(world)).toBe(0);

    // Before 5 s pass, boss hasn't appeared yet.
    advance(world, 4.5);
    expect(world.phase).toBe("clearing");

    // At 5 s, lingering customer leaves happy without points and Boss enters.
    advance(world, 0.6);
    expect(world.phase).toBe("boss");
    expect(world.score).toBe(0);
    const boss = world.boss;
    expect(boss).not.toBeNull();
    if (!boss) return;

    expect(boss.needs).toHaveLength(5);
    for (let i = 1; i < boss.needs.length; i++) {
      expect(boss.needs[i]).not.toBe(boss.needs[i - 1]);
    }

    // Walk in takes 0.7 s.
    advance(world, 0.75);
    expect(boss.state).toBe("waiting");
    expect(boss.mood).toBe("furious");

    // Wrong desk cuts 2.5 s of patience.
    const wrong = NEEDS.find((n) => n !== boss.needs[0]) ?? "parcel";
    const before = boss.patience;
    sendCustomer(world, boss.id, wrong, true);
    expect(boss.patience).toBeCloseTo(before - 2.5, 4);
    advance(world, 0.3);

    // Serve all 5 needs.
    for (let stepIdx = 0; stepIdx < 5; stepIdx++) {
      const need = boss.needs[stepIdx];
      expect(need).toBeDefined();
      if (!need) break;
      sendCustomer(world, boss.id, need, true);
      advance(world, CONFIG.bossServiceTime + 0.02);
      if (stepIdx < 4) {
        expect(boss.state).toBe("steppingBack");
        advance(world, CONFIG.bossStepBackTime + 0.02);
      }
    }

    expect(world.bossResult).toBe("Calmed");
    expect(world.phase).toBe("ended");
    // Bonus: 1000 + 300 * 3 hearts = 1900, plus 5 hits at 250*(x1,x1,x1,x1,x2) = 1500 => 3400
    expect(world.score).toBe(3400);

    advance(world, CONFIG.endDelay + 0.05);
    expect(world.finished).toBe(true);
    expect(getResult(world).stats.find((s) => s.label === "Boss")?.value).toBe("Calmed");
  });

  it("supports keyboard selection and sending", () => {
    const world = createWorld(808);
    advance(world, 1.0);
    cycleSelection(world, 1);
    expect(world.selectedId).not.toBeNull();
    const sel = world.customers.find((c) => c.id === world.selectedId);
    expect(sel).toBeDefined();
    if (!sel) return;
    expect(sendSelectedOrUrgent(world, sel.need)).toBe(true);
    expect(sel.state).toBe("walkingToDesk");
    selectCustomer(world, null);
    expect(world.selectedId).toBeNull();
  });

  it("repeats the exact same game for the same seed", () => {
    const a = simulateGoodPlayer(12345);
    const b = simulateGoodPlayer(12345);
    expect(a.score).toBe(b.score);
    expect(a.duration).toBe(b.duration);
    expect(a.world.helped).toBe(b.world.helped);
    expect(a.world.bestStreak).toBe(b.world.bestStreak);
    expect(a.world.bossResult).toBe(b.world.bossResult);
  });

  it("always ends without NaN, and the good player scores far more than the clumsy player", () => {
    const seeds = [11, 22, 33, 44, 55];
    const goodScores: number[] = [];
    const clumsyScores: number[] = [];

    for (const seed of seeds) {
      const good = simulateGoodPlayer(seed);
      const clumsy = simulateClumsyPlayer(seed);
      expect(good.world.finished).toBe(true);
      expect(clumsy.world.finished).toBe(true);
      assertNoNaN(good.world);
      assertNoNaN(clumsy.world);
      goodScores.push(good.score);
      clumsyScores.push(clumsy.score);
    }

    goodScores.sort((a, b) => a - b);
    clumsyScores.sort((a, b) => a - b);
    const goodMedian = goodScores[2] ?? 0;
    const clumsyMedian = clumsyScores[2] ?? 0;
    expect(goodMedian).toBeGreaterThan(clumsyMedian * 3);
    expect(goodMedian).toBeGreaterThan(9000);
  });
});
