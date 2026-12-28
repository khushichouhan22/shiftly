export type AdminDifficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
export type AdminChoiceRating = "BEST" | "OKAY" | "POOR";
export type AdminColorToken = "peach" | "sky" | "lav" | "lime";

export type AdminContentActionResult<T = undefined> =
  | (T extends undefined
      ? { readonly ok: true; readonly id?: string }
      : { readonly ok: true; readonly data: T })
  | {
      readonly ok: false;
      readonly error: string;
      readonly fieldErrors?: Record<string, string>;
    };

export interface AdminCategoryItem {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly colorToken: AdminColorToken;
  readonly objectKey: string;
  readonly order: number;
  readonly bossName: string | null;
  readonly scenarioCount: number;
  readonly publishedCount: number;
}

export interface AdminScenarioListItem {
  readonly id: string;
  readonly categoryId: string;
  readonly categorySlug: string;
  readonly categoryName: string;
  readonly categoryColorToken: AdminColorToken;
  readonly level: number;
  readonly title: string;
  readonly situation: string;
  readonly difficulty: AdminDifficulty;
  readonly xpReward: number;
  readonly isPublished: boolean;
  readonly stepCount: number;
  readonly attemptCount: number;
  readonly createdAt: string;
}

export interface AdminScenariosDirectoryData {
  readonly categories: readonly AdminCategoryItem[];
  readonly scenarios: readonly AdminScenarioListItem[];
}

export interface AdminScenarioChoiceDetail {
  readonly id: string;
  readonly stepId: string;
  readonly text: string;
  readonly rating: AdminChoiceRating;
  readonly points: number;
  readonly feedback: string;
  readonly nextStepId: string | null;
  readonly answerCount: number;
}

export interface AdminScenarioStepDetail {
  readonly id: string;
  readonly scenarioId: string;
  readonly order: number;
  readonly customerMessage: string;
  readonly answerCount: number;
  readonly choices: readonly AdminScenarioChoiceDetail[];
}

export interface AdminScenarioDetail {
  readonly id: string;
  readonly categoryId: string;
  readonly level: number;
  readonly title: string;
  readonly situation: string;
  readonly difficulty: AdminDifficulty;
  readonly xpReward: number;
  readonly isPublished: boolean;
  readonly attemptCount: number;
  readonly createdAt: string;
  readonly steps: readonly AdminScenarioStepDetail[];
}

export interface AdminPublishedSlotRef {
  readonly id: string;
  readonly title: string;
}

export interface AdminScenarioEditorData {
  readonly scenario: AdminScenarioDetail;
  readonly categories: readonly AdminCategoryItem[];
  /** Keyed by `${categoryId}:${level}` for currently published scenarios. */
  readonly publishedBySlot: Readonly<Record<string, AdminPublishedSlotRef>>;
}

export interface UpdateCategoryInput {
  readonly id: string;
  readonly name: string;
  readonly description: string;
}

export interface CreateScenarioDraftInput {
  readonly title: string;
  readonly categoryId: string;
  readonly level: number;
  readonly difficulty: AdminDifficulty;
  readonly xpReward: number;
  readonly situation: string;
}

export interface SaveScenarioChoiceInput {
  readonly id?: string | null;
  readonly text: string;
  readonly rating: AdminChoiceRating;
  readonly points: number;
  readonly feedback: string;
  readonly nextStepKey: string | null;
}

export interface SaveScenarioStepInput {
  readonly id?: string | null;
  readonly clientKey: string;
  readonly customerMessage: string;
  readonly choices: readonly SaveScenarioChoiceInput[];
}

export interface SaveScenarioInput {
  readonly id: string;
  readonly title: string;
  readonly situation: string;
  readonly categoryId: string;
  readonly level: number;
  readonly difficulty: AdminDifficulty;
  readonly xpReward: number;
  readonly steps: readonly SaveScenarioStepInput[];
}

export interface SetScenarioPublishedInput {
  readonly id: string;
  readonly isPublished: boolean;
}

export interface DeleteScenarioInput {
  readonly id: string;
}
