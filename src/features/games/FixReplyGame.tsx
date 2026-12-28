"use client";

import { useState } from "react";
import {
  Button,
  Card,
  ChatBubble,
  Chip,
  ChoiceCard,
  StepDots,
  cn,
} from "@/components/ui";
import { FIX_REPLY_ROUNDS } from "./data";
import { GameResultCard } from "./GameResultCard";
import type { FinishMiniGameFn, StartMiniGameRunFn } from "./types";
import { useMiniGameReward } from "./useMiniGameReward";

type Step = "spot" | "fix" | "done";

export function FixReplyGame({
  onStart,
  onFinish,
}: {
  onStart: StartMiniGameRunFn;
  onFinish: FinishMiniGameFn;
}) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [step, setStep] = useState<Step>("spot");
  const [spottedId, setSpottedId] = useState<string | null>(null);
  const [spottedWrongOnce, setSpottedWrongOnce] = useState(false);
  const [pickedOptionId, setPickedOptionId] = useState<string | null>(null);
  const [perfectRounds, setPerfectRounds] = useState(0);

  const {
    saving,
    xpEarned,
    capReached,
    saveError,
    submitScore,
    resetReward,
  } = useMiniGameReward({
    gameKey: "fix-the-reply",
    autoStart: true,
    onStart,
    onFinish,
  });

  const round = FIX_REPLY_ROUNDS[roundIdx];
  const totalRounds = FIX_REPLY_ROUNDS.length;

  const restart = () => {
    resetReward(true);
    setRoundIdx(0);
    setStep("spot");
    setSpottedId(null);
    setSpottedWrongOnce(false);
    setPickedOptionId(null);
    setPerfectRounds(0);
  };

  if (step === "done" || !round) {
    return (
      <GameResultCard
        won={perfectRounds >= 2}
        headline={
          perfectRounds === totalRounds ? "Sharp [Editor!]" : "Drafts [Polished]"
        }
        summary={`You caught the mistakes and picked the winning fixes on ${perfectRounds} of ${totalRounds} replies.`}
        statLabel="Clean Fixes"
        statValue={`${perfectRounds} / ${totalRounds}`}
        xpEarned={xpEarned}
        capReached={capReached}
        saving={saving}
        saveError={saveError}
        objectKey="puzzle"
        extraChip="Policy & clarity"
        onReplay={restart}
      />
    );
  }

  const handleSegmentTap = (segId: string, isFlaw: boolean) => {
    if (step !== "spot") return;
    setSpottedId(segId);
    if (isFlaw) {
      setStep("fix");
    } else {
      setSpottedWrongOnce(true);
    }
  };

  const handleOptionSelect = (optionId: string) => {
    if (pickedOptionId) return;
    setPickedOptionId(optionId);
    const chosen = round.options.find((o) => o.id === optionId);
    if (chosen?.isBest) {
      setPerfectRounds((p) => p + 1);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 >= totalRounds) {
      setStep("done");
      void submitScore(perfectRounds);
      return;
    }
    setRoundIdx((i) => i + 1);
    setStep("spot");
    setSpottedId(null);
    setSpottedWrongOnce(false);
    setPickedOptionId(null);
  };

  return (
    <div className="mt-4 flex flex-col gap-3.5">
      <div className="flex items-center justify-between">
        <Chip tone="sky">
          Round {roundIdx + 1} / {totalRounds}
        </Chip>
        <StepDots count={totalRounds} active={roundIdx} />
      </div>

      <Card tone="sky" padding="md" className="rounded-[24px]">
        <span className="text-[11px] font-bold tracking-[0.06em] text-ink/70 uppercase">
          Customer · {round.customerName}
        </span>
        <ChatBubble from="customer" className="mt-2 max-w-full">
          {round.customerMessage}
        </ChatBubble>

        <p className="mt-4 text-xs font-extrabold tracking-[0.04em] text-ink uppercase">
          {step === "spot"
            ? "Step 1: Tap the bad line in this rookie draft"
            : "Rookie draft — mistake spotted!"}
        </p>

        <div className="mt-2 flex flex-col gap-2 rounded-2xl bg-paper p-3">
          {round.segments.map((seg) => {
            const isPicked = spottedId === seg.id;
            const revealedFlaw = step === "fix" && seg.isFlaw;
            return (
              <button
                key={seg.id}
                type="button"
                disabled={step !== "spot"}
                onClick={() => handleSegmentTap(seg.id, seg.isFlaw)}
                className={cn(
                  "rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors",
                  step === "spot" && "hover:bg-peach/50 active:scale-[0.99]",
                  revealedFlaw
                    ? "bg-red/15 font-bold text-red line-through"
                    : isPicked && !seg.isFlaw
                      ? "bg-muted text-ink-soft"
                      : "bg-cream text-ink",
                )}
              >
                {seg.text}
              </button>
            );
          })}
        </div>

        {step === "spot" && spottedWrongOnce && (
          <p className="mt-2 rounded-xl bg-paper/80 px-3 py-2 text-xs font-bold text-ink">
            That line is fine—look for the sentence that blames or blocks the customer.
          </p>
        )}

        {step === "fix" && (
          <p className="mt-2.5 rounded-xl bg-paper/85 px-3 py-2 text-xs font-semibold text-ink">
            <strong className="font-extrabold">Why it hurts:</strong>{" "}
            {round.flawReason}
          </p>
        )}
      </Card>

      {step === "fix" && (
        <div className="flex flex-col gap-2.5">
          <p className="text-xs font-extrabold tracking-[0.05em] text-ink-soft uppercase">
            Step 2: Pick the best replacement line
          </p>
          {round.options.map((opt, idx) => {
            const state = !pickedOptionId
              ? "idle"
              : opt.isBest
                ? "best"
                : pickedOptionId === opt.id
                  ? "poor"
                  : "idle";
            return (
              <ChoiceCard
                key={opt.id}
                choiceKey={String.fromCharCode(65 + idx)}
                state={state}
                onSelect={
                  pickedOptionId ? undefined : () => handleOptionSelect(opt.id)
                }
                feedbackTitle={
                  state === "best"
                    ? "Pro fix!"
                    : state === "poor"
                      ? "Still risky"
                      : undefined
                }
                feedback={state !== "idle" ? opt.feedback : undefined}
              >
                {opt.text}
              </ChoiceCard>
            );
          })}

          {pickedOptionId && (
            <Button
              variant="ink"
              size="lg"
              className="mt-1 w-full"
              onClick={handleNext}
            >
              {roundIdx + 1 >= totalRounds ? "See final score" : "Next reply"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
