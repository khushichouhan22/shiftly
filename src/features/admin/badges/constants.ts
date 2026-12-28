import { GAME_OBJECT_NAMES, type GameObjectName } from "@/components/ui";
import type { BadgeRuleType } from "./types";

export interface BadgeRuleOption {
  readonly value: BadgeRuleType;
  readonly label: string;
  readonly unitLabel: string;
  readonly description: string;
}

/**
 * Exact cases handled by `evaluateBadgeRule` in `src/server/progress/award.ts`.
 */
export const BADGE_RULE_OPTIONS: readonly BadgeRuleOption[] = [
  {
    value: "scenarios_completed",
    label: "Scenarios completed",
    unitLabel: "scenarios",
    description: "Total finished guided training scenarios.",
  },
  {
    value: "perfect_scores",
    label: "Perfect scores",
    unitLabel: "3-star runs",
    description: "Finished scenarios that earned 3 stars.",
  },
  {
    value: "streak_days",
    label: "Streak days",
    unitLabel: "days",
    description: "Best daily activity streak reached.",
  },
  {
    value: "category_stars",
    label: "Category stars",
    unitLabel: "stars in a category",
    description: "Highest combined stars earned in any single category.",
  },
  {
    value: "boss_wins",
    label: "Boss wins",
    unitLabel: "wins",
    description: "Live AI boss calls won.",
  },
  {
    value: "team_assignments",
    label: "Team assignments",
    unitLabel: "assignments",
    description: "Team assignments rule (defined in evaluator; pending assignment hook).",
  },
];

const RULE_OPTION_MAP = new Map<string, BadgeRuleOption>(
  BADGE_RULE_OPTIONS.map((opt) => [opt.value, opt]),
);

export function getBadgeRuleOption(ruleType: string): BadgeRuleOption | null {
  return RULE_OPTION_MAP.get(ruleType) ?? null;
}

export function formatBadgeRuleSummary(ruleType: string, ruleValue: number): string {
  const opt = getBadgeRuleOption(ruleType);
  const label = opt?.label ?? ruleType;
  const unit = opt?.unitLabel ?? "total";
  const shown = ruleValue === 1 ? unit.replace(/(scenario|run|day|star|win|assignment)s\b/, "$1") : unit;
  return `${label}: ${ruleValue} ${shown}`;
}

export function isKnownGameObject(key: string): key is GameObjectName {
  return (GAME_OBJECT_NAMES as readonly string[]).includes(key);
}

export function resolveGameObject(key: string): GameObjectName {
  return isKnownGameObject(key) ? key : "medal";
}

function titleCaseWord(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export const BADGE_OBJECT_OPTIONS: readonly {
  readonly value: GameObjectName;
  readonly label: string;
}[] = GAME_OBJECT_NAMES.map((name) => ({
  value: name,
  label: titleCaseWord(name),
}));
