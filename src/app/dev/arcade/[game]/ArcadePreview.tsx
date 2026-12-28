"use client";

import { ArcadeGameScreen } from "@/features/arcade";
import { ARCADE_XP, buildBoard, starsForScore, type ArcadeGameKey } from "@/lib/arcade";

const MATES = [
  { userId: "a", name: "Rohan Kulkarni", avatarKey: "buddy-4", score: 6200 },
  { userId: "b", name: "Meera Iyer", avatarKey: "buddy-3", score: 3400 },
  { userId: "c", name: "Kabir Sethi", avatarKey: "buddy-5", score: 900 },
];
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function ArcadePreview({ game }: { game: ArcadeGameKey }) {
  return (
    <ArcadeGameScreen
      game={game}
      data={{ avatarKey: "buddy-2", xpToday: 10, games: [{ key: game, best: 1200, plays: 3, board: buildBoard(MATES, "me") }] }}
      onStart={async () => {
        await wait(200);
        return { ok: true, runId: "preview" };
      }}
      onFinish={async ({ score }) => {
        await wait(500);
        const stars = starsForScore(game, score);
        return {
          ok: true,
          celebrations: [],
          result: {
            score,
            stars,
            xpEarned: ARCADE_XP[stars],
            capReached: false,
            best: Math.max(1200, score),
            isNewBest: score > 1200,
            board: buildBoard([...MATES, { userId: "me", name: "Me", avatarKey: "buddy-2", score: Math.max(1200, score) }], "me"),
          },
        };
      }}
    />
  );
}
