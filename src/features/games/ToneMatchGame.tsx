"use client";

import { useState } from "react";
import {
  Button,
  Card,
  ChatBubble,
  Chip,
  ChoiceCard,
  StepDots,
} from "@/components/ui";
import { TONE_ROUNDS } from "./data";
import { GameResultCard } from "./GameResultCard";
import type { FinishMiniGameFn, StartMiniGameRunFn } from "./types";
import { useMiniGameReward } from "./useMiniGameReward";

export function ToneMatchGame({
  onStart,
  onFinish,
}: {
  onStart: StartMiniGameRunFn;
  onFinish: FinishMiniGameFn;
}) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [matches, setMatches] = useState(0);
  const [done, setDone] = useState(false);

  const {
    saving,
    xpEarned,
    capReached,
    saveError,
    submitScore,
    resetReward,
  } = useMiniGameReward({
    gameKey: "tone-match",
    autoStart: true,
    onStart,
    onFinish,
  });

  const round = TONE_ROUNDS[roundIdx];
  const total = TONE_ROUNDS.length;

  const restart = () => {
    resetReward(true);
    setRoundIdx(0);
    setPickedId(null);
    setMatches(0);
    setDone(false);
  };

  if (done || !round) {
    return (
      <GameResultCard
        won={matches >= 3}
        headline={matches >= 4 ? "Tone [Master!]" : "Vibe [Checked]"}
        summary={`You matched the right customer tone on ${matches} of ${total} conversations.`}
        statLabel="Tone Accuracy"
        statValue={`${matches} / ${total}`}
        xpEarned={xpEarned}
        capReached={capReached}
        saving={saving}
        saveError={saveError}
        objectKey="bubble"
        extraChip="Empathy & tone"
        onReplay={restart}
      />
    );
  }

  const handleSelect = (optionId: string, isMatch: boolean) => {
    if (pickedId) return;
    setPickedId(optionId);
    if (isMatch) setMatches((m) => m + 1);
  };

  const handleNext = () => {
    if (roundIdx + 1 >= total) {
      setDone(true);
      void submitScore(matches);
      return;
    }
    setRoundIdx((i) => i + 1);
    setPickedId(null);
  };

  return (
    <div className="mt-4 flex flex-col gap-3.5">
      <div className="flex items-center justify-between">
        <Chip tone="lime">
          Customer {roundIdx + 1} / {total}
        </Chip>
        <StepDots count={total} active={roundIdx} />
      </div>

      <Card tone="lime" padding="md" className="rounded-[24px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Chip tone="paper">{round.personaTag}</Chip>
          <span className="text-xs font-extrabold text-ink/75">
            {round.customerName}
          </span>
        </div>
        <ChatBubble from="customer" className="mt-3 max-w-full">
          {round.customerMessage}
        </ChatBubble>
      </Card>

      <div className="flex flex-col gap-2.5">
        <p className="text-xs font-extrabold tracking-[0.05em] text-ink-soft uppercase">
          Pick the reply that fits this customer
        </p>
        {round.options.map((opt, idx) => {
          const state = !pickedId
            ? "idle"
            : opt.isMatch
              ? "best"
              : pickedId === opt.id
                ? "poor"
                : "idle";
          return (
            <ChoiceCard
              key={opt.id}
              choiceKey={String.fromCharCode(65 + idx)}
              state={state}
              onSelect={
                pickedId ? undefined : () => handleSelect(opt.id, opt.isMatch)
              }
              feedbackTitle={
                state !== "idle" ? `${opt.label}` : undefined
              }
              feedback={state !== "idle" ? opt.explanation : undefined}
            >
              {opt.reply}
            </ChoiceCard>
          );
        })}
      </div>

      {pickedId && (
        <Button variant="ink" size="lg" className="w-full" onClick={handleNext}>
          {roundIdx + 1 >= total ? "See final score" : "Next customer"}
        </Button>
      )}
    </div>
  );
}
