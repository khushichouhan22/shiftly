import { createRng, type Rng } from "../shell/rng";

export const MOODS = ["angry", "sad", "confused", "impatient", "grumpy"] as const;
export type Mood = (typeof MOODS)[number];
export type BubbleKind = Mood | "sun";

/** All rules and tuned numbers for Calm Cannon (1 unit = R, one bubble radius). */
export const CONFIG = {
  boardWidth: 18,
  wideCols: 9,
  narrowCols: 8,
  rowHeight: 1.732,
  /** 11 rows (indices 0..10) fit cleanly above the danger line. */
  safeRows: 11,
  dangerY: 1 + 10 * 1.732 + 1 + 0.18, // 19.5 R
  cannonOffsetBelowDanger: 3.2,
  cannonX: 9,
  cannonY: 1 + 10 * 1.732 + 1 + 0.18 + 3.2, // 22.7 R
  startRows: 5,
  startMoodCount: 3,
  mood4Time: 25,
  mood5Time: 55,
  rowIntervalStart: 9,
  /** Every new row comes this much sooner than the last, so even a great player is caught in the end. */
  rowIntervalFactor: 0.915,
  rowIntervalMin: 0.9,
  slideDuration: 0.4,
  shotSpeed: 46,
  touchDist: 1.72,
  maxAimDeg: 78,
  reloadDuration: 0.12,
  popInterval: 0.035,
  popHappyWait: 0.06,
  sunshineGoal: 30,
  sunBlastCells: 2,
  maxHearts: 3,
  deepBreathRows: 5,
  allCalmBonus: 500,
  allCalmNewRows: 4,
  endDelay: 1.2,
  gravity: 46,
  keyAimSpeedDeg: 70,
  keyFineAimTime: 0.15,
  keyFineAimFactor: 0.32,
} as const;

export const MAX_AIM_RAD = (CONFIG.maxAimDeg * Math.PI) / 180;

export interface GridRow {
  readonly shifted: boolean;
  readonly cells: (Mood | null)[];
}

export interface ShotBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: BubbleKind;
}

export interface PoppingBubble {
  x: number;
  y: number;
  mood: Mood;
  delay: number;
  points: number;
  pitchStep: number;
}

export interface FallingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mood: Mood;
  wait: number;
  bounced: boolean;
  bounceAge: number;
  points: number;
}

export interface FloatingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mood: Mood;
  age: number;
  duration: number;
}

export interface WobbleEntry {
  r: number;
  c: number;
  dx: number;
  dy: number;
  age: number;
  duration: number;
}

export type GameEvent =
  | { readonly type: "shoot"; readonly kind: BubbleKind; readonly x: number; readonly y: number; readonly angle: number }
  | { readonly type: "bounce"; readonly x: number; readonly y: number }
  | { readonly type: "stick"; readonly x: number; readonly y: number; readonly mood: Mood }
  | { readonly type: "sunBurst"; readonly x: number; readonly y: number; readonly count: number }
  | { readonly type: "pop"; readonly x: number; readonly y: number; readonly mood: Mood; readonly points: number; readonly pitchStep: number }
  | { readonly type: "fallBounce"; readonly x: number; readonly y: number; readonly mood: Mood }
  | { readonly type: "fallPop"; readonly x: number; readonly y: number; readonly mood: Mood; readonly points: number }
  | { readonly type: "cleared"; readonly x: number; readonly y: number; readonly points: number }
  | { readonly type: "bigChain"; readonly count: number; readonly x: number; readonly y: number }
  | { readonly type: "swap" }
  | { readonly type: "newRow" }
  | { readonly type: "sunReady" }
  | { readonly type: "hurt"; readonly hearts: number }
  | { readonly type: "allCalm"; readonly x: number; readonly y: number; readonly points: number }
  | { readonly type: "gameOver" };

export interface World {
  readonly rng: Rng;
  rows: GridRow[];
  nextTopShifted: boolean;
  elapsed: number;
  rowInterval: number;
  rowTimer: number;
  slideTimer: number;
  aimAngle: number; // radians, 0 = straight up, positive = right
  current: BubbleKind | null;
  next: BubbleKind;
  shot: ShotBubble | null;
  reloadTimer: number;
  cannonKick: number; // 0..1 visual recoil
  popping: PoppingBubble[];
  falling: FallingBubble[];
  floating: FloatingBubble[];
  wobbles: WobbleEntry[];
  score: number;
  streak: number;
  bestStreak: number;
  multiplier: number;
  moodsCalmed: number;
  biggestPop: number;
  sunshine: number;
  sunPending: boolean;
  hearts: number;
  dangerClose: boolean;
  boardMoodRatio: number; // 0 (empty) .. 1 (full/critical)
  buddyMood: "idle" | "cheer" | "nervous";
  buddyTimer: number;
  phase: "playing" | "ending" | "ended";
  endTimer: number;
  events: GameEvent[];
}

