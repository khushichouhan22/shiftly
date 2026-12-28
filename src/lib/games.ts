/**
 * Pure mini-game definitions and scoring helpers shared by frontend and server.
 * No framework, no I/O, no clock access.
 */
import type { GameObjectName } from "@/assets/objects";
import type { ColorToken } from "./types";

export const MINI_GAME_SKILL_KEYS = [
  "ticket-blitz",
  "fix-the-reply",
  "calm-the-meter",
  "tone-match",
] as const;

export type SkillMiniGameKey = (typeof MINI_GAME_SKILL_KEYS)[number];

export const MINI_GAME_KEYS = [
  ...MINI_GAME_SKILL_KEYS,
  "streak-chest",
] as const;

export type MiniGameKey = (typeof MINI_GAME_KEYS)[number];

export function isSkillMiniGameKey(value: string): value is SkillMiniGameKey {
  return (MINI_GAME_SKILL_KEYS as readonly string[]).includes(value);
}

export function isMiniGameKey(value: string): value is MiniGameKey {
  return (MINI_GAME_KEYS as readonly string[]).includes(value);
}

export interface MiniGameMeta {
  readonly key: MiniGameKey;
  readonly title: string;
  readonly bracketTitle: string;
  readonly tagline: string;
  readonly skillLabel: string;
  readonly durationLabel: string;
  readonly tone: ColorToken;
  readonly objectKey: GameObjectName;
  readonly maxXp: number;
}

export const MINI_GAMES: readonly MiniGameMeta[] = [
  {
    key: "ticket-blitz",
    title: "Ticket Blitz",
    bracketTitle: "Ticket [Blitz]",
    tagline: "60-second rush hour! Route each customer ticket before the clock hits zero.",
    skillLabel: "Speed & triage",
    durationLabel: "60 sec",
    tone: "peach",
    objectKey: "rocket",
    maxXp: 35,
  },
  {
    key: "fix-the-reply",
    title: "Fix the Reply",
    bracketTitle: "Fix the [reply]",
    tagline: "Spot the rookie mistake in a draft response and swap in a pro fix.",
    skillLabel: "Policy & clarity",
    durationLabel: "4 rounds",
    tone: "sky",
    objectKey: "puzzle",
    maxXp: 30,
  },
  {
    key: "calm-the-meter",
    title: "Calm the Meter",
    bracketTitle: "Calm the [meter]",
    tagline: "3-turn de-escalation puzzle. Lift an angry caller from red to calm.",
    skillLabel: "De-escalation",
    durationLabel: "3 turns",
    tone: "lav",
    objectKey: "cloud",
    maxXp: 35,
  },
  {
    key: "tone-match",
    title: "Tone Match",
    bracketTitle: "Tone [Match]",
    tagline: "Read the customer's mood and pick the reply with the exact right vibe.",
    skillLabel: "Empathy & tone",
    durationLabel: "5 rounds",
    tone: "lime",
    objectKey: "bubble",
    maxXp: 30,
  },
  {
    key: "streak-chest",
    title: "Streak Chest",
    bracketTitle: "Streak [Chest]",
    tagline: "Pop open today's mystery shift box for bonus XP.",
    skillLabel: "Daily consistency",
    durationLabel: "1 / day",
    tone: "peach",
    objectKey: "gift",
    maxXp: 45,
  },
] as const;

/** Daily XP limit shared across the 4 skill mini-games. Streak Chest is separate (1/day). */
export const GAMES_DAILY_XP_CAP = 60;
/** Minimum elapsed run time in seconds before a score can earn XP. */
export const GAMES_MIN_RUN_SECONDS = 5;
/** Maximum elapsed run time in seconds before an open run expires. */
export const GAMES_MAX_RUN_SECONDS = 60 * 60;

interface SkillGameRule {
  readonly minScore: number;
  readonly fullScore: number;
  readonly maxScore: { readonly start: number; readonly perSecond: number };
}

