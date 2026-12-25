import { describe, expect, it } from "vitest";
import {
  ARCADE_DAILY_XP_CAP,
  ARCADE_GAMES,
  ARCADE_KEYS,
  ARCADE_XP,
  arcadeXp,
  buildBoard,
  checkRun,
  isArcadeGameKey,
  starsForScore,
  toNextStar,
} from "./arcade";

describe("arcade stars and XP", () => {
  it("has rising star scores for every game", () => {
    for (const key of ARCADE_KEYS) {
      const [a, b, c] = ARCADE_GAMES[key].stars;
      expect(a).toBeLessThan(b);
      expect(b).toBeLessThan(c);
      expect(starsForScore(key, 0)).toBe(0);
      expect(starsForScore(key, a - 1)).toBe(0);
      expect(starsForScore(key, a)).toBe(1);
      expect(starsForScore(key, b)).toBe(2);
      expect(starsForScore(key, c)).toBe(3);
    }
  });

  it("says how far the next star is", () => {
    const [a, , c] = ARCADE_GAMES["shift-rush"].stars;
    expect(toNextStar("shift-rush", a - 10)).toBe(10);
    expect(toNextStar("shift-rush", c)).toBeNull();
  });

  it("never gives more than the daily limit", () => {
    const top = ARCADE_GAMES["parcel-tower"].stars[2];
    expect(arcadeXp("parcel-tower", top, 0)).toBe(ARCADE_XP[3]);
    expect(arcadeXp("parcel-tower", top, ARCADE_DAILY_XP_CAP - 4)).toBe(4);
    expect(arcadeXp("parcel-tower", top, ARCADE_DAILY_XP_CAP)).toBe(0);
    expect(arcadeXp("parcel-tower", top, ARCADE_DAILY_XP_CAP + 50)).toBe(0);
  });
});

describe("checkRun", () => {
  it("accepts a three star run of normal length", () => {
    for (const key of ARCADE_KEYS) expect(checkRun(key, ARCADE_GAMES[key].stars[2], 60)).toEqual({ ok: true });
  });

  it("refuses runs that are too short, too old or impossible", () => {
    expect(checkRun("shift-rush", 100, 1)).toEqual({ ok: false, reason: "too-short" });
    expect(checkRun("shift-rush", 100, 999_999)).toEqual({ ok: false, reason: "expired" });
    expect(checkRun("shift-rush", 9_999_999, 60)).toEqual({ ok: false, reason: "score" });
    expect(checkRun("shift-rush", -5, 60)).toEqual({ ok: false, reason: "score" });
    expect(checkRun("shift-rush", 10.5, 60)).toEqual({ ok: false, reason: "score" });
    expect(checkRun("shift-rush", Number.NaN, 60)).toEqual({ ok: false, reason: "score" });
  });
});

describe("buildBoard", () => {
  const rows = ["a", "b", "c", "d", "e", "f", "g"].map((id, i) => ({ userId: id, name: id, avatarKey: "buddy-1", score: 700 - i * 100 }));

  it("ranks by score and keeps the top five", () => {
    const board = buildBoard([...rows].reverse(), "a");
    expect(board.map((r) => r.userId)).toEqual(["a", "b", "c", "d", "e"]);
    expect(board[0]).toMatchObject({ rank: 1, isMe: true });
  });

  it("adds the viewer when they are further down", () => {
    const board = buildBoard(rows, "g");
    expect(board).toHaveLength(6);
    expect(board[5]).toMatchObject({ userId: "g", rank: 7, isMe: true });
  });
});

it("knows its own keys only", () => {
  expect(isArcadeGameKey("shift-rush")).toBe(true);
  expect(isArcadeGameKey("toString")).toBe(false);
});