export interface AimTrace {
  readonly points: readonly { readonly x: number; readonly y: number }[];
  readonly landingCell: { readonly r: number; readonly c: number; readonly x: number; readonly y: number } | null;
}

export function colsForShift(shifted: boolean): number {
  return shifted ? CONFIG.narrowCols : CONFIG.wideCols;
}

export function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

/** Current vertical slide offset (in R) for smooth 0.4 s row push-down. */
export function gridSlideOffsetY(world: Pick<World, "slideTimer">): number {
  if (world.slideTimer <= 0) return 0;
  const t = 1 - world.slideTimer / CONFIG.slideDuration;
  return -(1 - easeOutCubic(t)) * CONFIG.rowHeight;
}

export function cellX(shifted: boolean, c: number): number {
  return (shifted ? 2 : 1) + c * 2;
}

export function cellY(r: number, slideOffsetY = 0): number {
  return 1 + r * CONFIG.rowHeight + slideOffsetY;
}

export function cellCenter(world: Pick<World, "rows" | "nextTopShifted" | "slideTimer">, r: number, c: number): { x: number; y: number } {
  const row = world.rows[r];
  const shifted = row ? row.shifted : predictShift(world.rows, world.nextTopShifted, r);
  return {
    x: cellX(shifted, c),
    y: cellY(r, gridSlideOffsetY(world)),
  };
}

function predictShift(rows: readonly GridRow[], nextTopShifted: boolean, r: number): boolean {
  const last = rows[rows.length - 1];
  if (!last) {
    const base = !nextTopShifted;
    return r % 2 === 0 ? base : !base;
  }
  const diff = r - (rows.length - 1);
  return diff % 2 === 0 ? last.shifted : !last.shifted;
}

export function unlockedMoods(elapsed: number): readonly Mood[] {
  if (elapsed >= CONFIG.mood5Time) return MOODS;
  if (elapsed >= CONFIG.mood4Time) return MOODS.slice(0, 4);
  return MOODS.slice(0, CONFIG.startMoodCount);
}

function makeGroupedRow(rng: Rng, shifted: boolean, pool: readonly Mood[], rowBelow?: GridRow): GridRow {
  const cols = colsForShift(shifted);
  const cells: (Mood | null)[] = new Array(cols).fill(null);
  let runLen = 0;
  let prevMood: Mood | null = null;

  for (let c = 0; c < cols; c++) {
    // Prefer continuing a small group (2-3) or matching a neighbor below so matches appear naturally.
    const canContinue = prevMood !== null && runLen < 3 && rng.chance(0.55);
    if (canContinue && prevMood) {
      cells[c] = prevMood;
      runLen++;
      continue;
    }

    const belowCandidates: Mood[] = [];
    if (rowBelow) {
      const x = cellX(shifted, c);
      for (let bc = 0; bc < rowBelow.cells.length; bc++) {
        const bm = rowBelow.cells[bc];
        if (bm && Math.abs(cellX(rowBelow.shifted, bc) - x) <= 1.1) {
          belowCandidates.push(bm);
        }
      }
    }

    let chosen: Mood;
    if (belowCandidates.length > 0 && rng.chance(0.45)) {
      chosen = rng.pick(belowCandidates);
    } else {
      chosen = rng.pick(pool);
    }
    cells[c] = chosen;
    runLen = chosen === prevMood ? runLen + 1 : 1;
    prevMood = chosen;
  }

  return { shifted, cells };
}

function ensureRow(world: World, r: number): GridRow {
  while (world.rows.length <= r) {
    const shifted = predictShift(world.rows, world.nextTopShifted, world.rows.length);
    world.rows.push({ shifted, cells: new Array(colsForShift(shifted)).fill(null) });
  }
  return world.rows[r] ?? { shifted: false, cells: [] };
}

function trimEmptyBottomRows(world: World): void {
  while (world.rows.length > 0) {
    const last = world.rows[world.rows.length - 1];
    if (!last || last.cells.some((c) => c !== null)) break;
    world.rows.pop();
  }
}

export function countBubbles(world: Pick<World, "rows">): number {
  let n = 0;
  for (const row of world.rows) {
    for (const c of row.cells) if (c !== null) n++;
  }
  return n;
}

export function neighborsOf(rows: readonly GridRow[], r: number, c: number): { r: number; c: number }[] {
  const row = rows[r];
  if (!row) return [];
  const out: { r: number; c: number }[] = [];
  if (c > 0) out.push({ r, c: c - 1 });
  if (c + 1 < row.cells.length) out.push({ r, c: c + 1 });

  const x = cellX(row.shifted, c);
  for (const nr of [r - 1, r + 1]) {
    const nrow = rows[nr];
    if (!nrow) continue;
    for (let nc = 0; nc < nrow.cells.length; nc++) {
      if (Math.abs(cellX(nrow.shifted, nc) - x) <= 1.1) {
        out.push({ r: nr, c: nc });
      }
    }
  }
  return out;
}

