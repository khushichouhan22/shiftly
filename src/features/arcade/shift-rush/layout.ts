import { CONFIG, type StationKey, type World } from "./logic";

export const STATION_ORDER: readonly StationKey[] = ["parcel", "refund", "repair", "sofa"];

export interface SpotPos {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface StationBox {
  readonly key: StationKey;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly cx: number;
  readonly cy: number;
  readonly clerkX: number;
  readonly clerkY: number;
  readonly serveX: number;
  readonly serveY: number;
  readonly queueX: number;
  readonly queueY: number;
}

export interface StageLayout {
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly isWide: boolean;
  readonly stageLeft: number;
  readonly stageW: number;
  readonly wallBottom: number;
  readonly custSize: number;
  readonly bossSize: number;
  readonly door: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly windows: readonly { readonly cx: number; readonly cy: number; readonly r: number }[];
  readonly clock: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly lamp: { readonly x: number; readonly y: number; readonly len: number };
  readonly plant: { readonly x: number; readonly y: number; readonly scale: number };
  readonly rug: { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly r: number };
  readonly spots: readonly SpotPos[];
  readonly bossHome: { readonly x: number; readonly y: number };
  readonly stations: Readonly<Record<StationKey, StationBox>>;
  readonly scoreTarget: { readonly x: number; readonly y: number };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeLayout(width: number, height: number, top: number): StageLayout {
  const isWide = width >= 760;
  const stageW = isWide ? Math.min(width - 32, 1180) : width;
  const stageLeft = (width - stageW) / 2;
  const safeTop = top + 8;
  const availH = Math.max(320, height - safeTop);

  const custSize = clamp(Math.min(width * 0.245, availH * 0.16), 78, 130);
  const bossSize = custSize * 2;

  // Back wall occupies top ~26% of playable area below HUD.
  const wallH = clamp(availH * 0.25, 112, 210);
  const wallBottom = safeTop + wallH;

  // Stations row at bottom.
  const bottomPad = clamp(availH * 0.025, 10, 22);
  const stationH = clamp(availH * 0.175, 86, 134);
  const stationTop = height - bottomPad - stationH;
  const outerPad = isWide ? 24 : clamp(width * 0.02, 6, 14);
  const gap = isWide ? clamp(stageW * 0.022, 14, 28) : clamp(width * 0.018, 5, 12);
  const stationW = Math.min(isWide ? 230 : 140, (stageW - outerPad * 2 - gap * 3) / 4);
  const rowW = stationW * 4 + gap * 3;
  const rowLeft = (width - rowW) / 2;

  const stations = {} as Record<StationKey, StationBox>;
  STATION_ORDER.forEach((key, idx) => {
    const x = rowLeft + idx * (stationW + gap);
    const cx = x + stationW / 2;
    const cy = stationTop + stationH / 2;
    stations[key] = {
      key,
      x,
      y: stationTop,
      w: stationW,
      h: stationH,
      cx,
      cy,
      clerkX: cx,
      clerkY: stationTop + 14,
      serveX: cx,
      serveY: key === "sofa" ? stationTop + stationH * 0.56 : stationTop + 18,
      queueX: cx,
      queueY: stationTop - custSize * 0.42,
    };
  });

  // Waiting rug between back wall and station queue zone.
  const waitingTop = wallBottom + custSize * 0.34;
  const waitingBottom = stationTop - custSize * 0.72;
  const rugW = Math.min(stageW * (isWide ? 0.76 : 0.92), 860);
  const rugH = Math.max(100, waitingBottom - waitingTop + custSize * 0.34);
  const rugX = (width - rugW) / 2;
  const rugY = Math.max(wallBottom + 10, waitingTop - custSize * 0.14);

  const backRowY = lerpVal(waitingTop, waitingBottom, 0.25);
  const frontRowY = lerpVal(waitingTop, waitingBottom, 0.85);
  const colSpread = rugW * 0.31;

  // A phone held sideways has no height for two rows: customers would stand inside each other.
  const oneRow = frontRowY - backRowY < custSize * 0.6;
  const rowY = stationTop - custSize * 0.52;
  const spots: SpotPos[] = oneRow ? [0, 1, 2, 3, 4, 5].map((i) => ({ x: width / 2 + ((i - 2.5) / 2.5) * rugW * 0.42, y: rowY, scale: 0.88 })) : [
    { x: width / 2 - colSpread, y: backRowY, scale: 0.88 },
    { x: width / 2, y: backRowY, scale: 0.88 },
    { x: width / 2 + colSpread, y: backRowY, scale: 0.88 },
    { x: width / 2 - colSpread, y: frontRowY, scale: 1.0 },
    { x: width / 2, y: frontRowY, scale: 1.0 },
    { x: width / 2 + colSpread, y: frontRowY, scale: 1.0 },
  ];

  // Door on back-left wall.
  const doorW = clamp(custSize * 0.76, 54, 88);
  const doorH = Math.min(wallH * 0.84, doorW * 1.65);
  const doorX = stageLeft + (isWide ? 42 : 14);
  const doorY = wallBottom - doorH;

  // Round window(s).
  const winR = clamp(wallH * 0.27, 26, 48);
  const winY = safeTop + wallH * 0.44;
  const windows = isWide
    ? [
        { cx: stageLeft + stageW * 0.33, cy: winY, r: winR },
        { cx: stageLeft + stageW * 0.74, cy: winY, r: winR },
      ]
    : [{ cx: stageLeft + stageW * 0.67, cy: winY, r: winR }];

  const clockR = clamp(wallH * 0.18, 19, 32);
  const clockCx = isWide ? stageLeft + stageW * 0.51 : stageLeft + stageW * 0.42;
  const clockCy = safeTop + wallH * 0.36;

  const lampX = isWide ? stageLeft + stageW * 0.61 : stageLeft + stageW * 0.86;
  const lampLen = clamp(wallH * 0.25, 22, 42);

  const plantScale = clamp(custSize / 90, 0.78, 1.25);
  const plantX = stageLeft + stageW - (isWide ? 56 : 26);
  const plantY = wallBottom + 12;

  return {
    width,
    height,
    top,
    isWide,
    stageLeft,
    stageW,
    wallBottom,
    custSize,
    bossSize,
    door: { x: doorX, y: doorY, w: doorW, h: doorH },
    windows,
    clock: { cx: clockCx, cy: clockCy, r: clockR },
    lamp: { x: lampX, y: safeTop - 4, len: lampLen },
    plant: { x: plantX, y: plantY, scale: plantScale },
    rug: { x: rugX, y: rugY, w: rugW, h: rugH, r: clamp(rugH * 0.24, 20, 42) },
    spots,
    bossHome: { x: width / 2, y: oneRow ? rowY : lerpVal(backRowY, frontRowY, 0.68) },
    stations,
    scoreTarget: { x: width / 2, y: Math.max(24, top * 0.4) },
  };
}

function lerpVal(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function hitTestStation(layout: StageLayout, px: number, py: number): StationKey | null {
  const first = layout.stations.parcel;
  const last = layout.stations.sofa;
  const marginY = Math.max(36, layout.custSize * 0.45);
  const marginX = 24;
  if (py < first.y - marginY || py > first.y + first.h + 24) return null;
  if (px < first.x - marginX || px > last.x + last.w + marginX) return null;

  let best: StationKey = "parcel";
  let bestDist = Infinity;
  for (const key of STATION_ORDER) {
    const d = Math.abs(px - layout.stations[key].cx);
    if (d < bestDist) {
      bestDist = d;
      best = key;
    }
  }
  return best;
}

export function hitTestCustomer(world: World, layout: StageLayout, px: number, py: number): number | null {
  if (world.boss && world.boss.state === "waiting") {
    const bx = layout.bossHome.x;
    const by = layout.bossHome.y - layout.bossSize * 0.46;
    const maxR = Math.max(48, layout.bossSize * 0.65);
    if (Math.hypot(px - bx, py - by) <= maxR) {
      return world.boss.id;
    }
    return null;
  }

  let bestId: number | null = null;
  let bestDist = Infinity;
  for (const c of world.customers) {
    if (c.state !== "waiting") continue;
    const spot = layout.spots[c.spot];
    if (!spot) continue;
    const size = layout.custSize * spot.scale;
    const cx = spot.x;
    const cy = spot.y - size * 0.46;
    const maxR = Math.max(44, size * 0.95);
    const dist = Math.hypot(px - cx, py - cy);
    if (dist <= maxR && dist < bestDist) {
      bestDist = dist;
      bestId = c.id;
    }
  }
  return bestId;
}

export function getCustomerVisualAnchor(
  world: World,
  layout: StageLayout,
  id: number,
): { x: number; y: number; scale: number } | null {
  if (world.boss && world.boss.id === id) {
    const b = world.boss;
    if (b.state === "serving" && b.activeDesk) {
      const st = layout.stations[b.activeDesk];
      return { x: st.serveX, y: st.serveY, scale: 2 };
    }
    return { x: layout.bossHome.x, y: layout.bossHome.y, scale: 2 };
  }
  const c = world.customers.find((item) => item.id === id);
  if (!c) return null;
  const spot = layout.spots[c.spot];
  const fallback = spot ?? { x: layout.width / 2, y: layout.bossHome.y, scale: 1 };
  if ((c.state === "serving" || c.state === "walkingToDesk") && c.targetStation && c.targetStation !== "sofa") {
    const st = layout.stations[c.targetStation];
    return { x: st.serveX, y: st.serveY, scale: 0.95 };
  }
  if (c.state === "queued" && c.targetStation && c.targetStation !== "sofa") {
    const st = layout.stations[c.targetStation];
    return { x: st.queueX, y: st.queueY, scale: 0.9 };
  }
  if ((c.state === "sofa" || c.state === "walkingToSofa") && c.targetStation === "sofa") {
    const st = layout.stations.sofa;
    return { x: st.serveX, y: st.serveY, scale: 0.9 };
  }
  return fallback;
}

export function isStationFree(world: World, target: StationKey, draggedId: number | null): boolean {
  if (world.boss && world.boss.id === draggedId) {
    return target !== "sofa";
  }
  if (target === "sofa") {
    const c = draggedId !== null ? world.customers.find((item) => item.id === draggedId) : undefined;
    return world.sofa.occupant === null && !(c?.usedSofa ?? false);
  }
  const desk = world.desks[target];
  return desk.serving === null || desk.queued === null;
}

export { CONFIG };
