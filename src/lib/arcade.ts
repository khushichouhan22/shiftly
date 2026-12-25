/** Rules shared by the arcade games, the server and the screens. Pure TypeScript, no I/O. */

export const ARCADE_KEYS = ["shift-rush", "parcel-tower", "calm-cannon"] as const;
export type ArcadeGameKey = (typeof ARCADE_KEYS)[number];

export type ArcadeTone = "lime" | "lav" | "peach" | "sky";

export interface ArcadeGameMeta {
  readonly key: ArcadeGameKey;
  readonly title: string;
  /** With the app's `[highlight]` markup. */
  readonly bracketTitle: string;
  readonly tagline: string;
  /** What it trains, shown as a small chip. */
  readonly skill: string;
  readonly tone: ArcadeTone;
  /** Score needed for one, two and three stars. */
  readonly stars: readonly [number, number, number];
  /** The fastest anyone could score, with room to spare. Above it a result is refused. */
  readonly maxScore: { readonly start: number; readonly perSecond: number };
}

export const ARCADE_GAMES: Readonly<Record<ArcadeGameKey, ArcadeGameMeta>> = {
  "shift-rush": {
    key: "shift-rush",
    title: "Shift Rush",
    bracketTitle: "Shift [Rush]",
    tagline: "Drag every customer to the right desk before they storm out.",
    skill: "Staying calm under pressure",
    tone: "peach",
    stars: [8000, 20000, 33000],
    maxScore: { start: 3000, perSecond: 900 },
  },
  "parcel-tower": {
    key: "parcel-tower",
    title: "Parcel Tower",
    bracketTitle: "Parcel [Tower]",
    tagline: "Drop each parcel dead centre and build into the clouds.",
    skill: "Focus and timing",
    tone: "sky",
    stars: [300, 900, 2200],
    maxScore: { start: 500, perSecond: 450 },
  },
  "calm-cannon": {
    key: "calm-cannon",
    title: "Calm Cannon",
    bracketTitle: "Calm [Cannon]",
    tagline: "Match three moods and pop the anger before it reaches your desk.",
    skill: "Reading moods quickly",
    tone: "lav",
    stars: [5000, 18000, 40000],
    maxScore: { start: 3000, perSecond: 900 },
  },
};

export type ArcadeStars = 0 | 1 | 2 | 3;

/** XP for a finished run, by stars. Small on purpose: training stays the main way to level up. */
export const ARCADE_XP: Readonly<Record<ArcadeStars, number>> = { 0: 2, 1: 5, 2: 10, 3: 15 };
/** The most XP all arcade games together can give in one day. */
export const ARCADE_DAILY_XP_CAP = 45;
/** A run shorter than this never counts (someone calling the server directly). */
export const ARCADE_MIN_RUN_SECONDS = 5;
/** A run left open longer than this is thrown away. */
export const ARCADE_MAX_RUN_SECONDS = 60 * 60;

export function isArcadeGameKey(key: string): key is ArcadeGameKey {
  return (ARCADE_KEYS as readonly string[]).includes(key);
}

export function starsForScore(game: ArcadeGameKey, score: number): ArcadeStars {
  const [one, two, three] = ARCADE_GAMES[game].stars;
  if (score >= three) return 3;
  if (score >= two) return 2;
  if (score >= one) return 1;
  return 0;
}

/** Points still missing for the next star, or null with all three. */
export function toNextStar(game: ArcadeGameKey, score: number): number | null {
  const next = ARCADE_GAMES[game].stars.find((s) => score < s);
  return next === undefined ? null : next - score;
}

/** XP for a run after the daily limit. */
export function arcadeXp(game: ArcadeGameKey, score: number, xpToday: number): number {
  const left = Math.max(0, ARCADE_DAILY_XP_CAP - xpToday);
  return Math.min(left, ARCADE_XP[starsForScore(game, score)]);
}

export type RunCheck = { readonly ok: true } | { readonly ok: false; readonly reason: "too-short" | "expired" | "score" };

/** Is this score possible in the time between start and finish, both measured by the server? */
export function checkRun(game: ArcadeGameKey, score: number, seconds: number): RunCheck {
  if (seconds < ARCADE_MIN_RUN_SECONDS) return { ok: false, reason: "too-short" };
  if (seconds > ARCADE_MAX_RUN_SECONDS) return { ok: false, reason: "expired" };
  const { start, perSecond } = ARCADE_GAMES[game].maxScore;
  if (!Number.isInteger(score) || score < 0 || score > start + perSecond * seconds) {
    return { ok: false, reason: "score" };
  }
  return { ok: true };
}

export interface ArcadeBoardRow {
  readonly rank: number;
  readonly userId: string;
  readonly name: string;
  readonly avatarKey: string;
  readonly score: number;
  readonly isMe: boolean;
}

export interface ArcadeGameSummary {
  readonly key: ArcadeGameKey;
  /** The viewer's best score ever, 0 before the first run. */
  readonly best: number;
  readonly plays: number;
  /** Best score per teammate this week: the top five, plus the viewer when further down. */
  readonly board: readonly ArcadeBoardRow[];
}

export interface ArcadeData {
  readonly avatarKey: string;
  readonly xpToday: number;
  readonly games: readonly ArcadeGameSummary[];
}

export interface ArcadeRunResult {
  readonly score: number;
  readonly stars: ArcadeStars;
  readonly xpEarned: number;
  /** All of today's arcade XP is used up. */
  readonly capReached: boolean;
  readonly best: number;
  readonly isNewBest: boolean;
  readonly board: readonly ArcadeBoardRow[];
}

/** Ranks best scores: the top `size`, plus the viewer's own row when it is further down. */
export function buildBoard(
  rows: readonly { readonly userId: string; readonly name: string; readonly avatarKey: string; readonly score: number }[],
  viewerId: string,
  size = 5,
): ArcadeBoardRow[] {
  const ranked = [...rows]
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .map((r, i) => ({ ...r, rank: i + 1, isMe: r.userId === viewerId }));
  const top = ranked.slice(0, size);
  const me = ranked.find((r) => r.isMe);
  return me && me.rank > size ? [...top, me] : top;
}