function keyOf(r: number, c: number): number {
  return r * 32 + c;
}

/** Moods currently on the board, favouring ones adjacent to empty spaces reachable from below. */
export function pickBoardMood(world: World): Mood {
  const onBoard = new Map<Mood, number>();
  for (const row of world.rows) {
    for (const cell of row.cells) {
      if (cell) onBoard.set(cell, (onBoard.get(cell) ?? 0) + 1);
    }
  }
  if (onBoard.size === 0) {
    return world.rng.pick(unlockedMoods(world.elapsed));
  }

  // BFS through empty cells starting from an extra empty row below the bottom of the grid.
  const searchRows = world.rows.length + 1;
  const tempRows: GridRow[] = [...world.rows];
  tempRows.push({
    shifted: predictShift(world.rows, world.nextTopShifted, world.rows.length),
    cells: new Array(colsForShift(predictShift(world.rows, world.nextTopShifted, world.rows.length))).fill(null),
  });

  const visited = new Set<number>();
  const queue: { r: number; c: number }[] = [];
  const startR = searchRows - 1;
  const startRow = tempRows[startR];
  if (startRow) {
    for (let c = 0; c < startRow.cells.length; c++) {
      visited.add(keyOf(startR, c));
      queue.push({ r: startR, c });
    }
  }

  const reachableMoods = new Set<Mood>();
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (!cur) continue;
    for (const n of neighborsOf(tempRows, cur.r, cur.c)) {
      const k = keyOf(n.r, n.c);
      const cell = tempRows[n.r]?.cells[n.c] ?? null;
      if (cell !== null) {
        reachableMoods.add(cell);
      } else if (!visited.has(k)) {
        visited.add(k);
        queue.push(n);
      }
    }
  }

  const weights: { mood: Mood; weight: number }[] = [];
  let total = 0;
  for (const mood of onBoard.keys()) {
    const w = reachableMoods.has(mood) ? 2.4 : 1.0;
    weights.push({ mood, weight: w });
    total += w;
  }

  let pick = world.rng.range(0, total);
  for (const entry of weights) {
    pick -= entry.weight;
    if (pick <= 0) return entry.mood;
  }
  return weights[weights.length - 1]?.mood ?? MOODS[0];
}

function refreshPendingChoices(world: World): void {
  const present = new Set<Mood>();
  for (const row of world.rows) {
    for (const c of row.cells) if (c) present.add(c);
  }
  if (present.size === 0) return;
  if (world.current && world.current !== "sun" && !present.has(world.current)) {
    world.current = pickBoardMood(world);
  }
  if (world.next !== "sun" && !present.has(world.next)) {
    world.next = pickBoardMood(world);
  }
}

function updateBoardMetrics(world: World): void {
  let maxRow = -1;
  let lowestBottom = 0;
  const slideOffset = gridSlideOffsetY(world);
  for (let r = 0; r < world.rows.length; r++) {
    const row = world.rows[r];
    if (row && row.cells.some((c) => c !== null)) {
      maxRow = r;
      lowestBottom = cellY(r, slideOffset) + 1;
    }
  }
  world.dangerClose = maxRow >= 0 && CONFIG.dangerY - lowestBottom <= 2 * CONFIG.rowHeight;
  world.boardMoodRatio = maxRow < 0 ? 0 : Math.min(1, (maxRow + 1) / CONFIG.safeRows);
}

export function createWorld(seed: number): World {
  const rng = createRng(seed);
  const pool = MOODS.slice(0, CONFIG.startMoodCount);
  const rows: GridRow[] = [];
  for (let r = 0; r < CONFIG.startRows; r++) {
    rows.push(makeGroupedRow(rng, r % 2 === 1, pool));
  }

  const world: World = {
    rng,
    rows,
    nextTopShifted: true, // row 0 is unshifted (false), so next inserted top row will be shifted (true)
    elapsed: 0,
    rowInterval: CONFIG.rowIntervalStart,
    rowTimer: CONFIG.rowIntervalStart,
    slideTimer: 0,
    aimAngle: 0,
    current: null,
    next: pool[0] ?? MOODS[0],
    shot: null,
    reloadTimer: 0,
    cannonKick: 0,
    popping: [],
    falling: [],
    floating: [],
    wobbles: [],
    score: 0,
    streak: 0,
    bestStreak: 0,
    multiplier: 1,
    moodsCalmed: 0,
    biggestPop: 0,
    sunshine: 0,
    sunPending: false,
    hearts: CONFIG.maxHearts,
    dangerClose: false,
    boardMoodRatio: CONFIG.startRows / CONFIG.safeRows,
    buddyMood: "idle",
    buddyTimer: 0,
    phase: "playing",
    endTimer: 0,
    events: [],
  };

  world.current = pickBoardMood(world);
  world.next = pickBoardMood(world);
  updateBoardMetrics(world);
  return world;
}

