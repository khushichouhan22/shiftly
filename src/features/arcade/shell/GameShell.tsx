"use client";

import { MotionConfig, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { cn, ThemeColor, type BuddyKey } from "@/components/ui";
import { useCelebrate } from "@/features/celebrations";
import { Confetti } from "@/features/celebrations/Confetti";
import { ARCADE_GAMES, starsForScore, type ArcadeBoardRow, type ArcadeGameKey, type ArcadeRunResult } from "@/lib/arcade";
import type { CelebrationEvent } from "@/lib/celebrations";
import { ARCADE_ENTRIES } from "../registry";
import type { GameEnd } from "../types";
import { HudBar } from "./HudBar";
import { useHudStore } from "./hud";
import { IntroPanel, PausePanel, ResultPanel, type SaveState } from "./panels";
import { sound } from "./sound";
import { spritesLoading } from "./sprites";

type Phase = "intro" | "countdown" | "playing" | "paused" | "over";

export type OnStartRun = (game: ArcadeGameKey) => Promise<{ readonly ok: true; readonly runId: string } | { readonly ok: false; readonly error: string }>;
export type OnFinishRun = (input: { runId: string; score: number }) => Promise<
  | { readonly ok: true; readonly result: ArcadeRunResult; readonly celebrations: readonly CelebrationEvent[] }
  | { readonly ok: false; readonly error: string; readonly canRetry: boolean }
>;

export interface GameShellProps {
  game: ArcadeGameKey;
  buddy: BuddyKey;
  best: number;
  board: readonly ArcadeBoardRow[];
  exitHref: string;
  onStart: OnStartRun;
  onFinish: OnFinishRun;
}

const TONE_BG = { lime: "bg-lime", lav: "bg-lav", peach: "bg-peach", sky: "bg-sky" } as const;
const TICK_MS = 520;
/** Start anyway after this long: a picture may never arrive. */
const MAX_WAIT_MS = 8000;

/** Full-screen frame of every arcade game: start screen, countdown, top bar, pause, saving and result. */
export function GameShell({ game, buddy, best: firstBest, board: firstBoard, exitHref, onStart, onFinish }: GameShellProps) {
  const entry = ARCADE_ENTRIES[game];
  const meta = ARCADE_GAMES[game];
  const reducedMotion = useReducedMotion() ?? false;
  const celebrate = useCelebrate();
  const hud = useHudStore();

  const [phase, setPhase] = useState<Phase>("intro");
  const [count, setCount] = useState(3);
  /** The start screen shows the game standing still with this seed; every run gets a new one. */
  const [run, setRun] = useState({ id: 0, seed: 20261 });
  const [end, setEnd] = useState<GameEnd | null>(null);
  const [save, setSave] = useState<SaveState>({ status: "saving" });
  const [best, setBest] = useState(firstBest);
  const [board, setBoard] = useState(firstBoard);

  const started = useRef<ReturnType<OnStartRun> | null>(null);
  const runId = useRef(0);
  const ended = useRef(false);
  const celebrateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (celebrateTimer.current !== null) clearTimeout(celebrateTimer.current);
    };
  }, []);

  const play = () => {
    if (celebrateTimer.current !== null) {
      clearTimeout(celebrateTimer.current);
      celebrateTimer.current = null;
    }
    const id = (runId.current += 1);
    ended.current = false;
    const ready = sound.unlock();
    if (sound.isReady()) {
      sound.play("tick");
    } else {
      void ready.then(() => {
        if (runId.current === id && !ended.current) sound.play("tick");
      });
    }
    started.current = onStart(game).catch(() => ({ ok: false as const, error: "No connection, so this score was not saved." }));
    hud.reset();
    setEnd(null);
    setSave({ status: "saving" });
    setRun({ id, seed: Math.floor(Math.random() * 2 ** 31) });
    setCount(3);
    setPhase("countdown");
  };

  const pause = useCallback(() => setPhase((p) => (p === "playing" || p === "countdown" ? "paused" : p)), []);
  const resume = () => {
    void sound.unlock();
    setCount(3);
    setPhase("countdown");
  };

  const saveRun = async (score: number, id: number) => {
    const show = (state: SaveState) => {
      if (runId.current === id) setSave(state);
    };
    show({ status: "saving" });
    const begun = await started.current;
    if (runId.current !== id) return;
    if (!begun?.ok) return show({ status: "failed", error: begun?.error ?? "This score was not saved.", canRetry: false });
    const out = await onFinish({ runId: begun.runId, score }).catch(() => ({
      ok: false as const,
      error: "No connection, so your score is not saved yet.",
      canRetry: true,
    }));
    if (runId.current !== id) return;
    if (!out.ok) return show({ status: "failed", error: out.error, canRetry: out.canRetry });
    setBest(out.result.best);
    setBoard(out.result.board);
    show({ status: "saved", result: out.result });
    // Let the stars land before a level-up covers them.
    if (out.celebrations.length > 0) {
      celebrateTimer.current = setTimeout(() => {
        if (runId.current === id) celebrate(out.celebrations);
      }, 1900);
    }
  };

  const finish = (result: GameEnd) => {
    if (ended.current) return;
    ended.current = true;
    const score = Math.max(0, Math.round(result.score));
    const id = runId.current;
    setEnd({ ...result, score });
    setPhase("over");
    sound.play(starsForScore(game, score) >= 1 ? "win" : "over");
    void saveRun(score, id);
  };

  // Countdown 3, 2, 1, Go.
  useEffect(() => {
    if (phase !== "countdown") return;
    let id: ReturnType<typeof setTimeout>;
    let waited = 0;
    const next = () => {
      // "Go!" waits for the pictures, so a slow phone never starts with an empty room.
      if (count === 1 && spritesLoading() && waited < MAX_WAIT_MS) {
        waited += 100;
        id = setTimeout(next, 100);
        return;
      }
      if (count === 0) return setPhase("playing");
      sound.play(count === 1 ? "go" : "tick");
      setCount(count - 1);
    };
    id = setTimeout(next, count === 0 ? 380 : TICK_MS);
    return () => clearTimeout(id);
  }, [phase, count]);

  // The tune plays only while the game runs.
  const { root, bpm } = entry.tune;
  useEffect(() => {
    if (phase !== "playing") return;
    sound.startTune({ root, bpm });
    return () => sound.stopTune();
  }, [phase, root, bpm]);

  // Leaving the window pauses the game.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", pause);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", pause);
      window.removeEventListener("pagehide", pause);
    };
  }, [pause]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" || e.key.toLowerCase() === "p") {
      if (phase === "paused") resume();
      else pause();
    } else if (e.key.toLowerCase() === "m") sound.toggle();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  // The game keeps its important parts below the top bar.
  const bar = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const barShown = phase !== "intro" && phase !== "over";
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const measure = () => frame.current?.style.setProperty("--arcade-top", `${el.offsetHeight}px`);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [barShown]);

  const { Game } = entry;
  return (
    <MotionConfig reducedMotion="user">
      <ThemeColor color={meta.tone} />
      <main
        ref={frame}
        data-phase={phase}
        aria-label={meta.title}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDownCapture={() => {
          if ((phase === "playing" || phase === "countdown") && !sound.isReady()) void sound.unlock();
        }}
        onTouchEndCapture={() => {
          if ((phase === "playing" || phase === "countdown") && !sound.isReady()) void sound.unlock();
        }}
        className={cn("fixed inset-0 z-50 touch-none overflow-hidden overscroll-none select-none [--arcade-top:92px] [-webkit-touch-callout:none] [&_canvas]:touch-none", TONE_BG[meta.tone])}
      >
        <Game key={run.id} seed={run.seed} running={phase === "playing"} reducedMotion={reducedMotion} buddy={buddy} onHud={hud.set} onEnd={finish} />

        {barShown && <HudBar ref={bar} game={game} store={hud} onPause={pause} onToggleSound={sound.toggle} />}

        {phase === "countdown" && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
            <span key={count} className="motion-safe:animate-hud-pop grid size-36 place-items-center rounded-full bg-ink text-[72px] leading-none font-extrabold tracking-[-0.05em] text-lime lg:size-44 lg:text-[88px]">
              {count === 0 ? "Go!" : count}
            </span>
          </div>
        )}
        {phase === "intro" && <IntroPanel entry={entry} best={best} board={board} exitHref={exitHref} onPlay={play} />}
        {phase === "paused" && <PausePanel exitHref={exitHref} onResume={resume} onRestart={play} />}
        {phase === "over" && end && (
          <>
            <ResultPanel
              game={game}
              end={end}
              save={save}
              buddy={buddy}
              board={board}
              exitHref={exitHref}
              onReplay={play}
              onRetrySave={() => void saveRun(end.score, runId.current)}
            />
            {(starsForScore(game, end.score) === 3 || (save.status === "saved" && save.result.isNewBest && end.score > 0)) && (
              <div className="pointer-events-none absolute inset-0 z-40">
                <Confetti />
              </div>
            )}
          </>
        )}
      </main>
    </MotionConfig>
  );
}
