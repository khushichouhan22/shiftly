"use client";

import Link from "next/link";
import { BracketHeadline, Chip, ThemeColor } from "@/components/ui";
import { getMiniGameMeta, type MiniGameKey } from "@/lib/games";
import { CalmMeterGame } from "./CalmMeterGame";
import { FixReplyGame } from "./FixReplyGame";
import { StreakChestGame } from "./StreakChestGame";
import { TicketBlitzGame } from "./TicketBlitzGame";
import { ToneMatchGame } from "./ToneMatchGame";
import type {
  ClaimStreakChestFn,
  FinishMiniGameFn,
  StartMiniGameRunFn,
} from "./types";

export interface MiniGameArenaProps {
  gameKey: MiniGameKey;
  streakDays: number;
  chestClaimedToday: boolean;
  onStart: StartMiniGameRunFn;
  onFinish: FinishMiniGameFn;
  onClaimChest: ClaimStreakChestFn;
}

export function MiniGameArena({
  gameKey,
  streakDays,
  chestClaimedToday,
  onStart,
  onFinish,
  onClaimChest,
}: MiniGameArenaProps) {
  const meta = getMiniGameMeta(gameKey);

  return (
    <main className="mx-auto w-full max-w-md px-gutter pt-6 pb-8 md:max-w-xl lg:max-w-2xl lg:pt-8 lg:pb-12">
      <ThemeColor color="cream" />

      <div className="flex items-center justify-between gap-2">
        <Link
          href="/games"
          className="inline-flex min-h-10 items-center gap-1 rounded-pill bg-paper px-3.5 text-xs font-extrabold text-ink transition-transform duration-300 ease-spring active:scale-95"
        >
          <span aria-hidden="true">←</span> Arcade
        </Link>
        <Chip tone={meta.tone}>{meta.skillLabel}</Chip>
      </div>

      <BracketHeadline size="h1" className="mt-4">
        {meta.bracketTitle}
      </BracketHeadline>

      {gameKey === "ticket-blitz" && (
        <TicketBlitzGame onStart={onStart} onFinish={onFinish} />
      )}
      {gameKey === "fix-the-reply" && (
        <FixReplyGame onStart={onStart} onFinish={onFinish} />
      )}
      {gameKey === "calm-the-meter" && (
        <CalmMeterGame onStart={onStart} onFinish={onFinish} />
      )}
      {gameKey === "tone-match" && (
        <ToneMatchGame onStart={onStart} onFinish={onFinish} />
      )}
      {gameKey === "streak-chest" && (
        <StreakChestGame
          streakDays={streakDays}
          initiallyClaimed={chestClaimedToday}
          onClaimChest={onClaimChest}
        />
      )}
    </main>
  );
}