export function clampAim(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  return Math.max(-MAX_AIM_RAD, Math.min(MAX_AIM_RAD, angle));
}

export function setAim(world: World, angle: number): void {
  if (world.phase !== "playing") return;
  world.aimAngle = clampAim(angle);
}

export function aimAtPoint(world: World, xR: number, yR: number): void {
  if (world.phase !== "playing") return;
  const dx = xR - CONFIG.cannonX;
  const dy = CONFIG.cannonY - yR;
  if (dy <= 0.05) {
    world.aimAngle = dx >= 0 ? MAX_AIM_RAD : -MAX_AIM_RAD;
    return;
  }
  world.aimAngle = clampAim(Math.atan2(dx, dy));
}

export function swapBubbles(world: World): boolean {
  if (world.phase !== "playing") return false;
  if (world.shot || !world.current) return false;
  const tmp = world.current;
  world.current = world.next;
  world.next = tmp;
  world.events.push({ type: "swap" });
  return true;
}

export function shoot(world: World): boolean {
  if (world.phase !== "playing") return false;
  if (world.shot || world.reloadTimer > 0 || !world.current) return false;

  const angle = clampAim(world.aimAngle);
  const kind = world.current;
  world.current = null;
  world.shot = {
    x: CONFIG.cannonX,
    y: CONFIG.cannonY,
    vx: Math.sin(angle) * CONFIG.shotSpeed,
    vy: -Math.cos(angle) * CONFIG.shotSpeed,
    kind,
  };
  world.cannonKick = 1;
  world.events.push({ type: "shoot", kind, x: CONFIG.cannonX, y: CONFIG.cannonY, angle });
  return true;
}

function findNearestFreeCell(world: World, hitX: number, hitY: number): { r: number; c: number } {
  const slideOffset = gridSlideOffsetY(world);
  const maxCheckRow = world.rows.length;
  let bestR = 0;
  let bestC = 0;
  let bestDist2 = Infinity;

  for (let r = 0; r <= maxCheckRow; r++) {
    const existingRow = world.rows[r];
    const shifted = existingRow ? existingRow.shifted : predictShift(world.rows, world.nextTopShifted, r);
    const cols = colsForShift(shifted);
    const cy = cellY(r, slideOffset);
    for (let c = 0; c < cols; c++) {
      const occupied = world.rows[r]?.cells[c] !== null && world.rows[r]?.cells[c] !== undefined;
      if (occupied) continue;

      // Cell must be in row 0 or adjacent to an existing bubble.
      let anchored = r === 0;
      if (!anchored) {
        const x = cellX(shifted, c);
        for (const dr of [-1, 0, 1]) {
          const nr = r + dr;
          const nrow = world.rows[nr];
          if (!nrow) continue;
          const maxDx = dr === 0 ? 2.1 : 1.1;
          for (let nc = 0; nc < nrow.cells.length; nc++) {
            if (nrow.cells[nc] !== null && Math.abs(cellX(nrow.shifted, nc) - x) <= maxDx) {
              anchored = true;
              break;
            }
          }
          if (anchored) break;
        }
      }
      if (!anchored) continue;

      const cx = cellX(shifted, c);
      const dx = cx - hitX;
      const dy = cy - hitY;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist2) {
        bestDist2 = d2;
        bestR = r;
        bestC = c;
      }
    }
  }

  return { r: bestR, c: bestC };
}

/**
 * Traces the shot path using the exact same collision geometry and step size as live physics.
 * Stops after one wall bounce if it hasn't hit yet, or at the first impact.
 */
