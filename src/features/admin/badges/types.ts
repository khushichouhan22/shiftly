export type BadgeActionResult<T = undefined> =
  | (T extends undefined
      ? { readonly ok: true; readonly id?: string }
      : { readonly ok: true; readonly data: T })
  | {
      readonly ok: false;
      readonly error: string;
      readonly fieldErrors?: Record<string, string>;
    };

export type BadgeRuleType =
  | "scenarios_completed"
  | "perfect_scores"
  | "streak_days"
  | "category_stars"
  | "boss_wins"
  | "team_assignments";

export interface AdminBadgeRow {
  readonly id: string;
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly objectKey: string;
  readonly ruleType: string;
  readonly ruleValue: number;
  readonly earnedCount: number;
  readonly createdAt: string;
}

export interface AdminBadgesData {
  readonly badges: readonly AdminBadgeRow[];
}

export interface CreateBadgeInput {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly objectKey: string;
  readonly ruleType: string;
  readonly ruleValue: number;
}

export interface UpdateBadgeInput {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly objectKey: string;
  readonly ruleType: string;
  readonly ruleValue: number;
}

export interface DeleteBadgeInput {
  readonly id: string;
}
