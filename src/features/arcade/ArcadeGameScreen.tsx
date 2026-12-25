import { isBuddyKey } from "@/assets/stickers";
import type { ArcadeData, ArcadeGameKey } from "@/lib/arcade";
import { GameShell, type OnFinishRun, type OnStartRun } from "./shell/GameShell";

export function ArcadeGameScreen({ game, data, onStart, onFinish }: {
  game: ArcadeGameKey;
  data: ArcadeData;
  onStart: OnStartRun;
  onFinish: OnFinishRun;
}) {
  const mine = data.games.find((g) => g.key === game);
  return (
    <GameShell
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
