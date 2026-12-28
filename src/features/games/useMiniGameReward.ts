"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCelebrate } from "@/features/celebrations";
import type { SkillMiniGameKey } from "@/lib/games";
import type {
  FinishMiniGameFn,
  StartMiniGameRunFn,
  StartMiniGameRunResponse,
} from "./types";

export function useMiniGameReward(options: {
  gameKey: SkillMiniGameKey;
  autoStart?: boolean;
  onStart: StartMiniGameRunFn;
  onFinish: FinishMiniGameFn;
}) {
  const { gameKey, autoStart = false, onStart, onFinish } = options;
  const celebrate = useCelebrate();
  const [saving, setSaving] = useState(false);
  const [xpEarned, setXpEarned] = useState<number | null>(null);
  const [capReached, setCapReached] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const runPromiseRef = useRef<Promise<StartMiniGameRunResponse> | null>(null);
  const attemptSeqRef = useRef(0);

  const beginRun = useCallback(() => {
    attemptSeqRef.current += 1;
    const promise = Promise.resolve(onStart(gameKey)).catch(() => ({
      ok: false as const,
      error: "Could not start mini-game run.",
    }));
    runPromiseRef.current = promise;
    return promise;
  }, [gameKey, onStart]);

  useEffect(() => {
    if (!autoStart) return;
    void beginRun();
  }, [autoStart, beginRun]);

  const submitScore = useCallback(
    async (score: number) => {
      const seq = attemptSeqRef.current;
      setSaving(true);
      setSaveError(null);
      try {
        const started = await (runPromiseRef.current ?? beginRun());
        if (attemptSeqRef.current !== seq) return null;
        if (!started.ok) {
          setSaveError(started.error);
          return null;
        }
        const res = await onFinish({ runId: started.runId, score });
        if (attemptSeqRef.current !== seq) return null;
        if (!res.ok) {
          setSaveError(res.error);
          return null;
        }
        setXpEarned(res.result.xpEarned);
        setCapReached(Boolean(res.result.capReached));
        if (res.celebrations.length > 0) {
          celebrate(res.celebrations);
        }
        return res.result;
      } catch (err) {
        if (attemptSeqRef.current === seq) {
          setSaveError(
            err instanceof Error ? err.message : "Could not save reward",
          );
        }
        return null;
      } finally {
        if (attemptSeqRef.current === seq) {
          setSaving(false);
        }
      }
    },
    [beginRun, celebrate, onFinish],
  );

  const resetReward = useCallback(
    (startNew = autoStart) => {
      setSaving(false);
      setXpEarned(null);
      setCapReached(false);
      setSaveError(null);
      runPromiseRef.current = null;
      if (startNew) {
        void beginRun();
      }
    },
    [autoStart, beginRun],
  );

  return {
    saving,
    xpEarned,
    capReached,
    saveError,
    beginRun,
    submitScore,
    resetReward,
  };
}