export function traceAimPath(world: Pick<World, "rows" | "nextTopShifted" | "slideTimer" | "aimAngle">): AimTrace {
  const angle = clampAim(world.aimAngle);
  let x = CONFIG.cannonX;
  let y = CONFIG.cannonY;
  let vx = Math.sin(angle) * CONFIG.shotSpeed;
  const vy = -Math.cos(angle) * CONFIG.shotSpeed;
  const slideOffset = gridSlideOffsetY(world);
  const ceilingY = cellY(0, slideOffset);
  const touchDist2 = CONFIG.touchDist * CONFIG.touchDist;

  const points: { x: number; y: number }[] = [{ x, y }];
  let bounces = 0;
  const subStep = 0.18;
  const stepDt = subStep / CONFIG.shotSpeed;
  const maxSteps = 400;

  for (let i = 0; i < maxSteps; i++) {
    x += vx * stepDt;
    y += vy * stepDt;

    if (x < 1) {
      x = 2 - x;
      vx = Math.abs(vx);
      points.push({ x: 1, y });
      bounces++;
      if (bounces > 1) {
        return { points, landingCell: null };
      }
    } else if (x > CONFIG.boardWidth - 1) {
      x = 2 * (CONFIG.boardWidth - 1) - x;
      vx = -Math.abs(vx);
      points.push({ x: CONFIG.boardWidth - 1, y });
      bounces++;
      if (bounces > 1) {
        return { points, landingCell: null };
      }
    }

    let hit = y <= ceilingY;
    if (!hit) {
      for (let r = 0; r < world.rows.length; r++) {
        const row = world.rows[r];
        if (!row) continue;
        const by = cellY(r, slideOffset);
        if (Math.abs(by - y) > CONFIG.touchDist + 0.1) continue;
        for (let c = 0; c < row.cells.length; c++) {
          if (row.cells[c] === null) continue;
          const bx = cellX(row.shifted, c);
          const dx = x - bx;
          const dy = y - by;
          if (dx * dx + dy * dy <= touchDist2) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
    }

    if (hit) {
      points.push({ x, y });
      const cell = findNearestFreeCell(world as World, x, y);
      const pos = cellCenter(world, cell.r, cell.c);
      return { points, landingCell: { r: cell.r, c: cell.c, x: pos.x, y: pos.y } };
    }
  }

  points.push({ x, y });
  return { points, landingCell: null };
}

function addSunshine(world: World, amount: number): void {
  world.sunshine += amount;
  if (world.sunshine >= CONFIG.sunshineGoal) {
    world.sunshine = 0;
    world.sunPending = true;
    world.events.push({ type: "sunReady" });
  }
}

function collectSameMoodCluster(rows: readonly GridRow[], startR: number, startC: number, mood: Mood): { r: number; c: number }[] {
  const visited = new Set<number>([keyOf(startR, startC)]);
  const queue: { r: number; c: number }[] = [{ r: startR, c: startC }];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (!cur) continue;
    for (const n of neighborsOf(rows, cur.r, cur.c)) {
      const k = keyOf(n.r, n.c);
      if (visited.has(k)) continue;
      if (rows[n.r]?.cells[n.c] === mood) {
        visited.add(k);
        queue.push(n);
      }
    }
  }
  return queue;
}

function collectSunBlastCells(world: World, originR: number, originC: number): { r: number; c: number }[] {
  // Temporarily ensure grid covers originR so neighbor traversal works cleanly.
  ensureRow(world, originR);
  const visited = new Set<number>([keyOf(originR, originC)]);
  const queue: { r: number; c: number; dist: number }[] = [{ r: originR, c: originC, dist: 0 }];
  const hits: { r: number; c: number }[] = [];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    if (!cur) continue;
    const cell = world.rows[cur.r]?.cells[cur.c];
    if (cell) hits.push({ r: cur.r, c: cur.c });
    if (cur.dist >= CONFIG.sunBlastCells) continue;
    for (const n of neighborsOf(world.rows, cur.r, cur.c)) {
      const k = keyOf(n.r, n.c);
      if (visited.has(k)) continue;
      visited.add(k);
      queue.push({ r: n.r, c: n.c, dist: cur.dist + 1 });
    }
  }
  return hits;
}