const SKILL_GAME_RULES: Readonly<Record<SkillMiniGameKey, SkillGameRule>> = {
  "ticket-blitz": {
    minScore: 0,
    fullScore: 200,
    maxScore: { start: 60, perSecond: 60 },
  },
  "fix-the-reply": {
    minScore: 0,
    fullScore: 4,
    maxScore: { start: 4, perSecond: 0 },
  },
  "calm-the-meter": {
    minScore: 25,
    fullScore: 100,
    maxScore: { start: 100, perSecond: 0 },
  },
  "tone-match": {
    minScore: 0,
    fullScore: 5,
    maxScore: { start: 5, perSecond: 0 },
  },
};

export function getMiniGameMeta(key: MiniGameKey): MiniGameMeta {
  const found = MINI_GAMES.find((g) => g.key === key);
  if (found) return found;
  return MINI_GAMES[0]!;
}

/** Combo multiplier for Ticket Blitz based on consecutive correct answers. */
export function blitzMultiplier(combo: number): 1 | 2 | 3 {
  if (combo >= 4) return 3;
  if (combo >= 2) return 2;
  return 1;
}

/** Clamp mood meter between 0 and 100. */
export function clampMood(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Deterministic daily Streak Chest reward so client & server agree. */
export function chestRewardForDay(
  streakDays: number,
  dateIso: string,
): { readonly xp: number } {
  let hash = 0;
  for (let i = 0; i < dateIso.length; i++) {
    hash = (hash * 31 + dateIso.charCodeAt(i)) % 1000;
  }
  const baseRoll = 20 + (hash % 4) * 5; // 20, 25, 30, or 35
  const streakBonus = Math.min(10, Math.max(0, streakDays) * 2);
  return {
    xp: Math.min(45, baseRoll + streakBonus),
  };
}

export type MiniGameRunCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "too-short" | "expired" | "score" };

/** Validates whether a mini-game score is plausible given server-measured run duration. */
export function checkMiniGameRun(
  game: SkillMiniGameKey,
  score: number,
  seconds: number,
): MiniGameRunCheck {
  if (seconds < GAMES_MIN_RUN_SECONDS) return { ok: false, reason: "too-short" };
  if (seconds > GAMES_MAX_RUN_SECONDS) return { ok: false, reason: "expired" };
  const { maxScore } = SKILL_GAME_RULES[game];
  if (
    !Number.isInteger(score) ||
    score < 0 ||
    score > maxScore.start + maxScore.perSecond * seconds
  ) {
    return { ok: false, reason: "score" };
  }
  return { ok: true };
}

/** Raw XP for a skill mini-game run before applying the daily cap. */
export function rawMiniGameXp(game: SkillMiniGameKey, score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  const meta = getMiniGameMeta(game);
  const rule = SKILL_GAME_RULES[game];
  const ratio = Math.min(
    1,
    Math.max(0, (score - rule.minScore) / Math.max(1, rule.fullScore - rule.minScore)),
  );
  const minParticipation = 5;
  return Math.min(
    meta.maxXp,
    Math.round(minParticipation + (meta.maxXp - minParticipation) * ratio),
  );
}

/** Server-decided XP for a finished skill mini-game run after applying the daily cap. */
export function miniGameXp(
  game: SkillMiniGameKey,
  score: number,
  xpToday: number,
): number {
  const left = Math.max(0, GAMES_DAILY_XP_CAP - Math.max(0, xpToday));
  return Math.min(left, rawMiniGameXp(game, score));
}

export interface TeamGoalSummary {
  readonly teamName: string;
  readonly weeklyXp: number;
  readonly targetXp: number;
  readonly memberCount: number;
  readonly topContributor: string | null;
}

export interface GamesHubSummary {
  readonly userXp: number;
  readonly userLevel: number;
  readonly streakDays: number;
  readonly chestClaimedToday: boolean;
  readonly playsToday: number;
  readonly xpToday: number;
  readonly teamGoal: TeamGoalSummary;
}

export interface CompleteMiniGameResult {
  readonly xpEarned: number;
  readonly totalXp: number;
  readonly level: number;
  readonly capReached?: boolean;
  readonly alreadyClaimed?: boolean;
}
