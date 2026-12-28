import type { CelebrationEvent } from "@/lib/celebrations";
import type { CompleteMiniGameResult, SkillMiniGameKey } from "@/lib/games";

export type StartMiniGameRunResponse =
  | { readonly ok: true; readonly runId: string }
  | { readonly ok: false; readonly error: string };

export type StartMiniGameRunFn = (
  gameKey: SkillMiniGameKey,
) => Promise<StartMiniGameRunResponse>;

export type FinishMiniGamePayload = {
  readonly runId: string;
  readonly score: number;
};

export type FinishMiniGameResponse =
  | {
      readonly ok: true;
      readonly result: CompleteMiniGameResult;
      readonly celebrations: readonly CelebrationEvent[];
    }
  | {
      readonly ok: false;
      readonly error: string;
      readonly canRetry: boolean;
    };

export type FinishMiniGameFn = (
  payload: FinishMiniGamePayload,
) => Promise<FinishMiniGameResponse>;

export type ClaimStreakChestResponse =
  | {
      readonly ok: true;
      readonly result: CompleteMiniGameResult;
      readonly celebrations: readonly CelebrationEvent[];
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export type ClaimStreakChestFn = () => Promise<ClaimStreakChestResponse>;
