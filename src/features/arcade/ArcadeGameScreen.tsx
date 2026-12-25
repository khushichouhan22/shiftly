"use client";

import { useLayoutEffect, useState } from "react";
import { isBuddyKey } from "@/assets/stickers";
import type { ArcadeData, ArcadeGameKey } from "@/lib/arcade";
import { GameShell, type OnFinishRun, type OnStartRun } from "./shell/GameShell";

export function ArcadeGameScreen({ game, data, onStart, onFinish }: {
  game: ArcadeGameKey;
  data: ArcadeData;
  onStart: OnStartRun;
  onFinish: OnFinishRun;
}) {
  // Next keeps a page you leave alive in the background, with all its state. Without a new key the
  // next visit would show the old pause or result screen, or a run that goes on by itself.
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((v) => v + 1), []);

  const mine = data.games.find((g) => g.key === game);
  return (
    <GameShell
      key={visit}
      game={game}
      buddy={isBuddyKey(data.avatarKey) ? data.avatarKey : "buddy-1"}
      best={mine?.best ?? 0}
      board={mine?.board ?? []}
      exitHref="/arcade"
      onStart={onStart}
      onFinish={onFinish}
    />
  );
}
