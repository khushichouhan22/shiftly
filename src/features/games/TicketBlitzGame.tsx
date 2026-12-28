"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Card,
  ChatBubble,
  Chip,
  GameObject,
  cn,
} from "@/components/ui";
import { blitzMultiplier } from "@/lib/games";
import {
  BLITZ_TICKETS,
  TRIAGE_LABELS,
  type TriageAction,
} from "./data";
import { GameResultCard } from "./GameResultCard";
import type { FinishMiniGameFn, StartMiniGameRunFn } from "./types";
import { useMiniGameReward } from "./useMiniGameReward";

const ROUND_SECONDS = 60;
const ACTIONS: readonly TriageAction[] = [
  "apologize",
  "verify",
  "policy",
  "escalate",
];

type Phase = "intro" | "playing" | "done";

export function TicketBlitzGame({
  onStart,
  onFinish,
}: {
  onStart: StartMiniGameRunFn;
  onFinish: FinishMiniGameFn;
}) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [flash, setFlash] = useState<{
    correct: boolean;
    tip: string;
  } | null>(null);

  const {
    saving,
    xpEarned,
    capReached,
    saveError,
    beginRun,
    submitScore,
    resetReward,
  } = useMiniGameReward({
    gameKey: "ticket-blitz",
    autoStart: false,
    onStart,
    onFinish,
  });

  const finishedRef = useRef(false);

  const finishGame = useCallback(
    (finalScore: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setPhase("done");
      void submitScore(finalScore);
    },
    [submitScore],
  );

  useEffect(() => {
    if (phase !== "playing") return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === "playing" && secondsLeft === 0) {
      finishGame(score);
    }
  }, [finishGame, phase, score, secondsLeft]);

  const start = () => {
    finishedRef.current = false;
    resetReward(false);
    void beginRun();
    setSecondsLeft(ROUND_SECONDS);
    setIndex(0);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setFlash(null);
    setPhase("playing");
  };

  const ticket = BLITZ_TICKETS[index % BLITZ_TICKETS.length];
  const multiplier = blitzMultiplier(combo);

  const handlePick = (action: TriageAction) => {
    if (phase !== "playing" || !ticket) return;
    const isRight = action === ticket.answer;
    const nextCombo = isRight ? combo + 1 : 0;
    const nextCorrect = isRight ? correctCount + 1 : correctCount;
    const nextAnswered = answeredCount + 1;
    const pointsEarned = isRight ? 10 * blitzMultiplier(nextCombo) : 0;

    setCombo(nextCombo);
    setBestCombo((b) => Math.max(b, nextCombo));
    setCorrectCount(nextCorrect);
    setAnsweredCount(nextAnswered);
    setScore((s) => s + pointsEarned);
    setFlash({ correct: isRight, tip: ticket.tip });
    setIndex((i) => i + 1);
  };

  if (phase === "intro") {
    return (
      <Card tone="peach" padding="lg" className="mt-4 text-center">
        <div className="flex justify-center">
          <GameObject name="rocket" size={92} float />
        </div>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
          60-Second Rush Hour
        </h2>
        <p className="mt-2 text-sm font-medium text-ink/80">
          Sort incoming customer messages into the right action bucket as fast
          as you can. Consecutive hits stack up to a <strong>3x combo</strong>!
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Chip tone="paper">60 seconds</Chip>
          <Chip tone="paper">Up to +35 XP</Chip>
        </div>
        <Button
          variant="ink"
          size="lg"
          className="mt-6 w-full"
          onClick={start}
        >
          Start 60s Blitz
        </Button>
      </Card>
    );
  }

  if (phase === "done") {
    const accuracy =
      answeredCount === 0
        ? 0
        : Math.round((correctCount / answeredCount) * 100);
    return (
      <GameResultCard
        won={correctCount >= 4}
        headline={correctCount >= 6 ? "Blitz [Champion!]" : "Shift [Complete]"}
        summary={`You routed ${correctCount} of ${answeredCount} tickets accurately (${accuracy}% accuracy, best ${bestCombo}x streak).`}
        statLabel="Blitz Score"
        statValue={`${score} pts`}
        xpEarned={xpEarned}
        capReached={capReached}
        saving={saving}
        saveError={saveError}
        objectKey="rocket"
        extraChip={`${accuracy}% accuracy`}
        onReplay={start}
      />
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-paper px-3.5 py-2.5">
        <div>
          <span className="block text-[11px] font-bold text-ink-soft uppercase">
            Time
          </span>
          <strong
            className={cn(
              "text-xl font-extrabold tabular-nums",
              secondsLeft <= 10 ? "text-red" : "text-ink",
            )}
          >
            {secondsLeft}s
          </strong>
        </div>
        <div className="text-center">
          <span className="block text-[11px] font-bold text-ink-soft uppercase">
            Combo
          </span>
          <strong className="text-xl font-extrabold text-lav-ink">
            {multiplier}x
          </strong>
        </div>
        <div className="text-right">
          <span className="block text-[11px] font-bold text-ink-soft uppercase">
            Score
          </span>
          <strong className="text-xl font-extrabold tabular-nums">
            {score}
          </strong>
        </div>
      </div>

      {ticket && (
        <Card tone="peach" padding="md" className="rounded-[24px]">
          <div className="flex items-center justify-between">
            <Chip tone="paper">{ticket.customer}</Chip>
            <span className="text-xs font-bold text-ink/75">
              Ticket #{answeredCount + 1}
            </span>
          </div>
          <ChatBubble from="customer" className="mt-3 max-w-full shadow-none">
            {ticket.message}
          </ChatBubble>
        </Card>
      )}

      {flash && (
        <div
          role="status"
          className={cn(
            "rounded-2xl px-3.5 py-2.5 text-xs font-bold",
            flash.correct ? "bg-lime text-ink" : "bg-muted text-ink",
          )}
        >
          <span>{flash.correct ? "Nice route! " : "Missed! "}</span>
          <span className="font-medium">{flash.tip}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {ACTIONS.map((action) => (
          <Button
            key={action}
            variant="paper"
            size="md"
            className="min-h-14 rounded-[18px] px-3 text-center text-sm font-extrabold hover:bg-lime active:scale-95"
            onClick={() => handlePick(action)}
          >
            {TRIAGE_LABELS[action]}
          </Button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => finishGame(score)}
        className="mt-1 self-center text-xs font-bold text-ink-soft underline-offset-4 hover:underline"
      >
        Finish round early
      </button>
    </div>
  );
}
