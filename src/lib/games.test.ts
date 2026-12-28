import { describe, expect, it } from "vitest";
import {
  GAMES_DAILY_XP_CAP,
  MINI_GAMES,
  blitzMultiplier,
  checkMiniGameRun,
  chestRewardForDay,
  clampMood,
  isMiniGameKey,
  isSkillMiniGameKey,
  miniGameXp,
  rawMiniGameXp,
} from "./games";

describe("games helpers", () => {
  it("recognizes valid mini-game and skill mini-game keys", () => {
    for (const game of MINI_GAMES) {
      expect(isMiniGameKey(game.key)).toBe(true);
    }
    expect(isSkillMiniGameKey("ticket-blitz")).toBe(true);
    expect(isSkillMiniGameKey("streak-chest")).toBe(false);
    expect(isMiniGameKey("unknown-game")).toBe(false);
  });

  it("scales blitz combo multiplier cleanly", () => {
    expect(blitzMultiplier(0)).toBe(1);
    expect(blitzMultiplier(1)).toBe(1);
    expect(blitzMultiplier(2)).toBe(2);
    expect(blitzMultiplier(3)).toBe(2);
    expect(blitzMultiplier(4)).toBe(3);
    expect(blitzMultiplier(9)).toBe(3);
  });

  it("clamps mood between 0 and 100", () => {
    expect(clampMood(-15)).toBe(0);
    expect(clampMood(42.6)).toBe(43);
    expect(clampMood(140)).toBe(100);
  });

  it("decides mini-game XP on the server and enforces daily cap", () => {
    expect(rawMiniGameXp("ticket-blitz", 200)).toBe(35);
    expect(rawMiniGameXp("ticket-blitz", 500)).toBe(35);
    expect(rawMiniGameXp("ticket-blitz", 0)).toBe(0);
    expect(rawMiniGameXp("tone-match", 3)).toBe(20);

    expect(miniGameXp("ticket-blitz", 200, 0)).toBe(35);
    expect(miniGameXp("ticket-blitz", 200, GAMES_DAILY_XP_CAP - 10)).toBe(10);
    expect(miniGameXp("ticket-blitz", 200, GAMES_DAILY_XP_CAP)).toBe(0);
  });

  it("validates run duration and plausible score bounds", () => {
    expect(checkMiniGameRun("tone-match", 5, 1)).toEqual({ ok: false, reason: "too-short" });
    expect(checkMiniGameRun("tone-match", 5, 4000)).toEqual({ ok: false, reason: "expired" });
    expect(checkMiniGameRun("tone-match", 6, 30)).toEqual({ ok: false, reason: "score" });
    expect(checkMiniGameRun("tone-match", -1, 30)).toEqual({ ok: false, reason: "score" });
    expect(checkMiniGameRun("tone-match", 2.5, 30)).toEqual({ ok: false, reason: "score" });
    expect(checkMiniGameRun("tone-match", 4, 30)).toEqual({ ok: true });
    expect(checkMiniGameRun("ticket-blitz", 99_999, 10)).toEqual({ ok: false, reason: "score" });
    expect(checkMiniGameRun("ticket-blitz", 180, 20)).toEqual({ ok: true });
  });

  it("computes deterministic daily streak chest reward without a shield", () => {
    const a = chestRewardForDay(3, "2026-12-03");
    const b = chestRewardForDay(3, "2026-12-03");
    expect(a).toEqual(b);
    expect(a.xp).toBeGreaterThanOrEqual(20);
    expect(a.xp).toBeLessThanOrEqual(45);
    expect("grantsShield" in a).toBe(false);
  });
});
