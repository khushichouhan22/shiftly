import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetMockState } from "@/data/mock";
import { state } from "@/data/mock/state";
import { ARCADE_DAILY_XP_CAP, ARCADE_GAMES, ARCADE_XP } from "@/lib/arcade";
import { mockArcadeStore as store, resetMockArcade } from "./mock-store";

const ME = "u-me";
const TOP = ARCADE_GAMES["shift-rush"].stars[2];

async function play(score: number, seconds = 60, userId = ME) {
  const id = await store.start(userId, "shift-rush");
  vi.advanceTimersByTime(seconds * 1000);
  return { id, out: await store.finish(userId, id, score) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-25T06:00:00Z"));
  resetMockState();
  resetMockArcade();
});
afterEach(() => vi.useRealTimers());

describe("arcade runs", () => {
  it("gives XP decided by the server and remembers the best score", async () => {
    const before = state.user.xp;
    const { out } = await play(TOP);
    expect(out).toMatchObject({ ok: true, result: { stars: 3, xpEarned: ARCADE_XP[3], isNewBest: true, best: TOP } });
    expect(state.user.xp).toBe(before + ARCADE_XP[3]);

    const second = await play(100);
    expect(second.out).toMatchObject({ ok: true, result: { isNewBest: false, best: TOP } });
  });

  it("pays a run only once, and a retry returns the same result", async () => {
    const { id, out } = await play(TOP);
    const xp = state.user.xp;
    const again = await store.finish(ME, id, TOP);
    expect(again).toMatchObject({ ok: true, result: { xpEarned: out.ok ? out.result.xpEarned : -1 } });
    expect(state.user.xp).toBe(xp);
    expect(await store.finish(ME, id, TOP + 100)).toEqual({ ok: false, reason: "not-found" });
  });

  it("stops at the daily limit, and starts again the next day", async () => {
    const before = state.user.xp;
    for (let i = 0; i < 6; i++) await play(TOP);
    expect(state.user.xp - before).toBe(ARCADE_DAILY_XP_CAP);
    expect((await play(TOP)).out).toMatchObject({ ok: true, result: { xpEarned: 0, capReached: true } });

    vi.setSystemTime(new Date("2026-12-26T06:00:00Z"));
    expect((await play(TOP)).out).toMatchObject({ ok: true, result: { xpEarned: ARCADE_XP[3], capReached: false } });
  });

  it("preserves capReached and accurate isNewBest when retrying a finished run", async () => {
    for (let i = 0; i < 3; i++) await play(TOP);
    // 3 * 15 = 45 XP reached. Next run gets 0 XP (capReached: true), tied score.
    const { id, out } = await play(TOP);
    expect(out).toMatchObject({ ok: true, result: { xpEarned: 0, capReached: true, isNewBest: false } });

    const retried = await store.finish(ME, id, TOP);
    expect(retried).toMatchObject({ ok: true, result: { xpEarned: 0, capReached: true, isNewBest: false } });
  });

  it("refuses impossible scores, quick finishes and other people's runs", async () => {
    const before = state.user.xp;
    expect((await play(9_000_000)).out).toEqual({ ok: false, reason: "score" });
    expect((await play(100, 1)).out).toEqual({ ok: false, reason: "too-short" });
    const id = await store.start(ME, "shift-rush");
    vi.advanceTimersByTime(60_000);
    expect(await store.finish("u-other", id, 100)).toEqual({ ok: false, reason: "not-found" });
    expect(state.user.xp).toBe(before);
  });

  it("puts the player on the team board", async () => {
    expect((await store.load(ME)).games[0]?.board.some((r) => r.isMe)).toBe(false);
    await play(TOP);
    const board = (await store.load(ME)).games[0]?.board ?? [];
    expect(board[0]).toMatchObject({ isMe: true, rank: 1, score: TOP });
    expect(board.length).toBeGreaterThan(2);
  });
});
