"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { ArtDef } from "@/assets/arcade/art";
import { MOOD_PALETTE } from "@/assets/arcade/calm-cannon";
import { CONFETTI, PALETTE } from "@/assets/arcade/palette";
import { buddyArt, customerArt, MOODS as CUST_MOODS } from "@/assets/arcade/people";
import { type BuddyKey } from "@/components/ui";
import { exposeWorld } from "../shell/debug";
import { createEffects, type Effects } from "../shell/effects";
import { buzz, sound } from "../shell/sound";
import { useSprites } from "../shell/sprites";
import { useCanvas } from "../shell/useCanvas";
import { useGameLoop } from "../shell/useGameLoop";
import type { ArcadeGameProps } from "../types";
import { computeLayout, createBackdropCache, drawScene, type SpriteKey } from "./draw";
import {
  aimAtPoint,
  CONFIG,
  createWorld,
  setAim,
  shoot,
  step as stepWorld,
  swapBubbles,
  type World,
} from "./logic";

const CUST_LOOKS = ["tuft", "bun", "glasses", "beanie"] as const;
const CHAIN_WORDS = ["Calm!", "Lovely!", "Wow!"] as const;

const CUSTOMERS = Object.fromEntries(
  CUST_MOODS.flatMap((mood) => CUST_LOOKS.map((look) => [`cust_${look}_${mood}`, { art: customerArt(look, mood), width: 120 }])),
);

function buildSpriteSet(buddy: BuddyKey): Record<SpriteKey, { readonly art: ArtDef; readonly width: number }> {
  const entries: Record<string, { readonly art: ArtDef; readonly width: number }> = {
    buddy_idle: { art: buddyArt(buddy), width: 120 },
    buddy_cheer: { art: buddyArt(buddy, "cheer"), width: 120 },
    buddy_nervous: { art: buddyArt(buddy, "cover"), width: 120 },
  };
  return { ...entries, ...CUSTOMERS } as Record<SpriteKey, { readonly art: ArtDef; readonly width: number }>;
}

const SPRITE_SETS: Record<BuddyKey, Record<SpriteKey, { readonly art: ArtDef; readonly width: number }>> = {
  "buddy-1": buildSpriteSet("buddy-1"),
  "buddy-2": buildSpriteSet("buddy-2"),
  "buddy-3": buildSpriteSet("buddy-3"),
  "buddy-4": buildSpriteSet("buddy-4"),
  "buddy-5": buildSpriteSet("buddy-5"),
  "buddy-6": buildSpriteSet("buddy-6"),
};

interface ActiveTouch {
  readonly id: number;
  readonly startX: number;
  readonly startY: number;
  pendingSwap: boolean;
}

