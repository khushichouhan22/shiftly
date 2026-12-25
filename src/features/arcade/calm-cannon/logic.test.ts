import { describe, expect, it } from "vitest";
import {
  aimAtPoint,
  cellCenter,
  cellX,
  CONFIG,
  countBubbles,
  createWorld,
  MAX_AIM_RAD,
  MOODS,
  neighborsOf,
  pickBoardMood,
  setAim,
  shoot,
  step,
  swapBubbles,
  traceAimPath,
  unlockedMoods,
  type BubbleKind,
  type Mood,
  type World,
} from "./logic";

function advance(world: World, seconds: number, dt = 1 / 60): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    step(world, dt);
  }
}

function assertNoNaN(world: World): void {
  const nums = [
    world.elapsed,
    world.rowInterval,
    world.rowTimer,
    world.slideTimer,
    world.aimAngle,
    world.reloadTimer,
    world.cannonKick,
    world.score,
    world.streak,
    world.bestStreak,
    world.multiplier,
    world.moodsCalmed,
    world.biggestPop,
    world.sunshine,
    world.hearts,
    world.boardMoodRatio,
    world.endTimer,
  ];
  for (const n of nums) expect(Number.isFinite(n)).toBe(true);
  if (world.shot) {
    expect(Number.isFinite(world.shot.x)).toBe(true);
    expect(Number.isFinite(world.shot.y)).toBe(true);
    expect(Number.isFinite(world.shot.vx)).toBe(true);
    expect(Number.isFinite(world.shot.vy)).toBe(true);
  }
  for (const p of world.popping) {
    expect(Number.isFinite(p.x)).toBe(true);
    expect(Number.isFinite(p.y)).toBe(true);
    expect(Number.isFinite(p.delay)).toBe(true);
  }
  for (const f of world.falling) {
    expect(Number.isFinite(f.x)).toBe(true);
    expect(Number.isFinite(f.y)).toBe(true);
    expect(Number.isFinite(f.vx)).toBe(true);
    expect(Number.isFinite(f.vy)).toBe(true);
  }
}

/** Counts how many same-mood bubbles would connect at (r, c), or cluster size for sun. */
function evaluateShotValue(world: World, kind: BubbleKind, angle: number): number {
  const probe = {
    rows: world.rows,
    nextTopShifted: world.nextTopShifted,
    slideTimer: world.slideTimer,
    aimAngle: angle,
  };
  const trace = traceAimPath(probe);
  const land = trace.landingCell;
  if (!land) return -1;

  if (kind === "sun") {
    // Count occupied bubbles within Euclidean ~3.6 R (rough proxy for 2 hex cells).
    let hits = 0;
    for (let r = 0; r < world.rows.length; r++) {
      const row = world.rows[r];
      if (!row) continue;
      for (let c = 0; c < row.cells.length; c++) {
        if (!row.cells[c]) continue;
        const pos = cellCenter(world, r, c);
        const d = Math.hypot(pos.x - land.x, pos.y - land.y);
        if (d <= 4.1) hits++;
      }
    }
    return hits * 10;
  }

  // Count connected same-mood cluster adjacent to landing cell.
  const visited = new Set<string>();
  const queue: { r: number; c: number }[] = [];
  for (let r = 0; r < world.rows.length; r++) {
    const row = world.rows[r];
    if (!row) continue;
    for (let c = 0; c < row.cells.length; c++) {
      if (row.cells[c] !== kind) continue;
      const pos = cellCenter(world, r, c);
      if (Math.hypot(pos.x - land.x, pos.y - land.y) <= 2.15) {
        const k = `${r},${c}`;
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ r, c });
        }
      }
    }
  }
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (!cur) continue;
    for (const n of neighborsOf(world.rows, cur.r, cur.c)) {
      if (world.rows[n.r]?.cells[n.c] === kind) {
        const k = `${n.r},${n.c}`;
        if (!visited.has(k)) {
          visited.add(k);
          queue.push(n);
        }
      }
    }
  }
  // 2+ existing same-mood bubbles means 3+ total -> pop!
  if (queue.length >= 2) return 100 + queue.length * 10 - land.r * 0.2;
  // Otherwise prefer attaching to 1 matching bubble over a mismatch, and higher rows.
  return queue.length * 5 - land.r * 0.5;
}

