"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { PALETTE } from "@/assets/arcade/palette";
import { exposeWorld } from "../shell/debug";
import { createEffects, type Effects } from "../shell/effects";
import { buzz, sound } from "../shell/sound";
import { useSprites } from "../shell/sprites";
import { useCanvas } from "../shell/useCanvas";
import { useGameLoop } from "../shell/useGameLoop";
import type { ArcadeGameProps } from "../types";
import {
  SPRITE_SETS,
  createSceneCache,
  drawScene,
  stepFlyingCoins,
  type DragVisual,
  type FlyingCoin,
} from "./draw";
import {
  computeLayout,
  getCustomerVisualAnchor,
  hitTestCustomer,
  hitTestStation,
  type StageLayout,
} from "./layout";
import {
  CONFIG,
  createWorld,
  cycleSelection,
  getMultiplier,
  getProgress,
  getResult,
  hopBack,
  selectCustomer,
  sendCustomer,
  sendSelectedOrUrgent,
  step,
  type World,
} from "./logic";

interface DragState {
  pointerId: number;
  id: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  lastX: number;
  angle: number;
  dragging: boolean;
}

const DUST_COLORS: readonly string[] = [PALETTE.paper, PALETTE.cream, PALETTE.peachSoft];

export function ShiftRush({ seed, running, reducedMotion, buddy, onHud, onEnd }: ArcadeGameProps) {
  const { ref, view } = useCanvas();
  const sprites = useSprites(SPRITE_SETS[buddy]);

  const worldRef = useRef<World | null>(null);
  const effectsRef = useRef<Effects | null>(null);
  const cacheRef = useRef(createSceneCache());
  const dragRef = useRef<DragState | null>(null);
  const coinsRef = useRef<FlyingCoin[]>([]);
  const bossBannerRef = useRef(0);
  const endedRef = useRef(false);

  useEffect(() => {
    const world = createWorld(seed);
    worldRef.current = world;
    effectsRef.current = createEffects(reducedMotion);
    exposeWorld(world);
    onHud({ score: 0, combo: 1, hearts: CONFIG.maxHearts, maxHearts: CONFIG.maxHearts, progress: 1 });
  }, [seed, reducedMotion, onHud]);

  const spawnDust = (x: number, y: number) => {
    effectsRef.current?.burst(x, y, { count: 7, colors: DUST_COLORS, speed: 120, size: 6 });
  };

  const spawnCoins = (fromX: number, fromY: number, layout: StageLayout, mult: number) => {
    const count = mult >= 4 ? 5 : 3;
    for (let i = 0; i < count; i++) {
      coinsRef.current.push({
        x: fromX + (i - (count - 1) / 2) * 14,
        y: fromY,
        startX: fromX + (i - (count - 1) / 2) * 14,
        startY: fromY,
        targetX: layout.scoreTarget.x,
        targetY: layout.scoreTarget.y,
        t: -i * 0.06,
        duration: 0.52,
      });
    }
  };

  const flushEvents = (w: World, layout: StageLayout) => {
    const fx = effectsRef.current;
    if (!fx || w.events.length === 0) return;

    for (const ev of w.events) {
      switch (ev.type) {
        case "angry":
          sound.play("angry");
          break;
        case "serveStart":
          sound.play("tap", { pitch: 2, gain: 0.7 });
          break;
        case "served": {
          const st = layout.stations[ev.target];
          const pitch = Math.min(12, Math.max(0, w.streak - 1));
          sound.play(ev.vip || ev.multiplier >= 3 ? "perfect" : "good", { pitch });
          fx.ring(st.cx, st.y, { radius: 64, color: PALETTE.lime });
          fx.burst(st.cx, st.y, { count: ev.vip ? 24 : 16 });
          fx.text(st.cx, st.y - 24, `+${ev.points}`, { size: ev.vip ? 28 : 23, color: PALETTE.ink });
          if (ev.multiplier >= 3) {
            spawnCoins(st.cx, st.y - 10, layout, ev.multiplier);
            sound.play("coin", { pitch, gain: 0.7 });
          }
          break;
        }
        case "sofaStart": {
          const st = layout.stations.sofa;
          sound.play("drop", { gain: 0.65 });
          spawnDust(st.cx, st.serveY);
          break;
        }
        case "sofaDone": {
          const st = layout.stations.sofa;
          sound.play("pop");
          fx.ring(st.cx, st.y, { radius: 56, color: PALETTE.lime });
          fx.text(st.cx, st.y - 24, `+${ev.points}`, { size: 22, color: PALETTE.limeDeep });
          break;
        }
        case "deskFull": {
          sound.play("bounce");
          const anchor = getCustomerVisualAnchor(w, layout, ev.id);
          if (anchor) spawnDust(anchor.x, anchor.y);
          break;
        }
        case "wrongDesk": {
          const st = layout.stations[ev.target];
          sound.play("wrong");
          buzz(25);
          fx.shake(5);
          fx.text(st.cx, st.y - 18, "Oops!", { size: 20, color: PALETTE.red });
          break;
        }
        case "stormOut":
          sound.play("hurt");
          buzz(45);
          fx.shake(10);
          break;
        case "bossAppear":
          sound.play("power");
          bossBannerRef.current = 1.8;
          fx.shake(6);
          break;
        case "bossServeStart":
          sound.play("good", { pitch: 3 });
          break;
        case "bossStepServed": {
          const st = layout.stations[ev.target];
          const pitch = Math.min(12, Math.max(0, w.streak - 1));
          sound.play("perfect", { pitch });
          fx.ring(st.cx, st.y, { radius: 74, color: PALETTE.gold });
          fx.burst(st.cx, st.y, { count: 20 });
          fx.text(st.cx, st.y - 28, `+${ev.points}`, { size: 26, color: PALETTE.ink });
          if (ev.multiplier >= 3) {
            spawnCoins(st.cx, st.y - 10, layout, ev.multiplier);
            sound.play("coin", { pitch, gain: 0.7 });
          }
          break;
        }
        case "bossWrong": {
          const st = layout.stations[ev.target];
          sound.play("wrong");
          buzz(30);
          fx.shake(7);
          fx.text(st.cx, st.y - 20, "-2.5s", { size: 22, color: PALETTE.red });
          break;
        }
        case "bossCalmed":
          sound.play("win");
          fx.burst(layout.bossHome.x, layout.bossHome.y - 40, { count: 36, speed: 380, size: 10 });
          fx.burst(layout.width * 0.25, layout.height * 0.45, { count: 22, speed: 320 });
          fx.burst(layout.width * 0.75, layout.height * 0.45, { count: 22, speed: 320 });
          fx.text(layout.bossHome.x, layout.bossHome.y - 68, `+${ev.bonus}`, { size: 32, color: PALETTE.ink });
          break;
        case "bossStormOut":
          sound.play("hurt");
          buzz(60);
          fx.shake(12);
          break;
        case "doorOpen":
        case "spawn":
          break;
      }
    }
    w.events.length = 0;
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!running || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest("button, a")) return;
      const w = worldRef.current;
      if (!w) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        cycleSelection(w, -1);
        sound.play("tap", { gain: 0.6 });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        cycleSelection(w, 1);
        sound.play("tap", { gain: 0.6 });
      } else if (e.key === " ") {
        e.preventDefault();
      } else if (e.key === "1") {
        if (sendSelectedOrUrgent(w, "parcel")) sound.play("whoosh", { gain: 0.45 });
      } else if (e.key === "2") {
        if (sendSelectedOrUrgent(w, "refund")) sound.play("whoosh", { gain: 0.45 });
      } else if (e.key === "3") {
        if (sendSelectedOrUrgent(w, "repair")) sound.play("whoosh", { gain: 0.45 });
      } else if (e.key === "4") {
        if (sendSelectedOrUrgent(w, "sofa")) sound.play("whoosh", { gain: 0.45 });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [running]);

  useGameLoop(
    running,
    (dt) => {
      const w = worldRef.current;
      const v = view.current;
      if (!w || !v) return;

      step(w, dt);
      const layout = computeLayout(v.width, v.height, v.top);
      flushEvents(w, layout);

      // Release drag cleanly if the held customer stopped waiting (e.g. stormed out).
      const drag = dragRef.current;
      if (drag) {
        const stillWaiting =
          (w.boss && w.boss.id === drag.id && w.boss.state === "waiting") ||
          w.customers.some((c) => c.id === drag.id && c.state === "waiting");
        if (!stillWaiting) dragRef.current = null;
      }

      onHud({
        score: w.score,
        combo: getMultiplier(w.streak),
        hearts: w.hearts,
        maxHearts: CONFIG.maxHearts,
        progress: getProgress(w),
      });

      if (w.finished && !endedRef.current) {
        endedRef.current = true;
        onEnd(getResult(w));
      }
    },
    (dt, time) => {
      const v = view.current;
      const w = worldRef.current;
      const fx = effectsRef.current;
      if (!v || !w || !fx) return;

      const layout = computeLayout(v.width, v.height, v.top);

      fx.step(dt);
      if (bossBannerRef.current > 0) {
        bossBannerRef.current = Math.max(0, bossBannerRef.current - dt);
      }

      // Advance flying coins
      coinsRef.current = stepFlyingCoins(coinsRef.current, dt);

      // Smooth drag swing damping
      let dragVisual: DragVisual | null = null;
      const drag = dragRef.current;
      if (drag && drag.dragging) {
        const dx = drag.x - drag.lastX;
        drag.lastX = drag.x;
        const targetAngle = Math.max(-0.35, Math.min(0.35, dx * 0.018));
        drag.angle += (targetAngle - drag.angle) * Math.min(1, dt * 16);
        dragVisual = {
          id: drag.id,
          x: drag.x,
          y: drag.y,
          angle: drag.angle,
          hoverStation: hitTestStation(layout, drag.x, drag.y),
        };
      }

      const off = fx.offset();
      v.ctx.save();
      v.ctx.clearRect(0, 0, v.width, v.height);
      v.ctx.translate(off.x, off.y);
      drawScene(v.ctx, w, layout, cacheRef.current, sprites.current, buddy, dragVisual, coinsRef.current, bossBannerRef.current, time);
      fx.draw(v.ctx);
      v.ctx.restore();
    },
  );

  const pointerPos = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!running) return;
    const w = worldRef.current;
    const v = view.current;
    if (!w || !v) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer ids.
    }

    const { x, y } = pointerPos(e);
    const layout = computeLayout(v.width, v.height, v.top);
    const custId = hitTestCustomer(w, layout, x, y);
    if (custId !== null) {
      selectCustomer(w, custId);
      sound.play("tap", { gain: 0.65 });
      dragRef.current = {
        pointerId: e.pointerId,
        id: custId,
        startX: x,
        startY: y,
        x,
        y,
        lastX: x,
        angle: 0,
        dragging: false,
      };
      return;
    }

    const station = hitTestStation(layout, x, y);
    if (station && w.selectedId !== null) {
      if (sendCustomer(w, w.selectedId, station, false)) {
        sound.play("whoosh", { gain: 0.45 });
      }
      return;
    }

    selectCustomer(w, null);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!running) return;
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const { x, y } = pointerPos(e);
    drag.x = x;
    drag.y = y;
    if (!drag.dragging && Math.hypot(x - drag.startX, y - drag.startY) > 10) {
      drag.dragging = true;
      sound.play("pick");
    }
  };

  const releaseDrag = (e: ReactPointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if capture was already released.
    }

    const w = worldRef.current;
    const v = view.current;
    if (!w || !v || !drag.dragging) return;

    const layout = computeLayout(v.width, v.height, v.top);
    if (!cancelled && running) {
      const { x, y } = pointerPos(e);
      const station = hitTestStation(layout, x, y);
      if (station) {
        sendCustomer(w, drag.id, station, true);
        spawnDust(layout.stations[station].cx, layout.stations[station].serveY);
        return;
      }
    }

    hopBack(w, drag.id);
    sound.play("drop", { gain: 0.7 });
    const anchor = getCustomerVisualAnchor(w, layout, drag.id);
    if (anchor) spawnDust(anchor.x, anchor.y);
  };

  return (
    <canvas
      ref={ref}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => releaseDrag(e, false)}
      onPointerCancel={(e) => releaseDrag(e, true)}
      className="absolute inset-0 size-full"
    />
  );
}
