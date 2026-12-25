import { computeLayout } from "@/features/arcade/shift-rush/layout";
import type { World } from "@/features/arcade/shift-rush/logic";
import { play } from "./lib";
const [port = "3220", out = "D:/shiftly-wt/sr1", w = "390", cpu = "1", shots = "3,12,30,50,70", max = "100", slow = "0"] = process.argv.slice(2);
const W = +w, H = W < 800 ? 844 : 900;
void play({ game: "shift-rush", w: W, h: H, out, port, cpu: +cpu, shots: shots.split(",").map(Number), max: +max }, async (p, send) => {
  const { world, top } = await p.evaluate(() => { const x = (window as never as { __arcade: World }).__arcade; const { rng: _r, events: _e, ...rest } = x; return { world: JSON.parse(JSON.stringify(rest)) as World, top: Number.parseFloat(getComputedStyle(document.querySelector("canvas")!).getPropertyValue("--arcade-top")) }; });
  const L = computeLayout(W, H, top);
  let from: { x: number; y: number } | null = null; let to = "";
  if (world.boss?.state === "waiting") { from = { x: L.bossHome.x, y: L.bossHome.y - L.bossSize * 0.46 }; to = world.boss.needs[world.boss.step] ?? ""; }
  else {
    const wait = world.customers.filter((c) => c.state === "waiting").sort((a, b) => a.patience - b.patience);
    const c = wait.find((x) => { const d = world.desks[x.need]; return d.serving === null || d.queued === null; });
    if (c) { const s = L.spots[c.spot]!; from = { x: s.x, y: s.y - L.custSize * 0.4 }; to = c.need; }
  }
  if (!from) return void (await p.waitForTimeout(80));
  const st = L.stations[to as "parcel"]; await send("down", from.x, from.y);
  for (let i = 1; i <= 6; i++) { await send("move", from.x + ((st.cx - from.x) * i) / 6, from.y + ((st.cy - from.y) * i) / 6); await p.waitForTimeout(16); }
  await send("up", st.cx, st.cy); await p.waitForTimeout(+slow || 60);
});
