import { PEOPLE } from "@/data/mock/data";
import { grantXp, identityFor, state } from "@/data/mock/state";
import {
  ARCADE_GAMES,
  ARCADE_KEYS,
  arcadeXp,
  buildBoard,
  checkRun,
  starsForScore,
  type ArcadeBoardRow,
  type ArcadeGameKey,
} from "@/lib/arcade";
import { getStartOfDayIST } from "@/server/leaderboard/ranking";
import type { ArcadeStore } from "./types";

interface MockRun {
  id: string;
  userId: string;
  game: ArcadeGameKey;
  startedAt: number;
  finishedAt: number | null;
  score: number;
  xp: number;
}

const shared = globalThis as { __shiftlyMockArcade?: { runs: Map<string, MockRun>; seq: number } };
const mem = (shared.__shiftlyMockArcade ??= { runs: new Map(), seq: 0 });

export function resetMockArcade(): void {
  mem.runs.clear();
  mem.seq = 0;
}

function finished(userId: string, game?: ArcadeGameKey): MockRun[] {
  return [...mem.runs.values()].filter((r) => r.userId === userId && r.finishedAt !== null && (!game || r.game === game));
}

function xpToday(userId: string): number {
  const from = getStartOfDayIST().getTime();
  return finished(userId).reduce((sum, r) => ((r.finishedAt ?? 0) >= from ? sum + r.xp : sum), 0);
}

function bestOf(userId: string, game: ArcadeGameKey): number {
  return finished(userId, game).reduce((max, r) => Math.max(max, r.score), 0);
}

/** Sample teammates get steady scores around the two star mark. */
function board(userId: string, game: ArcadeGameKey): ArcadeBoardRow[] {
  const two = ARCADE_GAMES[game].stars[1];
  const me = identityFor(userId);
  const mates = PEOPLE.filter((p) => p.id !== userId && p.teamName === state.user.teamName)
    .slice(0, 4)
    .map((p, i) => ({
      userId: p.id,
      name: p.name,
      avatarKey: p.avatarKey,
      score: Math.round((two * (1.5 - i * 0.32)) / 10) * 10,
    }));
  const best = bestOf(userId, game);
  return buildBoard(best > 0 ? [...mates, { userId, name: me.name, avatarKey: me.avatarKey, score: best }] : mates, userId);
}

export const mockArcadeStore: ArcadeStore = {
  async load(userId) {
    return {
      xpToday: xpToday(userId),
      games: ARCADE_KEYS.map((key) => ({
        key,
        best: bestOf(userId, key),
        plays: finished(userId, key).length,
        board: board(userId, key),
      })),
    };
  },

  async start(userId, game) {
    for (const r of mem.runs.values()) {
      if (r.userId === userId && r.game === game && r.finishedAt === null) mem.runs.delete(r.id);
    }
    const id = `run-${++mem.seq}`;
    mem.runs.set(id, { id, userId, game, startedAt: Date.now(), finishedAt: null, score: 0, xp: 0 });
    return id;
  },

  async finish(userId, runId, score) {
    const run = mem.runs.get(runId);
    if (!run || run.userId !== userId) return { ok: false, reason: "not-found" };
    const before = finished(userId, run.game)
      .filter((r) => r.id !== runId)
      .reduce((max, r) => Math.max(max, r.score), 0);
    if (run.finishedAt !== null) {
      if (run.score !== score) return { ok: false, reason: "not-found" };
      return {
        ok: true,
        result: {
          score,
          stars: starsForScore(run.game, score),
          xpEarned: run.xp,
          capReached: run.xp < arcadeXp(run.game, score, 0),
          best: Math.max(before, score),
          isNewBest: score > before,
          board: board(userId, run.game),
        },
      };
    }
    const check = checkRun(run.game, score, (Date.now() - run.startedAt) / 1000);
    if (!check.ok) return check;

    const today = xpToday(userId);
    const xp = arcadeXp(run.game, score, today);
    run.finishedAt = Date.now();
    run.score = score;
    run.xp = xp;
    const leveledUp = grantXp(xp);
    return {
      ok: true,
      leveledUp,
      result: {
        score,
        stars: starsForScore(run.game, score),
        xpEarned: xp,
        capReached: xp < arcadeXp(run.game, score, 0),
        best: Math.max(before, score),
        isNewBest: score > before,
        board: board(userId, run.game),
      },
    };
  },
};
