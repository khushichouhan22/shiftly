import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
export interface Opts { game: string; w: number; h: number; out: string; port: string; cpu: number; shots: number[]; max: number; reduced?: boolean }
/** Opens a game, plays until it ends (or `max` s), takes pictures at the given seconds of play, and measures frame times. */
export async function play(o: Opts, bot: (p: Page, touch: (t: string, x: number, y: number) => Promise<void>, now: () => number) => Promise<void>) {
  mkdirSync(o.out, { recursive: true });
  const b = await chromium.launch(); const phone = o.w < 800;
  const ctx = await b.newContext({ viewport: { width: o.w, height: o.h }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, reducedMotion: o.reduced ? "reduce" : "no-preference" });
  await ctx.addInitScript("globalThis.__name = (f) => f"); const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  p.on("pageerror", (e) => console.log("PAGEERROR", o.w, e.message.slice(0, 300))); p.on("console", (m) => m.type() === "error" && console.log("CONSOLE", o.w, m.text().slice(0, 300)));
  await p.goto(`http://localhost:${o.port}/dev/arcade/${o.game}`, { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(700);
  await p.screenshot({ path: `${o.out}/00-intro-${o.w}.png` });
  if (o.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: o.cpu });
  await p.getByRole("button", { name: "Play" }).click();
  await p.waitForFunction(() => document.querySelector("main")?.dataset.phase === "playing");
  await p.evaluate(() => { const g = window as never as { __f: number[]; __l: number }; g.__f = []; const f = (t: number) => { if (g.__l) g.__f.push(t - g.__l); g.__l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const t0 = Date.now(); const now = () => (Date.now() - t0) / 1000; const left = [...o.shots].sort((a, c) => a - c);
  const send = async (type: string, x: number, y: number) => {
    if (phone) await cdp.send("Input.dispatchTouchEvent", { type: type === "down" ? "touchStart" : type === "up" ? "touchEnd" : "touchMove", touchPoints: type === "up" ? [] : [{ x, y }] } as never);
    else await cdp.send("Input.dispatchMouseEvent", { type: type === "down" ? "mousePressed" : type === "up" ? "mouseReleased" : "mouseMoved", x, y, button: type === "move" ? "none" : "left", buttons: type === "up" ? 0 : 1, clickCount: 1 } as never);
  };
  while (now() < o.max && (await p.evaluate(() => document.querySelector("main")?.dataset.phase)) === "playing") {
    if (left[0] !== undefined && now() >= left[0]) { const s = left.shift(); await p.screenshot({ path: `${o.out}/${String(s).padStart(2, "0")}-${o.w}.png` }); }
    await bot(p, send, now);
  }
  const f = (await p.evaluate(() => (window as never as { __f: number[] }).__f)).sort((a, c) => a - c); const q = (x: number) => Math.round((f[Math.floor(f.length * x)] ?? 0) * 10) / 10;
  await p.waitForTimeout(2300); await p.screenshot({ path: `${o.out}/99-over-${o.w}.png` });
  const score = await p.getByTestId("final-score").textContent({ timeout: 1000 }).catch(() => "still playing");
  console.log(`${o.game} ${o.w}: ${Math.round(now())}s score ${score} | frame ms p50 ${q(0.5)} p95 ${q(0.95)} p99 ${q(0.99)} max ${q(0.999)}`);
  await b.close();
}