/** Picks a direct line-of-sight target angle to a bubble matching `kind` (or largest cluster for sun). */
function pickHumanGoodShot(world: World): { angle: number; shouldSwap: boolean } {
  const candidates: { kind: BubbleKind; swap: boolean }[] = [];
  if (world.current) candidates.push({ kind: world.current, swap: false });
  if (world.next && world.next !== world.current) candidates.push({ kind: world.next, swap: true });

  // Scan bottom-up for the lowest reachable matching bubble (or densest target for sun).
  let bestAngle = 0;
  let bestPriority = -Infinity;
  let bestSwap = false;

  for (const cand of candidates) {
    for (let r = world.rows.length - 1; r >= 0; r--) {
      const row = world.rows[r];
      if (!row) continue;
      for (let c = 0; c < row.cells.length; c++) {
        const cellMood = row.cells[c];
        if (!cellMood) continue;
        if (cand.kind !== "sun" && cellMood !== cand.kind) continue;

        const pos = cellCenter(world, r, c);
        const angle = Math.atan2(pos.x - CONFIG.cannonX, CONFIG.cannonY - pos.y);
        if (Math.abs(angle) > MAX_AIM_RAD) continue;

        const trace = traceAimPath({
          rows: world.rows,
          nextTopShifted: world.nextTopShifted,
          slideTimer: world.slideTimer,
          aimAngle: angle,
        });
        if (!trace.landingCell) continue;

        const val = evaluateShotValue(world, cand.kind, angle) - (cand.swap ? 8 : 0);
        if (val > bestPriority) {
          bestPriority = val;
          bestAngle = angle;
          bestSwap = cand.swap;
        }
      }
      if (bestPriority >= 110) break;
    }
  }
  return { angle: bestAngle, shouldSwap: bestSwap };
}

function simulateGoodPlayer(seed: number, maxSeconds = 600): World {
  const world = createWorld(seed);
  const dt = 1 / 60;
  const maxSteps = Math.round(maxSeconds / dt);
  let waitBetweenShots = 0;

  for (let i = 0; i < maxSteps && world.phase !== "ended"; i++) {
    if (world.phase === "playing" && !world.shot && world.reloadTimer <= 0 && world.current) {
      if (waitBetweenShots <= 0) {
        const { angle, shouldSwap } = pickHumanGoodShot(world);
        if (shouldSwap) swapBubbles(world);
        setAim(world, angle + world.rng.range(-0.07, 0.07));
        shoot(world);
        waitBetweenShots = 1.6 + world.elapsed * 0.022;
      } else {
        waitBetweenShots -= dt;
      }
    }
    step(world, dt);
    if (i % 300 === 0) assertNoNaN(world);
  }
  return world;
}

function simulateClumsyPlayer(seed: number, maxSeconds = 240): World {
  const world = createWorld(seed);
  const dt = 1 / 60;
  const maxSteps = Math.round(maxSeconds / dt);
  let wait = 0.3;

  for (let i = 0; i < maxSteps && world.phase !== "ended"; i++) {
    if (world.phase === "playing" && !world.shot && world.reloadTimer <= 0 && world.current) {
      wait -= dt;
      if (wait <= 0) {
        // Aims wildly without checking for matches.
        const deg = world.rng.range(-72, 72);
        setAim(world, (deg * Math.PI) / 180);
        shoot(world);
        wait = 1.1;
      }
    }
    step(world, dt);
    if (i % 300 === 0) assertNoNaN(world);
  }
  return world;
}

