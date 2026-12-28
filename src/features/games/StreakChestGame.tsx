"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BracketHeadline,
  Button,
  Card,
  Chip,
  GameObject,
  Pop,
  Sticker,
} from "@/components/ui";
import { useCelebrate } from "@/features/celebrations";
import { Confetti } from "@/features/celebrations/Confetti";
import type { ClaimStreakChestFn } from "./types";

export function StreakChestGame({
  streakDays,
  initiallyClaimed,
  onClaimChest,
}: {
  streakDays: number;
  initiallyClaimed: boolean;
  onClaimChest: ClaimStreakChestFn;
}) {
  const celebrate = useCelebrate();
  const [opened, setOpened] = useState(initiallyClaimed);
  const [saving, setSaving] = useState(false);
  const [xpEarned, setXpEarned] = useState<number | null>(null);
  const [alreadyClaimed, setAlreadyClaimed] = useState(initiallyClaimed);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleOpen = async () => {
    if (opened || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await onClaimChest();
      if (!res.ok) {
        setSaveError(res.error);
        return;
      }
      setXpEarned(res.result.xpEarned);
      setAlreadyClaimed(Boolean(res.result.alreadyClaimed));
      setOpened(true);
      if (res.celebrations.length > 0) {
        celebrate(res.celebrations);
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not claim Streak Chest",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative mt-4 flex flex-col gap-4">
      {opened && !initiallyClaimed && !alreadyClaimed && <Confetti />}

      <Card
        tone={opened ? "lime" : "peach"}
        padding="lg"
        className="relative overflow-hidden text-center"
      >
        <div className="flex justify-center">
          <Pop key={opened ? "open" : "closed"}>
            <GameObject name={opened ? "coin" : "gift"} size={108} float />
          </Pop>
        </div>

        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Chip tone="paper">{streakDays}-day streak</Chip>
        </div>

        <BracketHeadline size="h2" className="mt-3">
          {opened ? "Chest [Opened!]" : "Daily [Shift] Box"}
        </BracketHeadline>

        <p className="mt-2 text-sm font-medium text-ink/80">
          {opened
            ? alreadyClaimed || initiallyClaimed
              ? "You already claimed today's Streak Chest. Come back tomorrow to keep your streak going!"
              : `Awesome! You unwrapped +${xpEarned ?? 0} bonus XP.`
            : "Tap below to pop open today's mystery chest. Longer streaks unlock bigger XP drops!"}
        </p>

        {saveError && (
          <p className="mt-3 rounded-xl bg-paper/80 px-3 py-2 text-xs font-bold text-red">
            {saveError}
          </p>
        )}

        <div className="pointer-events-none absolute -right-2 -bottom-2 opacity-90">
          <Sticker pose={opened ? "cheer" : "wave"} size={66} />
        </div>
      </Card>

      {!opened ? (
        <Button
          variant="ink"
          size="lg"
          loading={saving}
          onClick={handleOpen}
          className="w-full"
        >
          Open today&apos;s chest
        </Button>
      ) : (
        <Link
          href="/games"
          className="inline-flex min-h-13 w-full items-center justify-center rounded-pill bg-ink px-6 text-sm font-extrabold text-cream transition-transform duration-300 ease-spring active:scale-95"
        >
          Back to Skill Arcade
        </Link>
      )}
    </div>
  );
}
