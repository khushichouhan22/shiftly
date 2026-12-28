import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ArcadeRunResult } from "@/lib/arcade";
import type { ArcadeGameProps } from "../types";
import { GameShell, type OnFinishRun, type OnStartRun } from "./GameShell";
import { createHudStore } from "./hud";
import { createRng } from "./rng";
import { sound } from "./sound";

const celebrateSpy = vi.fn();
vi.mock("@/features/celebrations", () => ({
  useCelebrate: () => celebrateSpy,
}));

let game: ArcadeGameProps;
vi.mock("../registry", async () => {
  const { customerArt } = await import("@/assets/arcade/people");
  const step = { art: customerArt("bun", "calm"), text: "Step" };
  const Game = (props: ArcadeGameProps) => {
    game = props;
    return <div data-testid="game">{props.running ? "running" : "still"}</div>;
  };
  return { ARCADE_ENTRIES: { "shift-rush": { key: "shift-rush", Game, howTo: [step, step, step], keys: "", tune: { root: 60, bpm: 100 } } } };
});

const RESULT: ArcadeRunResult = { score: 2100, stars: 1, xpEarned: 5, capReached: false, best: 2100, isNewBest: true, board: [] };
let onStart: ReturnType<typeof vi.fn<OnStartRun>>;
let onFinish: ReturnType<typeof vi.fn<OnFinishRun>>;

/** Small steps: each countdown number is set up by an effect of the one before. */
async function pass(ms: number) {
  for (let t = 0; t < ms; t += 100) await act(async () => void (await vi.advanceTimersByTimeAsync(100)));
}
async function startPlaying() {
  render(<GameShell game="shift-rush" buddy="buddy-1" best={0} board={[]} exitHref="/arcade" onStart={onStart} onFinish={onFinish} />);
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  await pass(3000);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  celebrateSpy.mockReset();
  onStart = vi.fn<OnStartRun>().mockResolvedValue({ ok: true, runId: "r1" });
  onFinish = vi.fn<OnFinishRun>().mockResolvedValue({ ok: true, result: RESULT, celebrations: [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("GameShell", () => {
  it("counts down, runs, and pauses with P and when the window loses focus", async () => {
    await startPlaying();
    expect(onStart).toHaveBeenCalledExactlyOnceWith("shift-rush");
    expect(screen.getByTestId("game").textContent).toBe("running");
    fireEvent.keyDown(window, { key: "p" });
    expect(screen.getByRole("dialog", { name: "Paused" })).toBeTruthy();
    expect(screen.getByTestId("game").textContent).toBe("still");
    fireEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    await pass(3000);
    expect(screen.getByTestId("game").textContent).toBe("running");
    fireEvent.blur(window);
    expect(screen.getByRole("dialog", { name: "Paused" })).toBeTruthy();
  });

  it("saves a finished run once, even when the game reports it twice", async () => {
    await startPlaying();
    act(() => {
      game.onEnd({ score: 2100.4, stats: [] });
      game.onEnd({ score: 9999, stats: [] });
    });
    await pass(1500);
    expect(onFinish).toHaveBeenCalledExactlyOnceWith({ runId: "r1", score: 2100 });
    expect(screen.getByText("New best!")).toBeTruthy();
    expect(screen.getByText("+5 XP")).toBeTruthy();
  });

  it("offers another try when saving fails, and then saves", async () => {
    onFinish.mockRejectedValueOnce(new Error("offline"));
    await startPlaying();
    act(() => game.onEnd({ score: 2100, stats: [] }));
    await pass(1500);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await pass(100);
    expect(onFinish).toHaveBeenCalledTimes(2);
    expect(screen.getByText("+5 XP")).toBeTruthy();
  });

  it("can still be played when the run could not be started on the server", async () => {
    onStart.mockResolvedValue({ ok: false, error: "Scores cannot be saved right now." });
    await startPlaying();
    act(() => game.onEnd({ score: 2100, stats: [] }));
    await pass(1500);
    expect(screen.getByText("Scores cannot be saved right now.")).toBeTruthy();
    expect(onFinish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Play again" }));
    await pass(3000);
    expect(screen.getByTestId("game").textContent).toBe("running");
  });

  it("gives every run a new seed", async () => {
    await startPlaying();
    const first = game.seed;
    act(() => game.onEnd({ score: 1, stats: [] }));
    fireEvent.click(screen.getByRole("button", { name: "Play again" }));
    await pass(3000);
    expect(game.seed).not.toBe(first);
  });

  it("ignores stale save responses and celebrations from an earlier run after replay", async () => {
    let resolveSlowSave!: (value: Awaited<ReturnType<OnFinishRun>>) => void;
    onFinish.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSlowSave = resolve;
        }),
    );

    await startPlaying();
    act(() => game.onEnd({ score: 2100, stats: [] }));
    await act(async () => {});

    // Replay immediately while run 1's save is still in flight.
    fireEvent.click(screen.getByRole("button", { name: "Play again" }));
    await pass(3000);
    expect(screen.getByTestId("game").textContent).toBe("running");

    // Run 1 finishes late with a level-up celebration: must not fire during run 2.
    await act(async () => {
      resolveSlowSave({
        ok: true,
        result: RESULT,
        celebrations: [{ type: "level-up", level: 2 }],
      });
    });
    await pass(2500);
    expect(celebrateSpy).not.toHaveBeenCalled();
  });

  it("re-unlocks audio on touch end during play when context is not ready", async () => {
    const isReadySpy = vi.spyOn(sound, "isReady").mockReturnValue(false);
    const unlockSpy = vi.spyOn(sound, "unlock").mockResolvedValue();

    await startPlaying();
    unlockSpy.mockClear();
    fireEvent.touchEnd(screen.getByRole("main"));
    expect(unlockSpy).toHaveBeenCalledTimes(1);

    isReadySpy.mockRestore();
    unlockSpy.mockRestore();
  });
});

it("repeats the same random numbers for the same seed", () => {
  const a = createRng(5);
  const b = createRng(5);
  expect([a.next(), a.int(1, 6), a.pick(["x", "y"])]).toEqual([b.next(), b.int(1, 6), b.pick(["x", "y"])]);
  expect([...createRng(3).shuffle([1, 2, 3, 4])].sort()).toEqual([1, 2, 3, 4]);
});

it("only tells the bar about real changes", () => {
  const store = createHudStore();
  const seen = vi.fn();
  store.subscribe(seen);
  store.set({ score: 10 });
  store.set({ score: 10 });
  expect(seen).toHaveBeenCalledTimes(1);
});
