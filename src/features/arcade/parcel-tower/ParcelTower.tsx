"use client";

import { useEffect, useMemo, useRef } from "react";
import { PALETTE } from "@/assets/arcade/palette";
import { buddyArt } from "@/assets/arcade/people";
import { BUDDY_KEYS, type BuddyKey } from "@/components/ui";
import { exposeWorld } from "../shell/debug";
import { createEffects, type Effects } from "../shell/effects";
import { buzz, sound } from "../shell/sound";
import { useSprites } from "../shell/sprites";
import { useCanvas } from "../shell/useCanvas";
import { useGameLoop } from "../shell/useGameLoop";
import type { ArcadeGameProps } from "../types";
import { drawWorld, type BuddySpriteKey, type VisualFX } from "./draw";
import { CONFIG, createWorld, dropAction, getMultiplier, step, type World } from "./logic";

type BuddySpriteSpec = Readonly<Record<BuddySpriteKey, { readonly art: ReturnType<typeof buddyArt>; readonly width: number }>>;

const BUDDY_SETS: Record<BuddyKey, BuddySpriteSpec> = Object.fromEntries(
  BUDDY_KEYS.map((key) => [
    key,
    {
      buddyIdle: { art: buddyArt(key, key === "buddy-3" || key === "buddy-6" ? "wave" : undefined), width: 96 },
      buddyCheer: { art: buddyArt(key, "cheer"), width: 96 },
      buddyWobble: { art: buddyArt(key, "shrug"), width: 96 },
      buddyCover: { art: buddyArt(key, "cover"), width: 96 },
    },
  ]),
) as Record<BuddyKey, BuddySpriteSpec>;

function spawnLandingDust(fx: VisualFX, x: number, y: number, halfW: number, scale: number, reducedMotion: boolean): void {
  const count = reducedMotion ? 2 : 5;
  for (const dir of [-1, 1] as const) {
    for (let i = 0; i < count; i++) {
      const life = 0.28 + i * 0.05;
      fx.dust.push({
        x: x + dir * (halfW - 4 * scale),
        y: y - 2 * scale,
        vx: dir * (45 + i * 26) * scale,
        vy: -(12 + i * 9) * scale,
        radius: (5 + (i % 3) * 2.5) * scale,
        life,
        maxLife: life,
      });
    }
  }
}