function detachFloatingBubbles(world: World): { r: number; c: number; mood: Mood }[] {
  const connected = new Set<number>();
  const queue: { r: number; c: number }[] = [];
  const row0 = world.rows[0];
  if (row0) {
    for (let c = 0; c < row0.cells.length; c++) {
      if (row0.cells[c] !== null) {
        connected.add(keyOf(0, c));
        queue.push({ r: 0, c });
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (!cur) continue;
    for (const n of neighborsOf(world.rows, cur.r, cur.c)) {
      const k = keyOf(n.r, n.c);
      if (connected.has(k)) continue;
      if (world.rows[n.r]?.cells[n.c] != null) {
        connected.add(k);
        queue.push(n);
      }
    }
  }

  const detached: { r: number; c: number; mood: Mood }[] = [];
  for (let r = 0; r < world.rows.length; r++) {
    const row = world.rows[r];
    if (!row) continue;
    for (let c = 0; c < row.cells.length; c++) {
      const mood = row.cells[c];
      if (mood && !connected.has(keyOf(r, c))) {
        row.cells[c] = null;
        detached.push({ r, c, mood });
      }
    }
  }
  return detached;
}

function handleShotLanding(world: World, hitX: number, hitY: number, kind: BubbleKind): void {
  const { r: landR, c: landC } = findNearestFreeCell(world, hitX, hitY);
  const row = ensureRow(world, landR);
  const landPos = cellCenter(world, landR, landC);

  let toPop: { r: number; c: number; mood: Mood }[] = [];
  if (kind === "sun") {
    const targets = collectSunBlastCells(world, landR, landC);
    toPop = targets.flatMap((t) => {
      const m = world.rows[t.r]?.cells[t.c];
      return m ? [{ r: t.r, c: t.c, mood: m }] : [];
    });
    world.events.push({ type: "sunBurst", x: landPos.x, y: landPos.y, count: toPop.length });
  } else {
    row.cells[landC] = kind;
    const cluster = collectSameMoodCluster(world.rows, landR, landC, kind);
    if (cluster.length >= 3) {
      toPop = cluster.map((t) => ({ r: t.r, c: t.c, mood: kind }));
    }
  }

  if (toPop.length > 0) {
    // Sort outward from the impact cell so pops cascade 0.035 s apart.
    toPop.sort((a, b) => {
      const pa = cellCenter(world, a.r, a.c);
      const pb = cellCenter(world, b.r, b.c);
      const da = (pa.x - landPos.x) ** 2 + (pa.y - landPos.y) ** 2;
      const db = (pb.x - landPos.x) ** 2 + (pb.y - landPos.y) ** 2;
      return da - db;
    });

    for (const item of toPop) {
      const targetRow = world.rows[item.r];
      if (targetRow) targetRow.cells[item.c] = null;
    }

    world.streak += 1;
    world.bestStreak = Math.max(world.bestStreak, world.streak);
    world.multiplier = Math.min(5, 1 + Math.floor(world.streak / 2));

    let lastPopDelay: number = CONFIG.popHappyWait;
    let points = 0;
    for (let i = 0; i < toPop.length; i++) {
      const item = toPop[i];
      if (!item) continue;
      const pos = cellCenter(world, item.r, item.c);
      const delay = CONFIG.popHappyWait + i * CONFIG.popInterval;
      lastPopDelay = delay;
      const basePts = i < 3 ? 10 : 20;
      points += basePts * world.multiplier;
      world.popping.push({
        x: pos.x,
        y: pos.y,
        mood: item.mood,
        delay,
        points: basePts * world.multiplier,
        pitchStep: Math.min(12, i + Math.max(0, world.streak - 1)),
      });
    }

    world.events.push({ type: "cleared", x: landPos.x, y: landPos.y, points });

    const fallen = detachFloatingBubbles(world);
    for (const f of fallen) {
      const pos = cellCenter(world, f.r, f.c);
      world.falling.push({
        x: pos.x,
        y: pos.y,
        vx: world.rng.range(-2.6, 2.6),
        vy: 0,
        mood: f.mood,
        wait: lastPopDelay + 0.03,
        bounced: false,
        bounceAge: 0,
        points: 30 * world.multiplier,
      });
    }

    const totalCleared = toPop.length + fallen.length;
    world.biggestPop = Math.max(world.biggestPop, totalCleared);
    if (totalCleared >= 6) {
      world.buddyMood = "cheer";
      world.buddyTimer = 1.4;
      world.events.push({ type: "bigChain", count: totalCleared, x: landPos.x, y: landPos.y });
    }
  } else {
    world.streak = 0;
    world.multiplier = 1;
    if (kind !== "sun") {
      world.events.push({ type: "stick", x: landPos.x, y: landPos.y, mood: kind });
      for (const n of neighborsOf(world.rows, landR, landC)) {
        if (world.rows[n.r]?.cells[n.c] !== null) {
          const np = cellCenter(world, n.r, n.c);
          const dx = np.x - landPos.x;
          const dy = np.y - landPos.y;
          const len = Math.hypot(dx, dy) || 1;
          world.wobbles.push({
            r: n.r,
            c: n.c,
            dx: (dx / len) * 0.16,
            dy: (dy / len) * 0.16,
            age: 0,
            duration: 0.25,
          });
        }
      }
    }
  }

  trimEmptyBottomRows(world);
  world.reloadTimer = CONFIG.reloadDuration;
}

function pushNewRowFromTop(world: World): void {
  const pool = unlockedMoods(world.elapsed);
  const newRow = makeGroupedRow(world.rng, world.nextTopShifted, pool, world.rows[0]);
  world.rows.unshift(newRow);
  world.nextTopShifted = !world.nextTopShifted;
  world.slideTimer = CONFIG.slideDuration;
  world.events.push({ type: "newRow" });
}

function loadCannonIfReady(world: World): void {
  if (world.current !== null || world.shot !== null || world.reloadTimer > 0) return;
  if (world.sunPending) {
    world.current = "sun";
    world.sunPending = false;
  } else {
    world.current = world.next;
    world.next = pickBoardMood(world);
  }
  refreshPendingChoices(world);
}

function triggerDeepBreath(world: World): void {
  let maxRow = -1;
  for (let r = world.rows.length - 1; r >= 0; r--) {
    if (world.rows[r]?.cells.some((c) => c !== null)) {
      maxRow = r;
      break;
    }
  }
  const minClearRow = Math.max(0, maxRow - (CONFIG.deepBreathRows - 1));
  const slideOffset = gridSlideOffsetY(world);
  for (let r = minClearRow; r <= maxRow; r++) {
    const row = world.rows[r];
    if (!row) continue;
    for (let c = 0; c < row.cells.length; c++) {
      const mood = row.cells[c];
      if (!mood) continue;
      row.cells[c] = null;
      world.floating.push({
        x: cellX(row.shifted, c),
        y: cellY(r, slideOffset),
        vx: world.rng.range(-1.6, 1.6),
        vy: -world.rng.range(6.5, 10.5),
        mood,
        age: 0,
        duration: 0.95,
      });
    }
  }
  // Drop any upper bubbles left stranded after clearing the bottom five rows (no points).
  const detached = detachFloatingBubbles(world);
  for (const d of detached) {
    const pos = cellCenter(world, d.r, d.c);
    world.floating.push({
      x: pos.x,
      y: pos.y,
      vx: world.rng.range(-1.4, 1.4),
      vy: -world.rng.range(5, 8.5),
      mood: d.mood,
      age: 0,
      duration: 0.95,
    });
  }
  trimEmptyBottomRows(world);
  world.rowTimer = world.rowInterval;
  refreshPendingChoices(world);
}

function triggerGameOver(world: World): void {
  world.phase = "ending";
  world.endTimer = CONFIG.endDelay;
  world.shot = null;
  const slideOffset = gridSlideOffsetY(world);
  for (let r = 0; r < world.rows.length; r++) {
    const row = world.rows[r];
    if (!row) continue;
    for (let c = 0; c < row.cells.length; c++) {
      const mood = row.cells[c];
      if (!mood) continue;
      row.cells[c] = null;
      world.floating.push({
        x: cellX(row.shifted, c),
        y: cellY(r, slideOffset),
        vx: world.rng.range(-1.8, 1.8),
        vy: -world.rng.range(5.5, 11),
        mood,
        age: 0,
        duration: CONFIG.endDelay + 0.2,
      });
    }
  }
  world.rows = [];
  world.events.push({ type: "gameOver" });
}

function isBoardSettled(world: World): boolean {
  return !world.shot && world.slideTimer <= 0 && world.popping.length === 0;
}

export function step(world: World, dt: number): void {
  if (!Number.isFinite(dt) || dt <= 0) return;

  // Update visual animations even while ending so floating bubbles rise cleanly.
  if (world.cannonKick > 0) {
    world.cannonKick = Math.max(0, world.cannonKick - dt * 5.5);
  }
  if (world.buddyTimer > 0) {
    world.buddyTimer = Math.max(0, world.buddyTimer - dt);
    if (world.buddyTimer <= 0) world.buddyMood = world.dangerClose ? "nervous" : "idle";
  }

  for (const w of world.wobbles) w.age += dt;
  world.wobbles = world.wobbles.filter((w) => w.age < w.duration);

  for (const fl of world.floating) {
    fl.age += dt;
    fl.x += fl.vx * dt;
    fl.y += fl.vy * dt;
    fl.vy -= 2.2 * dt; // gentle upward float
  }
  world.floating = world.floating.filter((fl) => fl.age < fl.duration);

  // Process popping cascade
  const remainingPops: PoppingBubble[] = [];
  for (const p of world.popping) {
    p.delay -= dt;
    if (p.delay <= 0) {
      world.score += p.points;
      world.moodsCalmed += 1;
      addSunshine(world, 1);
      world.events.push({
        type: "pop",
        x: p.x,
        y: p.y,
        mood: p.mood,
        points: p.points,
        pitchStep: p.pitchStep,
      });
    } else {
      remainingPops.push(p);
    }
  }
  world.popping = remainingPops;

  // Process falling bubbles (gravity -> single bounce on desk -> pop)
  const deskY = CONFIG.cannonY - 0.15;
  const remainingFalls: FallingBubble[] = [];
  for (const f of world.falling) {
    if (f.wait > 0) {
      f.wait -= dt;
      remainingFalls.push(f);
      continue;
    }
    f.vy += CONFIG.gravity * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.x < 1) {
      f.x = 2 - f.x;
      f.vx = Math.abs(f.vx);
    } else if (f.x > CONFIG.boardWidth - 1) {
      f.x = 2 * (CONFIG.boardWidth - 1) - f.x;
      f.vx = -Math.abs(f.vx);
    }

    if (!f.bounced && f.y >= deskY) {
      f.y = deskY;
      f.vy = -Math.max(5.5, Math.abs(f.vy) * 0.32);
      f.bounced = true;
      f.bounceAge = 0;
      world.events.push({ type: "fallBounce", x: f.x, y: f.y, mood: f.mood });
      remainingFalls.push(f);
    } else if (f.bounced) {
      f.bounceAge += dt;
      if (f.y >= deskY && f.bounceAge > 0.08) {
        world.score += f.points;
        world.moodsCalmed += 1;
        addSunshine(world, 1);
        world.events.push({ type: "fallPop", x: f.x, y: deskY, mood: f.mood, points: f.points });
      } else {
        remainingFalls.push(f);
      }
    } else {
      remainingFalls.push(f);
    }
  }
  world.falling = remainingFalls;

  if (world.phase === "ending") {
    world.endTimer = Math.max(0, world.endTimer - dt);
    if (world.endTimer <= 0) {
      world.phase = "ended";
    }
    return;
  }
  if (world.phase === "ended") return;

  world.elapsed += dt;

  if (world.slideTimer > 0) {
    world.slideTimer = Math.max(0, world.slideTimer - dt);
  }

  // Row countdown timer
  world.rowTimer -= dt;
  if (world.rowTimer <= 0) {
    pushNewRowFromTop(world);
    world.rowInterval = Math.max(CONFIG.rowIntervalMin, world.rowInterval * CONFIG.rowIntervalFactor);
    world.rowTimer = world.rowInterval;
  }

  // Reload timer
  if (world.reloadTimer > 0) {
    world.reloadTimer = Math.max(0, world.reloadTimer - dt);
  }
  loadCannonIfReady(world);

  // Flying shot physics (substepped so it never tunnels)
  if (world.shot) {
    const s = world.shot;
    const totalDist = CONFIG.shotSpeed * dt;
    const steps = Math.max(1, Math.ceil(totalDist / 0.18));
    const subDt = dt / steps;
    const touchDist2 = CONFIG.touchDist * CONFIG.touchDist;
    const slideOffset = gridSlideOffsetY(world);
    const ceilingY = cellY(0, slideOffset);

    let landed = false;
    for (let i = 0; i < steps; i++) {
      s.x += s.vx * subDt;
      s.y += s.vy * subDt;

      if (s.x < 1) {
        s.x = 2 - s.x;
        s.vx = Math.abs(s.vx);
        world.events.push({ type: "bounce", x: 1, y: s.y });
      } else if (s.x > CONFIG.boardWidth - 1) {
        s.x = 2 * (CONFIG.boardWidth - 1) - s.x;
        s.vx = -Math.abs(s.vx);
        world.events.push({ type: "bounce", x: CONFIG.boardWidth - 1, y: s.y });
      }

      let hit = s.y <= ceilingY;
      if (!hit) {
        for (let r = 0; r < world.rows.length; r++) {
          const row = world.rows[r];
          if (!row) continue;
          const by = cellY(r, slideOffset);
          if (Math.abs(by - s.y) > CONFIG.touchDist + 0.1) continue;
          for (let c = 0; c < row.cells.length; c++) {
            if (row.cells[c] === null) continue;
            const bx = cellX(row.shifted, c);
            const dx = s.x - bx;
            const dy = s.y - by;
            if (dx * dx + dy * dy <= touchDist2) {
              hit = true;
              break;
            }
          }
          if (hit) break;
        }
      }

      if (hit) {
        world.shot = null;
        handleShotLanding(world, s.x, s.y, s.kind);
        landed = true;
        break;
      }
    }
    if (!landed && world.shot && world.shot.y < -4) {
      // Safety guard if shot somehow missed ceiling
      world.shot = null;
      handleShotLanding(world, s.x, ceilingY, s.kind);
    }
  }

  // Settled checks: empty board ("All calm!") or danger line breach.
  if (isBoardSettled(world)) {
    if (countBubbles(world) === 0) {
      world.score += CONFIG.allCalmBonus;
      world.events.push({ type: "allCalm", x: CONFIG.boardWidth / 2, y: 7, points: CONFIG.allCalmBonus });
      world.buddyMood = "cheer";
      world.buddyTimer = 1.6;
      const pool = unlockedMoods(world.elapsed);
      for (let i = 0; i < CONFIG.allCalmNewRows; i++) {
        const newRow = makeGroupedRow(world.rng, world.nextTopShifted, pool, world.rows[0]);
        world.rows.unshift(newRow);
        world.nextTopShifted = !world.nextTopShifted;
      }
      world.slideTimer = CONFIG.slideDuration;
      world.rowTimer = world.rowInterval;
      refreshPendingChoices(world);
    } else {
      const slideOffset = gridSlideOffsetY(world);
      let crossed = false;
      for (let r = 0; r < world.rows.length; r++) {
        const row = world.rows[r];
        if (row && row.cells.some((c) => c !== null) && cellY(r, slideOffset) + 1 > CONFIG.dangerY) {
          crossed = true;
          break;
        }
      }
      if (crossed) {
        world.hearts -= 1;
        world.events.push({ type: "hurt", hearts: world.hearts });
        if (world.hearts <= 0) {
          triggerGameOver(world);
        } else {
          triggerDeepBreath(world);
        }
      }
    }
  }

  updateBoardMetrics(world);
  if (world.buddyTimer <= 0) {
    world.buddyMood = world.dangerClose ? "nervous" : "idle";
  }
}