describe("Calm Cannon logic", () => {
  it("matches all CONFIG constants from the brief", () => {
    expect(CONFIG.boardWidth).toBe(18);
    expect(CONFIG.wideCols).toBe(9);
    expect(CONFIG.narrowCols).toBe(8);
    expect(CONFIG.rowHeight).toBeCloseTo(1.732, 3);
    expect(CONFIG.cannonY - CONFIG.dangerY).toBeCloseTo(3.2, 5);
    expect(CONFIG.startRows).toBe(5);
    expect(CONFIG.startMoodCount).toBe(3);
    expect(CONFIG.mood4Time).toBe(25);
    expect(CONFIG.mood5Time).toBe(55);
    expect(CONFIG.rowIntervalStart).toBe(9);
    expect(CONFIG.rowIntervalFactor).toBe(0.915);
    expect(CONFIG.rowIntervalMin).toBe(0.9);
    expect(CONFIG.slideDuration).toBe(0.4);
    expect(CONFIG.shotSpeed).toBe(46);
    expect(CONFIG.touchDist).toBe(1.72);
    expect(CONFIG.maxAimDeg).toBe(78);
    expect(CONFIG.reloadDuration).toBe(0.12);
    expect(CONFIG.popInterval).toBe(0.035);
    expect(CONFIG.sunshineGoal).toBe(30);
    expect(CONFIG.maxHearts).toBe(3);
    expect(CONFIG.deepBreathRows).toBe(5);
    expect(CONFIG.allCalmBonus).toBe(500);
    expect(CONFIG.allCalmNewRows).toBe(4);
  });

  it("initializes 5 rows of alternating 9 and 8 bubbles with 3 moods and preserved row shift", () => {
    const world = createWorld(42);
    expect(world.rows).toHaveLength(5);
    expect(world.rows.map((r) => r.cells.length)).toEqual([9, 8, 9, 8, 9]);
    expect(world.rows.map((r) => r.shifted)).toEqual([false, true, false, true, false]);
    expect(cellX(false, 0)).toBe(1);
    expect(cellX(true, 0)).toBe(2);

    const seen = new Set<Mood>();
    for (const r of world.rows) {
      for (const c of r.cells) {
        if (c) seen.add(c);
      }
    }
    expect(seen.size).toBeLessThanOrEqual(3);
    expect(world.hearts).toBe(3);
    expect(world.current).not.toBeNull();
  });

  it("unlocks the 4th mood after 25 s and the 5th after 55 s", () => {
    expect(unlockedMoods(0)).toHaveLength(3);
    expect(unlockedMoods(24.9)).toHaveLength(3);
    expect(unlockedMoods(25)).toHaveLength(4);
    expect(unlockedMoods(54.9)).toHaveLength(4);
    expect(unlockedMoods(55)).toEqual(MOODS);
  });

  it("pushes a new row after 9 s, each one 8.5% sooner down to 0.9 s, preserving old rows' shifts and sliding in 0.4 s", () => {
    const world = createWorld(7);
    const oldRow0 = world.rows[0];
    expect(oldRow0).toBeDefined();
    const oldShift0 = oldRow0?.shifted;

    advance(world, 9.01);
    expect(world.rows[1]).toBe(oldRow0);
    expect(world.rows[1]?.shifted).toBe(oldShift0);
    expect(world.rows[0]?.shifted).toBe(!oldShift0);
    expect(world.slideTimer).toBeGreaterThan(0);
    expect(world.slideTimer).toBeLessThanOrEqual(0.4);
    expect(world.rowInterval).toBeCloseTo(9 * 0.915, 5);

    advance(world, 0.45);
    expect(world.slideTimer).toBe(0);

    // Keep stepping until interval clamps at 0.9 s.
    for (let k = 0; k < 25; k++) {
      advance(world, world.rowTimer + 0.02);
      // Clear bottom rows if needed so test keeps running without ending
      if (world.phase !== "playing") break;
    }
    expect(world.rowInterval).toBeGreaterThanOrEqual(0.9);

    // Verify direct floor behavior
    const w2 = createWorld(99);
    w2.rowInterval = 0.92;
    w2.rowTimer = 0.01;
    advance(w2, 0.02);
    expect(w2.rowInterval).toBe(0.9);
    w2.rowTimer = 0.01;
    advance(w2, 0.02);
    expect(w2.rowInterval).toBe(0.9);
  });

  it("clamps aim to 78 degrees, shoots at 46 R/s, bounces off walls, and reloads in 0.12 s", () => {
    const world = createWorld(10);
    setAim(world, Math.PI / 2);
    expect(world.aimAngle).toBeCloseTo(MAX_AIM_RAD, 5);
    aimAtPoint(world, 18, CONFIG.cannonY + 5);
    expect(world.aimAngle).toBeCloseTo(MAX_AIM_RAD, 5);

    setAim(world, (60 * Math.PI) / 180);
    expect(shoot(world)).toBe(true);
    expect(shoot(world)).toBe(false); // only one bubble in air at a time
    expect(world.shot).not.toBeNull();
    const speed = world.shot ? Math.hypot(world.shot.vx, world.shot.vy) : 0;
    expect(speed).toBeCloseTo(46, 5);

    // Step until wall bounce occurs
    let bounced = false;
    for (let i = 0; i < 60; i++) {
      step(world, 1 / 60);
      if (world.events.some((e) => e.type === "bounce")) bounced = true;
      if (!world.shot) break;
    }
    expect(bounced).toBe(true);
  });

  it("pops 3+ matching bubbles 0.035 s apart, drops floating clusters, and scores with multiplier", () => {
    const world = createWorld(1);
    world.rows = [
      { shifted: false, cells: ["angry", "angry", "sad", "sad", "sad", "confused", "confused", "confused", "angry"] },
      { shifted: true, cells: ["angry", null, null, null, null, null, null, null] },
      { shifted: false, cells: ["sad", null, null, null, null, null, null, null, null] },
      { shifted: true, cells: ["sad", null, null, null, null, null, null, null] },
    ];
    // (1,0) angry hangs onto (0,0) and (0,1).
    // (2,0) sad hangs onto (1,0), and (3,0) sad hangs onto (2,0).
    // Shoot angry into (1,1) to join (0,0), (0,1), (1,0) -> 4 angry pop!
    // Wait: make (0,2) angry too? No, let's put angry at (0,2) instead of sad so 5 angry pop!
    if (world.rows[0]) world.rows[0].cells[2] = "angry";
    // Now (0,0), (0,1), (0,2), (1,0) + shot at (1,1) = 5 angry pop!
    // Wait: (0,2) was supporting nothing else; (2,0) and (3,0) sad lose (1,0) -> 2 fall!
    world.current = "angry";
    world.next = "confused";
    world.rowTimer = 100;
    const pos11 = cellCenter(world, 1, 1);
    aimAtPoint(world, pos11.x, pos11.y);
    shoot(world);

    advance(world, 2.5);
    // 5 popped: first 3 = 30, next 2 = 40 -> 70; 2 fallen = 60 -> 130 * 1 = 130.
    expect(world.score).toBe(130);
    expect(world.moodsCalmed).toBe(7);
    expect(world.streak).toBe(1);
    expect(world.multiplier).toBe(1);

    // Next consecutive pop bumps streak to 2 -> multiplier 2!
    world.current = "confused";
    const posTarget = cellCenter(world, 1, 5);
    aimAtPoint(world, posTarget.x, posTarget.y);
    shoot(world);
    advance(world, 1.5);
    expect(world.streak).toBe(2);
    expect(world.multiplier).toBe(2);
  });

  it("caps multiplier at 5 and resets streak on a non-popping shot", () => {
    const world = createWorld(2);
    world.rows = [{ shifted: false, cells: ["angry", "angry", "sad", "sad", "confused", "confused", "angry", "angry", "sad"] }];
    world.streak = 9;
    world.multiplier = 5;
    // Shoot confused into angry side where it won't match 3
    world.current = "confused";
    world.rowTimer = 100;
    const pos = cellCenter(world, 0, 0);
    aimAtPoint(world, pos.x, pos.y + 1.5);
    shoot(world);
    advance(world, 1.0);
    expect(world.streak).toBe(0);
    expect(world.multiplier).toBe(1);
  });

  it("fills sunshine to 30, loads a golden sun next, and clears bubbles within 2 cells", () => {
    const world = createWorld(3);
    world.rows = [
      { shifted: false, cells: ["angry", "sad", "confused", "angry", "angry", "angry", "angry", "sad", "confused"] },
      { shifted: true, cells: ["sad", "confused", "angry", "sad", null, null, "sad", "confused"] },
    ];
    world.sunshine = 29;
    world.current = "angry";
    world.rowTimer = 100;
    const target = cellCenter(world, 1, 4);
    aimAtPoint(world, target.x, target.y);
    shoot(world);
    advance(world, 0.8);

    // Sun should be ready and loaded as current, and excess pops start refilling the meter!
    expect(world.current).toBe("sun");
    expect(world.sunshine).toBeLessThan(30);
    expect(world.sunshine).toBe(5);

    const before = countBubbles(world);
    const leftCluster = cellCenter(world, 1, 1);
    aimAtPoint(world, leftCluster.x, leftCluster.y);
    shoot(world);
    advance(world, 1.2);
    expect(countBubbles(world)).toBeLessThan(before - 3);
  });

  it("swaps current and next bubbles", () => {
    const world = createWorld(5);
    world.current = "angry";
    world.next = "sad";
    expect(swapBubbles(world)).toBe(true);
    expect(world.current).toBe("sad");
    expect(world.next).toBe("angry");
  });

  it("only picks next moods that exist on the board", () => {
    const world = createWorld(6);
    world.rows = [{ shifted: false, cells: ["confused", null, null, null, null, null, null, null, null] }];
    for (let i = 0; i < 15; i++) {
      expect(pickBoardMood(world)).toBe("confused");
    }
  });

  it("awards +500 All calm and slides in 4 new rows when the board is cleared", () => {
    const world = createWorld(8);
    world.rows = [{ shifted: false, cells: ["angry", "angry", null, null, null, null, null, null, null] }];
    world.current = "angry";
    world.rowTimer = 100;
    const p = cellCenter(world, 0, 2);
    aimAtPoint(world, p.x, p.y);
    shoot(world);
    advance(world, 0.8);

    expect(world.events.some((e) => e.type === "allCalm")).toBe(true);
    expect(world.score).toBeGreaterThanOrEqual(530);
    expect(world.rows).toHaveLength(4);
  });

  it("loses 1 heart and clears lowest 5 rows on danger breach, and ends game at 0 hearts", () => {
    const world = createWorld(12);
    // Build 12 rows (row index 11 crosses dangerY = 19.5)
    world.rows = Array.from({ length: 12 }, (_, r) => ({
      shifted: r % 2 === 1,
      cells: new Array(r % 2 === 1 ? 8 : 9).fill("angry") as Mood[],
    }));
    world.rowTimer = 2;
    step(world, 1 / 60);

    expect(world.hearts).toBe(2);
    expect(world.rows.length).toBe(7); // 12 - 5 lowest rows cleared
    expect(world.rowTimer).toBe(world.rowInterval); // row timer restarted

    // Lose remaining 2 hearts
    for (let h = 0; h < 2; h++) {
      world.rows = Array.from({ length: 12 }, (_, r) => ({
        shifted: r % 2 === 1,
        cells: new Array(r % 2 === 1 ? 8 : 9).fill("sad") as Mood[],
      }));
      step(world, 1 / 60);
    }
    expect(world.hearts).toBe(0);
    expect(world.phase).toBe("ending");
    advance(world, 1.3);
    expect(world.phase).toBe("ended");
  });

  it("produces the exact same game for the same seed", () => {
    const a = simulateGoodPlayer(12345, 25);
    const b = simulateGoodPlayer(12345, 25);
    expect(a.score).toBe(b.score);
    expect(a.moodsCalmed).toBe(b.moodsCalmed);
    expect(a.bestStreak).toBe(b.bestStreak);
    expect(a.biggestPop).toBe(b.biggestPop);
    expect(a.hearts).toBe(b.hearts);
  });

  it("good simulated player beats clumsy simulated player decisively and games always end cleanly without NaN", () => {
    const seeds = [101, 202, 303, 404, 505];
    const goodResults = seeds.map((s) => simulateGoodPlayer(s, 600));
    const clumsyResults = seeds.map((s) => simulateClumsyPlayer(s, 600));

    for (const w of [...goodResults, ...clumsyResults]) {
      assertNoNaN(w);
      expect(w.phase).toBe("ended");
    }

    const median = (arr: number[]) => {
      const s = [...arr].sort((a, b) => a - b);
      return s[Math.floor(s.length / 2)] ?? 0;
    };
    const goodMedian = median(goodResults.map((w) => w.score));
    const clumsyMedian = median(clumsyResults.map((w) => w.score));
    expect(goodMedian).toBeGreaterThan(clumsyMedian * 3 + 500);
  });
});
