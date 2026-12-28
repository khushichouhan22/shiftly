"use client";

import { useState } from "react";
import {
  Avatar,
  Button,
  Card,
  ChatBubble,
  Chip,
  ChoiceCard,
  MoodMeter,
  StepDots,
} from "@/components/ui";
import { clampMood } from "@/lib/games";
import { CALM_PUZZLES, type CalmChoice } from "./data";
import { GameResultCard } from "./GameResultCard";
import type { FinishMiniGameFn, StartMiniGameRunFn } from "./types";
import { useMiniGameReward } from "./useMiniGameReward";

interface HistoryTurn {
  readonly customerLine: string;
  readonly userText?: string;
  readonly reaction?: string;
  readonly coachTip?: string;
}

export function CalmMeterGame({
  onStart,
  onFinish,
}: {
  onStart: StartMiniGameRunFn;
  onFinish: FinishMiniGameFn;
}) {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const puzzle = CALM_PUZZLES[puzzleIdx] ?? CALM_PUZZLES[0];

  const [turnIdx, setTurnIdx] = useState(0);
  const [mood, setMood] = useState(puzzle?.startMood ?? 22);
  const [picked, setPicked] = useState<CalmChoice | null>(null);
  const [history, setHistory] = useState<HistoryTurn[]>([]);
  const [done, setDone] = useState(false);

  const {
    saving,
    xpEarned,
    capReached,
    saveError,
    submitScore,
    resetReward,
  } = useMiniGameReward({
    gameKey: "calm-the-meter",
    autoStart: true,
    onStart,
    onFinish,
  });

  if (!puzzle) return null;

  const currentTurn = puzzle.turns[turnIdx];

  const startPuzzle = (nextIdx: number) => {
    const next = CALM_PUZZLES[nextIdx] ?? CALM_PUZZLES[0];
    if (!next) return;
    resetReward(true);
    setPuzzleIdx(nextIdx);
    setTurnIdx(0);
    setMood(next.startMood);
    setPicked(null);
    setHistory([]);
    setDone(false);
  };

  if (done) {
    const won = mood >= puzzle.targetMood;
    return (
      <div className="mt-4 flex flex-col gap-3">
        <GameResultCard
          won={won}
          headline={won ? "Caller [Calmed!]" : "Almost [There]"}
          summary={
            won
              ? `You lifted ${puzzle.callerName} from ${puzzle.startMood}% to ${mood}% mood in 3 turns.`
              : `${puzzle.callerName} ended at ${mood}% mood (target ${puzzle.targetMood}%). Acknowledge feelings before policies!`
          }
          statLabel="Final Customer Mood"
          statValue={`${mood}%`}
          xpEarned={xpEarned}
          capReached={capReached}
          saving={saving}
          saveError={saveError}
          objectKey="cloud"
          extraChip={`Target ${puzzle.targetMood}%+`}
          onReplay={() => startPuzzle((puzzleIdx + 1) % CALM_PUZZLES.length)}
        />
      </div>
    );
  }

  const handleSelect = (choice: CalmChoice) => {
    if (picked || !currentTurn) return;
    const nextMood = clampMood(mood + choice.moodDelta);
    setMood(nextMood);
    setPicked(choice);
    setHistory((h) => [
      ...h,
      {
        customerLine: currentTurn.customerLine,
        userText: choice.text,
        reaction: choice.customerReaction,
        coachTip: choice.coachTip,
      },
    ]);
  };

  const handleNext = () => {
    if (turnIdx + 1 >= puzzle.turns.length) {
      setDone(true);
      void submitScore(mood);
      return;
    }
    setTurnIdx((t) => t + 1);
    setPicked(null);
  };

  return (
    <div className="mt-4 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <Chip tone="lav">
          Turn {turnIdx + 1} / {puzzle.turns.length}
        </Chip>
        <div className="flex items-center gap-2">
          <StepDots count={puzzle.turns.length} active={turnIdx} />
          <button
            type="button"
            onClick={() => startPuzzle((puzzleIdx + 1) % CALM_PUZZLES.length)}
            className="rounded-pill bg-paper px-3 py-1 text-[11px] font-extrabold text-ink-soft"
          >
            Switch caller
          </button>
        </div>
      </div>

      <MoodMeter value={mood} label={`${puzzle.callerName} · Goal ${puzzle.targetMood}%+`} />

      <Card tone="lav" padding="md" className="rounded-[24px]">
        <div className="flex items-center gap-2.5">
          <Avatar name={puzzle.callerName} avatarKey={puzzle.avatarKey} size="sm" />
          <div>
            <p className="text-sm font-extrabold">{puzzle.callerName}</p>
            <p className="text-xs font-medium text-ink/75">{puzzle.title}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2.5">
          {history.map((h, i) => (
            <div key={i} className="flex flex-col gap-2">
              <ChatBubble from="customer">{h.customerLine}</ChatBubble>
              {h.userText && <ChatBubble from="user">{h.userText}</ChatBubble>}
              {h.reaction && <ChatBubble from="customer">{h.reaction}</ChatBubble>}
            </div>
          ))}
          {!picked && currentTurn && (
            <ChatBubble from="customer">{currentTurn.customerLine}</ChatBubble>
          )}
        </div>

        {picked && (
          <p className="mt-3 rounded-xl bg-paper/85 px-3 py-2 text-xs font-semibold text-ink">
            <strong>
              {picked.moodDelta >= 0
                ? `+${picked.moodDelta}% mood`
                : `${picked.moodDelta}% mood`}
              :
            </strong>{" "}
            {picked.coachTip}
          </p>
        )}
      </Card>

      {!picked && currentTurn ? (
        <div className="flex flex-col gap-2">
          {currentTurn.choices.map((c, idx) => (
            <ChoiceCard
              key={c.id}
              choiceKey={String.fromCharCode(65 + idx)}
              onSelect={() => handleSelect(c)}
            >
              {c.text}
            </ChoiceCard>
          ))}
        </div>
      ) : (
        <Button variant="ink" size="lg" className="w-full" onClick={handleNext}>
          {turnIdx + 1 >= puzzle.turns.length ? "See final mood" : "Next turn"}
        </Button>
      )}
    </div>
  );
}
