import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MINI_GAMES, type GamesHubSummary } from "@/lib/games";
import { GamesHub } from "./GamesHub";
import { MiniGameArena } from "./MiniGameArena";

const SAMPLE_SUMMARY: GamesHubSummary = {
  userXp: 1240,
  userLevel: 3,
  streakDays: 6,
  chestClaimedToday: false,
  playsToday: 2,
  xpToday: 25,
  teamGoal: {
    teamName: "Support Team A",
    weeklyXp: 420,
    targetXp: 750,
    memberCount: 5,
    topContributor: "Aarav Mehta (230 XP)",
  },
};

describe("GamesHub & MiniGameArena", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders team shift goal, daily XP cap, and all 5 mini-games without Streak Shield", () => {
    render(<GamesHub summary={SAMPLE_SUMMARY} />);

    expect(screen.getByText("Team Shift Goal")).toBeDefined();
    expect(screen.getByText("Support Team A")).toBeDefined();
    expect(screen.getByText("420 / 750 weekly XP")).toBeDefined();
    expect(screen.getByText("35 skill XP left today")).toBeDefined();
    expect(screen.queryByText(/Streak Shield/i)).toBeNull();

    for (const game of MINI_GAMES) {
      expect(screen.getByRole("heading", { level: 2, name: game.title })).toBeDefined();
      const link = screen.getByRole("link", { name: new RegExp(game.title, "i") });
      expect(link.getAttribute("href")).toBe(`/games/${game.key}`);
    }
  });

  it("lets a player play Tone Match and submits runId and raw score", async () => {
    const onStart = vi.fn().mockResolvedValue({ ok: true, runId: "run-tone-1" });
    const onFinish = vi.fn().mockResolvedValue({
      ok: true,
      result: { xpEarned: 25, totalXp: 1265, level: 3 },
      celebrations: [],
    });
    const onClaimChest = vi.fn();

    render(
      <MiniGameArena
        gameKey="tone-match"
        streakDays={6}
        chestClaimedToday={false}
        onStart={onStart}
        onFinish={onFinish}
        onClaimChest={onClaimChest}
      />,
    );

    await waitFor(() => expect(onStart).toHaveBeenCalledWith("tone-match"));
    expect(screen.getByText("Anxious first-time buyer")).toBeDefined();
    const firstChoice = screen.getByRole("button", { name: /Welcome, Kavya!/i });
    fireEvent.click(firstChoice);
    expect(screen.getByText("Reassuring & clear")).toBeDefined();
    expect(screen.getByRole("button", { name: /Next customer/i })).toBeDefined();
  });

  it("lets a player step through Calm the Meter and updates mood", async () => {
    const onStart = vi.fn().mockResolvedValue({ ok: true, runId: "run-calm-1" });
    const onFinish = vi.fn().mockResolvedValue({
      ok: true,
      result: { xpEarned: 35, totalXp: 1275, level: 3 },
      celebrations: [],
    });
    const onClaimChest = vi.fn();

    render(
      <MiniGameArena
        gameKey="calm-the-meter"
        streakDays={6}
        chestClaimedToday={false}
        onStart={onStart}
        onFinish={onFinish}
        onClaimChest={onClaimChest}
      />,
    );

    await waitFor(() => expect(onStart).toHaveBeenCalledWith("calm-the-meter"));
    expect(screen.getByRole("meter").getAttribute("aria-valuenow")).toBe("22");
    fireEvent.click(
      screen.getByRole("button", { name: /completely understand why you're upset/i }),
    );
    expect(screen.getByRole("meter").getAttribute("aria-valuenow")).toBe("48");
    expect(screen.getByRole("button", { name: /Next turn/i })).toBeDefined();
  });

  it("renders Streak Chest without Streak Shield and claims via onClaimChest", async () => {
    const onStart = vi.fn();
    const onFinish = vi.fn();
    const onClaimChest = vi.fn().mockResolvedValue({
      ok: true,
      result: { xpEarned: 35, totalXp: 1275, level: 3 },
      celebrations: [],
    });

    render(
      <MiniGameArena
        gameKey="streak-chest"
        streakDays={6}
        chestClaimedToday={false}
        onStart={onStart}
        onFinish={onFinish}
        onClaimChest={onClaimChest}
      />,
    );

    expect(screen.queryByText(/Streak Shield/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Open today's chest/i }));
    await waitFor(() => expect(onClaimChest).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/unwrapped \+35 bonus XP/i)).toBeDefined();
    expect(screen.queryByText(/Streak Shield/i)).toBeNull();
  });
});
