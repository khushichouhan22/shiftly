import { alpha, CONFETTI, PALETTE } from "@/assets/arcade/palette";
import { createRng } from "./rng";
import { stageFont } from "./useCanvas";

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  size: number;
  life: number;
  max: number;
  color: string;
  round: boolean;
}
interface Label {
  x: number;
  y: number;
  text: string;
  size: number;
  color: string;
  life: number;
}
interface Ring {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
}

export interface Effects {
  /** Confetti-like pieces that fly out and fall. */
  burst(x: number, y: number, options?: { count?: number; colors?: readonly string[]; speed?: number; size?: number }): void;
  /** A word or number that rises and fades, e.g. "+100". */
  text(x: number, y: number, text: string, options?: { size?: number; color?: string }): void;
  /** A soft circle that grows and fades. */
  ring(x: number, y: number, options?: { radius?: number; color?: string }): void;
  /** Shakes the picture: 4 is a nudge, 12 is a crash. Does nothing with reduced motion. */
  shake(amount: number): void;
  step(dt: number): void;
  /** Shake offset for this frame: use it in `ctx.translate` before drawing the world. */
  offset(): { readonly x: number; readonly y: number };
  draw(ctx: CanvasRenderingContext2D): void;
}

const GRAVITY = 900;
const MAX_BITS = 220;
const LABEL_LIFE = 0.9;
const RING_LIFE = 0.45;

/** Shared juice: particles, rising numbers, rings and screen shake. */
export function createEffects(reducedMotion: boolean): Effects {
  const rng = createRng(7);
  let bits: Bit[] = [];
  let labels: Label[] = [];
  let rings: Ring[] = [];
  let power = 0;

  return {
    burst(x, y, { count = 16, colors = CONFETTI, speed = 320, size = 8 } = {}) {
      const n = Math.min(reducedMotion ? Math.ceil(count / 4) : count, MAX_BITS - bits.length);
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, Math.PI * 2);
        const v = speed * rng.range(0.35, 1);
        const max = rng.range(0.5, 1);
        bits.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - speed * 0.45,
          spin: rng.range(-9, 9),
          angle: a,
          size: size * rng.range(0.6, 1.2),
          life: max,
          max,
          color: rng.pick(colors),
          round: rng.chance(0.4),
        });
      }
    },
    text(x, y, text, { size = 24, color = PALETTE.ink } = {}) {
      labels.push({ x, y, text, size, color, life: LABEL_LIFE });
    },
    ring(x, y, { radius = 60, color = PALETTE.white } = {}) {
      rings.push({ x, y, radius, color, life: RING_LIFE });
    },
    shake(amount) {
      if (!reducedMotion) power = Math.min(16, Math.max(power, amount));
    },
    step(dt) {
      for (const b of bits) {
        b.life -= dt;
        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.spin * dt;
      }
      for (const l of labels) {
        l.life -= dt;
        l.y -= 52 * dt;
      }
      for (const r of rings) r.life -= dt;
      bits = bits.filter((b) => b.life > 0);
      labels = labels.filter((l) => l.life > 0);
      rings = rings.filter((r) => r.life > 0);
      power = Math.max(0, power - 34 * dt);
    },
    offset() {
      if (power <= 0) return { x: 0, y: 0 };
      return { x: rng.range(-power, power), y: rng.range(-power, power) };
    },
    draw(ctx) {
      ctx.save();
      for (const r of rings) {
        const t = 1 - r.life / RING_LIFE;
        ctx.lineWidth = 10 * (1 - t) + 1;
        ctx.strokeStyle = alpha(r.color, 0.8 * (1 - t));
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius * (0.3 + 0.7 * t), 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const b of bits) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (b.life / b.max) * 2);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        if (b.round) ctx.arc(0, 0, b.size / 2, 0, Math.PI * 2);
        else ctx.roundRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66, 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      for (const l of labels) {
        const t = 1 - l.life / LABEL_LIFE;
        const pop = t < 0.18 ? 0.6 + (t / 0.18) * 0.55 : 1.15 - Math.min(0.15, (t - 0.18) * 0.6);
        ctx.globalAlpha = Math.min(1, l.life * 3);
        ctx.font = stageFont(l.size * pop);
        ctx.lineWidth = l.size * 0.26;
        ctx.strokeStyle = PALETTE.white;
        ctx.strokeText(l.text, l.x, l.y);
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, l.x, l.y);
      }
      ctx.restore();
    },
  };
}
