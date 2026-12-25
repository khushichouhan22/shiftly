import { useEffect, useEffectEvent } from "react";

/** Longest step in seconds: after a hiccup the world continues, it never jumps. */
const MAX_STEP = 1 / 20;

/**
 * One animation loop per game.
 * `step(dt)` moves the world and only runs while `running`.
 * `draw(dt, time)` runs every frame, also on the start screen and in the pause, for idle motion.
 */
export function useGameLoop(running: boolean, step: (dt: number) => void, draw: (dt: number, time: number) => void): void {
  const onFrame = useEffectEvent((dt: number, time: number) => {
    if (running) step(dt);
    draw(dt, time);
  });
  useEffect(() => {
    let id = 0;
    let last = performance.now();
    let time = 0;
    const frame = (now: number) => {
      const dt = Math.min(MAX_STEP, Math.max(0, (now - last) / 1000));
      last = now;
      time += dt;
      onFrame(dt, time);
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, []);
}