export function ParcelTower({ seed, running, reducedMotion, buddy, onHud, onEnd }: ArcadeGameProps) {
  const { ref, view } = useCanvas();
  const sprites = useSprites(BUDDY_SETS[buddy]);
  const effects = useMemo(() => createEffects(reducedMotion), [reducedMotion]);

  const worldRef = useRef<World | null>(null);
  const fxRef = useRef<VisualFX>({ dust: [], flashes: [] });
  const endedRef = useRef(false);
  const effectsRef = useRef<Effects>(effects);

  useEffect(() => {
    effectsRef.current = effects;
  }, [effects]);

  useEffect(() => {
    const world = createWorld(seed);
    worldRef.current = world;
    fxRef.current = { dust: [], flashes: [] };
    endedRef.current = false;
    exposeWorld(world);
    onHud({
      score: world.score,
      combo: getMultiplier(world.streak),
      hearts: world.hearts,
      maxHearts: CONFIG.maxHearts,
    });
  }, [seed, onHud]);

  useEffect(() => {
    if (!running) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest("button, a")) return;
      if (e.key === " " || e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        if (worldRef.current) dropAction(worldRef.current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [running]);

  const flushEvents = (world: World) => {
    if (world.events.length === 0) return;
    const v = view.current;
    const fx = fxRef.current;
    const ef = effectsRef.current;
    const scale = v ? Math.min(0.5 * v.width, 250) / CONFIG.initialWidth : 1;
    const towerTopScreenY = v ? Math.max(v.top + 240 * scale, v.height * 0.62) : 400;
    const toSx = (wx: number) => (v ? v.width / 2 + wx * scale : 200);
    const toSy = (wy: number) => towerTopScreenY - (wy - world.camY) * scale;

    for (const ev of world.events) {
      switch (ev.type) {
        case "released":
          sound.play("tap", { gain: 0.7 });
          break;

        case "landed": {
          const sx = toSx(ev.x);
          const sy = toSy(ev.y);
          spawnLandingDust(fx, sx, sy, (ev.width * scale) / 2, scale, reducedMotion);

          if (ev.perfect) {
            sound.play("perfect", { pitch: Math.min(12, ev.streak - 1) });
            ef.ring(sx, sy, { radius: Math.max(52, ev.width * scale * 0.65), color: PALETTE.white });
            ef.burst(sx, sy, { count: ev.golden ? 26 : 16, speed: 300 });
            fx.flashes.push({ x: sx, y: sy, width: ev.width, life: 0.42, maxLife: 0.42 });
            const tag = ev.widened ? `+${ev.points} WIDE!` : ev.streak >= 2 ? `+${ev.points} x${ev.multiplier}` : `+${ev.points}`;
            ef.text(sx, sy - 32 * scale, tag, { size: 22, color: PALETTE.ink });
            buzz(15);
          } else {
            sound.play("drop");
            ef.text(sx, sy - 24 * scale, `+${ev.points}`, { size: 19, color: PALETTE.ink });
          }

          if (ev.balloons) {
            sound.play("pop");
            sound.play("power", { gain: 0.65 });
            ef.text(sx, sy - 64 * scale, "SLOW x5!", { size: 20, color: PALETTE.lavInk });
          }

          onHud({
            score: world.score,
            combo: getMultiplier(world.streak),
            hearts: world.hearts,
            maxHearts: CONFIG.maxHearts,
          });
          break;
        }

        case "coin": {
          const sx = toSx(ev.x);
          const sy = toSy(ev.y);
          sound.play("coin");
          ef.burst(sx, sy, { count: 20, colors: [PALETTE.gold, PALETTE.white, PALETTE.lime], speed: 360 });
          ef.text(sx, sy - 58 * scale, "GOLD x2!", { size: 22, color: PALETTE.flame });
          break;
        }

        case "miss":
        case "tooNarrow": {
          const sx = toSx(ev.x);
          const sy = toSy(ev.y);
          sound.play("hurt");
          ef.shake(11);
          buzz(40);
          ef.text(sx, sy - 28 * scale, ev.type === "tooNarrow" ? "FRESH CRATE!" : "MISS!", {
            size: 20,
            color: PALETTE.red,
          });
          onHud({
            score: world.score,
            combo: getMultiplier(world.streak),
            hearts: world.hearts,
            maxHearts: CONFIG.maxHearts,
          });
          break;
        }

        case "gameOver":
          sound.play("wrong", { gain: 0.7 });
          break;

        case "ended":
          if (!endedRef.current) {
            endedRef.current = true;
            onEnd({
              score: world.score,
              stats: [
                { label: "Floors", value: String(world.floorsPlaced) },
                { label: "Perfect drops", value: String(world.perfectDrops) },
                { label: "Best streak", value: String(world.bestStreak) },
              ],
            });
          }
          break;
      }
    }
    world.events.length = 0;
  };

  useGameLoop(
    running,
    (dt) => {
      const world = worldRef.current;
      if (!world) return;
      step(world, dt);
      flushEvents(world);
    },
    (dt, time) => {
      const v = view.current;
      const world = worldRef.current;
      if (!v || !world) return;
      const ef = effectsRef.current;
      ef.step(dt);
      drawWorld(v.ctx, v, world, sprites.current, fxRef.current, ef.offset(), dt, time);
      ef.draw(v.ctx);
    },
  );

  return (
    <canvas
      ref={ref}
      className="absolute inset-0 size-full"
      onPointerDown={(e) => {
        if (!running || (e.pointerType === "mouse" && e.button !== 0)) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        if (worldRef.current) dropAction(worldRef.current);
      }}
      onPointerCancel={(e) => {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }
      }}
    />
  );
}
