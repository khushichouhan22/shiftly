"use client";

import Link from "next/link";
import {
  BracketHeadline,
  Button,
  Card,
  Chip,
  GameObject,
  Pop,
  Sticker,
} from "@/components/ui";
import type { GameObjectName } from "@/components/ui";

export interface GameResultCardProps {
  won: boolean;
  headline: string;
  summary: string;
  statLabel: string;
  statValue: string;
  xpEarned: number | null;
  capReached?: boolean;
  saving: boolean;
  saveError: string | null;
  objectKey: GameObjectName;
  extraChip?: string | null;
  onReplay: () => void;
  backHref?: string;
}

export function GameResultCard({
  won,
  headline,
  summary,
  statLabel,
  statValue,
  xpEarned,
  capReached = false,
  saving,
  saveError,
  objectKey,
  extraChip,
  onReplay,
  backHref = "/games",
}: GameResultCardProps) {
  const xpChipLabel = saving
    ? "Saving XP…"
    : xpEarned !== null
      ? capReached
        ? xpEarned > 0
          ? `+${xpEarned} XP · Daily cap`
          : "Daily XP cap reached"
        : `+${xpEarned} XP`
      : "Practice run";

  return (
    <Pop className="mt-4 flex flex-col gap-4">
      <Card
        tone={won ? "lime" : "lav"}
        padding="lg"
        className="relative overflow-hidden text-center"
      >
        <div className="flex justify-center">
          <GameObject name={won ? "trophy" : objectKey} size={96} float />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <Chip tone="paper">{xpChipLabel}</Chip>
          {extraChip && <Chip tone="paper">{extraChip}</Chip>}
        </div>
        <BracketHeadline size="h2" className="mt-3">
          {headline}
        </BracketHeadline>
        <p className="mt-2 text-sm font-medium text-ink/80">{summary}</p>
        <div className="mt-4 rounded-2xl bg-paper/75 px-4 py-3">
          <span className="block text-[11px] font-bold tracking-[0.06em] text-ink-soft uppercase">
            {statLabel}
          </span>
          <strong className="mt-0.5 block text-2xl font-extrabold">
            {statValue}
          </strong>
        </div>
        {saveError && (
          <p className="mt-3 rounded-xl bg-paper/80 px-3 py-2 text-xs font-bold text-red">
            {saveError}
          </p>
        )}
        <div className="pointer-events-none absolute -right-2 -bottom-2 opacity-90">
          <Sticker pose={won ? "cheer" : "thumbs"} size={64} />
        </div>
      </Card>

      <div className="flex gap-2.5">
        <Button
          variant="ink"
          size="lg"
          className="flex-1"
          onClick={onReplay}
          disabled={saving}
        >
          Play again
        </Button>
        <Link
          href={backHref}
          className="inline-flex min-h-13 flex-1 items-center justify-center rounded-pill bg-paper px-5 text-sm font-extrabold text-ink transition-transform duration-300 ease-spring active:scale-95"
        >
          All games
        </Link>
      </div>
    </Pop>
  );
}
