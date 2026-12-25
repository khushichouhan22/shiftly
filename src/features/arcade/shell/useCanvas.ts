import { useCallback, useRef, type RefObject } from "react";

export interface CanvasView {
  readonly ctx: CanvasRenderingContext2D;
  /** Size in CSS pixels. The context is already scaled for sharp screens. */
  readonly width: number;
  readonly height: number;
  /** Height of the shell's top bar in CSS pixels: keep the important parts below it. */
  readonly top: number;
}

/**
 * Keeps a canvas as large as its box and sharp on every screen.
 * `const { ref, view } = useCanvas()`, then `<canvas ref={ref} className="absolute inset-0 size-full" />`.
 * `view.current` is null until the canvas is ready.
 */
export function useCanvas(): { ref: (el: HTMLCanvasElement | null) => (() => void) | undefined; view: RefObject<CanvasView | null> } {
  const view = useRef<CanvasView | null>(null);
  const ref = useCallback((el: HTMLCanvasElement | null) => {
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const readTop = () => Number.parseFloat(getComputedStyle(el).getPropertyValue("--arcade-top")) || 92;
    const resize = () => {
      const { width, height } = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.max(1, Math.round(width * dpr));
      el.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      view.current = { ctx, width, height, top: readTop() };
    };
    resize();
    const watch = new ResizeObserver(resize);
    watch.observe(el);
    // The top bar grows when its time line appears, without any change to the canvas size.
    const bar = new MutationObserver(() => {
      if (view.current) view.current = { ...view.current, top: readTop() };
    });
    const frame = el.closest("main");
    if (frame) bar.observe(frame, { attributes: true, attributeFilter: ["style"] });
    return () => {
      watch.disconnect();
      bar.disconnect();
      view.current = null;
    };
  }, []);
  return { ref, view };
}

let family = "";
/** The app's font for `ctx.font`, e.g. `stageFont(28)`. */
export function stageFont(px: number, weight = 800): string {
  if (!family && typeof document !== "undefined") family = getComputedStyle(document.body).fontFamily;
  return `${weight} ${px}px ${family || "sans-serif"}`;
}