export function CalmCannon({ seed, running, reducedMotion, buddy, onHud, onEnd }: ArcadeGameProps) {
  const { ref, view } = useCanvas();
  const sprites = useSprites(SPRITE_SETS[buddy]);

  const worldRef = useRef<World | null>(null);
  const effectsRef = useRef<Effects | null>(null);
  const backdropRef = useRef(createBackdropCache());
  const endedRef = useRef(false);
  const touchRef = useRef<ActiveTouch | null>(null);
  const keysRef = useRef({ left: false, right: false, holdTime: 0 });
  const runningRef = useRef(running);
  const hudSyncRef = useRef({ score: -1, combo: -1, hearts: -1, progress: -1 });

  useEffect(() => {
    runningRef.current = running;
    if (!running) {
      keysRef.current.left = false;
      keysRef.current.right = false;
      keysRef.current.holdTime = 0;
      touchRef.current = null;
    }
  }, [running]);

  useEffect(() => {
    const w = createWorld(seed);
    worldRef.current = w;
    effectsRef.current = createEffects(reducedMotion);
    endedRef.current = false;
    exposeWorld(w);
    onHud({
      score: 0,
      combo: 1,
      hearts: CONFIG.maxHearts,
      maxHearts: CONFIG.maxHearts,
      progress: 1,
    });
    hudSyncRef.current = { score: 0, combo: 1, hearts: CONFIG.maxHearts, progress: 1 };
  }, [seed, reducedMotion, onHud]);

  // Keyboard controls on window
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!runningRef.current) return;
      if (e.target instanceof HTMLElement && e.target.closest("button, a")) return;
      const w = worldRef.current;
      if (!w || w.phase !== "playing") return;

      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === " ") {
        e.preventDefault();
      }
      if (e.key === "ArrowLeft") {
        if (!keysRef.current.left) keysRef.current.holdTime = 0;
        keysRef.current.left = true;
      } else if (e.key === "ArrowRight") {
        if (!keysRef.current.right) keysRef.current.holdTime = 0;
        keysRef.current.right = true;
      } else if ((e.key === " " || e.key === "ArrowUp") && !e.repeat) {
        shoot(w);
      } else if (e.key === "ArrowDown" && !e.repeat) {
        swapBubbles(w);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        keysRef.current.left = false;
        keysRef.current.holdTime = 0;
      } else if (e.key === "ArrowRight") {
        keysRef.current.right = false;
        keysRef.current.holdTime = 0;
      }
    };

    const onBlur = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
      keysRef.current.holdTime = 0;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const getLayout = () => {
    const v = view.current;
    if (!v) return null;
    return computeLayout(v.width, v.height, v.top);
  };

  const isSwapHit = (px: number, py: number, layout: NonNullable<ReturnType<typeof getLayout>>) => {
    const hitR = Math.max(24, layout.R * 1.45);
    const hitR2 = hitR * hitR;
    const dNext2 = (px - layout.nextX) ** 2 + (py - layout.nextY) ** 2;
    const dCannon2 = (px - layout.cannonX) ** 2 + (py - layout.cannonY) ** 2;
    return dNext2 <= hitR2 || dCannon2 <= hitR2;
  };

  const canvasCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!runningRef.current) return;
    const w = worldRef.current;
    const layout = getLayout();
    if (!w || !layout || w.phase !== "playing") return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = canvasCoords(e);

    if (e.pointerType === "mouse") {
      if (isSwapHit(x, y, layout)) {
        swapBubbles(w);
        return;
      }
      aimAtPoint(w, (x - layout.boardLeft) / layout.R, (y - layout.boardTop) / layout.R);
      shoot(w);
      return;
    }

    // Touch / pen: put finger anywhere, drag to aim, lift to shoot (or tap next/cannon to swap).
    const onSwapZone = isSwapHit(x, y, layout);
    touchRef.current = { id: e.pointerId, startX: x, startY: y, pendingSwap: onSwapZone };
    if (y <= layout.cannonY) {
      aimAtPoint(w, (x - layout.boardLeft) / layout.R, (y - layout.boardTop) / layout.R);
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!runningRef.current) return;
    const w = worldRef.current;
    const layout = getLayout();
    if (!w || !layout || w.phase !== "playing") return;
    const { x, y } = canvasCoords(e);

    if (e.pointerType === "mouse") {
      aimAtPoint(w, (x - layout.boardLeft) / layout.R, (y - layout.boardTop) / layout.R);
      return;
    }

    const touch = touchRef.current;
    if (!touch || touch.id !== e.pointerId) return;
    const moved = Math.hypot(x - touch.startX, y - touch.startY);
    if (moved > 12 && y <= layout.cannonY - 4) {
      touch.pendingSwap = false;
    }
    if (y <= layout.cannonY) {
      aimAtPoint(w, (x - layout.boardLeft) / layout.R, (y - layout.boardTop) / layout.R);
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse") return;
    const touch = touchRef.current;
    if (!touch || touch.id !== e.pointerId) return;
    touchRef.current = null;
    if (!runningRef.current) return;

    const w = worldRef.current;
    const layout = getLayout();
    if (!w || !layout || w.phase !== "playing") return;

    const { x, y } = canvasCoords(e);
    if (touch.pendingSwap && isSwapHit(x, y, layout)) {
      swapBubbles(w);
      return;
    }
    if (y > layout.cannonY) {
      // Lifting below the cannon cancels.
      return;
    }
    aimAtPoint(w, (x - layout.boardLeft) / layout.R, (y - layout.boardTop) / layout.R);
    shoot(w);
  };

  const onPointerCancel = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (touchRef.current?.id === e.pointerId) touchRef.current = null;
  };

  useGameLoop(
    running,
    (dt) => {
      const w = worldRef.current;
      const fx = effectsRef.current;
      if (!w || !fx) return;

      // Keyboard smooth aim with fine control for the first 0.15 s
      const keys = keysRef.current;
      if (keys.left !== keys.right && w.phase === "playing") {
        keys.holdTime += dt;
        const factor = keys.holdTime < CONFIG.keyFineAimTime ? CONFIG.keyFineAimFactor : 1;
        const speedRad = ((CONFIG.keyAimSpeedDeg * Math.PI) / 180) * factor;
        const dir = keys.left ? -1 : 1;
        setAim(w, w.aimAngle + dir * speedRad * dt);
      }

      stepWorld(w, dt);

      // Turn world events into sound, effects, and haptics
      const v = view.current;
      const layout = v ? computeLayout(v.width, v.height, v.top) : null;
      const toPx = (xr: number, yr: number) =>
        layout ? { x: layout.boardLeft + xr * layout.R, y: layout.boardTop + yr * layout.R } : { x: 0, y: 0 };

      for (const ev of w.events) {
        switch (ev.type) {
          case "shoot":
            sound.play("shoot", { pitch: ev.kind === "sun" ? 4 : 0 });
            break;
          case "bounce":
            sound.play("bounce");
            if (layout) {
              const p = toPx(ev.x, ev.y);
              fx.ring(p.x, p.y, { radius: layout.R * 1.1, color: PALETTE.white });
            }
            break;
          case "stick":
            sound.play("drop", { gain: 0.7 });
            break;
          case "swap":
            sound.play("pick");
            break;
          case "newRow":
            sound.play("whoosh", { gain: 0.45 });
            break;
          case "sunReady":
            sound.play("power");
            buzz(35);
            if (layout) {
              fx.ring(layout.sunX, layout.sunY, { radius: layout.R * 2.4, color: PALETTE.gold });
              fx.text(layout.sunX, layout.sunY - layout.R * 1.5, "Sun ready!", { size: 18, color: PALETTE.ink });
            }
            break;
          case "sunBurst":
            sound.play("power");
            buzz(45);
            if (layout) {
              const p = toPx(ev.x, ev.y);
              fx.ring(p.x, p.y, { radius: layout.R * 4.5, color: PALETTE.gold });
              fx.burst(p.x, p.y, { count: 24, colors: [PALETTE.gold, PALETTE.peach, PALETTE.white], speed: 360 });
              fx.shake(7);
            }
            break;
          case "pop": {
            sound.play("pop", { pitch: Math.min(12, ev.pitchStep) });
            if (layout) {
              const p = toPx(ev.x, ev.y);
              const color = MOOD_PALETTE[ev.mood].ring;
              fx.ring(p.x, p.y, { radius: layout.R * 1.8, color });
              fx.burst(p.x, p.y, { count: 8, colors: [color, PALETTE.white], speed: 220, size: 7 });
            }
            break;
          }
          case "cleared":
            // One total per shot: a number on every bubble hides the board.
            if (layout) {
              const p = toPx(Math.max(2.5, Math.min(CONFIG.boardWidth - 2.5, ev.x)), ev.y);
              fx.text(p.x, p.y + layout.R * 0.6, `+${ev.points}`, { size: 24, color: PALETTE.ink });
            }
            break;
          case "fallBounce":
            sound.play("bounce", { pitch: 4, gain: 0.6 });
            break;
          case "fallPop":
            sound.play("pop", { pitch: Math.min(12, w.multiplier * 2) });
            if (layout) {
              const p = toPx(ev.x, ev.y);
              const color = MOOD_PALETTE[ev.mood].ring;
              fx.ring(p.x, p.y, { radius: layout.R * 1.5, color });
              fx.burst(p.x, p.y, { count: 6, colors: [color, PALETTE.gold], speed: 200, size: 6 });
              fx.text(p.x, p.y - layout.R * 2.6, `+${ev.points}`, { size: 16, color: PALETTE.ink });
            }
            break;
          case "bigChain":
            sound.play("perfect", { pitch: Math.min(8, w.multiplier) });
            buzz(30);
            if (layout) {
              const p = toPx(Math.max(3, Math.min(CONFIG.boardWidth - 3, ev.x)), ev.y);
              const word = CHAIN_WORDS[Math.min(CHAIN_WORDS.length - 1, Math.floor((ev.count - 6) / 3))] ?? "Wow!";
              fx.shake(Math.min(11, 5 + (ev.count - 6)));
              fx.text(p.x, p.y - layout.R * 1.2, word, { size: 30, color: PALETTE.ink });
            }
            break;
          case "hurt":
            sound.play("hurt");
            buzz(80);
            if (layout) {
              fx.shake(10);
              fx.text(layout.cannonX, layout.dangerPxY - layout.R, "Deep breath!", { size: 22, color: PALETTE.red });
            }
            break;
          case "allCalm":
            sound.play("perfect");
            buzz(40);
            if (layout) {
              const p = toPx(ev.x, ev.y);
              fx.burst(p.x, p.y, { count: 32, colors: CONFETTI, speed: 380, size: 9 });
              fx.text(p.x, p.y, "All calm! +500", { size: 28, color: PALETTE.ink });
            }
            break;
          case "gameOver":
            sound.play("good");
            break;
        }
      }
      w.events.length = 0;

      // Sync HUD when changed
      const progress = w.rowInterval > 0 ? Math.max(0, Math.min(1, w.rowTimer / w.rowInterval)) : 0;
      const roundedProgress = Math.round(progress * 200) / 200;
      const prev = hudSyncRef.current;
      if (
        prev.score !== w.score ||
        prev.combo !== w.multiplier ||
        prev.hearts !== w.hearts ||
        prev.progress !== roundedProgress
      ) {
        prev.score = w.score;
        prev.combo = w.multiplier;
        prev.hearts = w.hearts;
        prev.progress = roundedProgress;
        onHud({
          score: w.score,
          combo: w.multiplier,
          hearts: w.hearts,
          maxHearts: CONFIG.maxHearts,
          progress: roundedProgress,
        });
      }

      if (w.phase === "ended" && !endedRef.current) {
        endedRef.current = true;
        onEnd({
          score: w.score,
          stats: [
            { label: "Moods calmed", value: w.moodsCalmed.toLocaleString("en-IN") },
            { label: "Best streak", value: w.bestStreak.toLocaleString("en-IN") },
            { label: "Biggest pop", value: w.biggestPop.toLocaleString("en-IN") },
          ],
        });
      }
    },
    (dt, time) => {
      const v = view.current;
      const w = worldRef.current;
      const fx = effectsRef.current;
      if (!v || !w || !fx) return;

      fx.step(dt);
      const layout = computeLayout(v.width, v.height, v.top);
      drawScene(v.ctx, layout, backdropRef.current, sprites.current, w, fx, buddy, time, reducedMotion);
    },
  );

  return (
    <canvas
      ref={ref}
      className="absolute inset-0 size-full"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    />
  );
}
