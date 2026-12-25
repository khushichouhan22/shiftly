import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BracketHeadline, Button, BUDDIES, Chip, GameObject, LoadingDots, Sticker, cn, type BuddyKey } from "@/components/ui";
import { ARCADE_GAMES, starsForScore, toNextStar, type ArcadeBoardRow, type ArcadeGameKey, type ArcadeRunResult } from "@/lib/arcade";
import { ArcadeArt } from "../ArcadeArt";
import { ArcadeBoard } from "../ArcadeBoard";
import { Stars } from "../Stars";
import type { ArcadeGameEntry, GameEnd } from "../types";

const LINK =
  "inline-flex min-h-12 items-center justify-center rounded-pill bg-cream px-6 text-[15px] font-extrabold tracking-tight text-ink transition-transform duration-300 ease-spring hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink active:scale-95";

/** Takes the focus itself, so Enter and Space work at once without a ring around the main button. */
function Panel({ label, wide = false, onEnter, children }: { label: string; wide?: boolean; onEnter: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  return (
    <div className="absolute inset-0 z-30 flex touch-pan-y overflow-y-auto overscroll-contain bg-ink/35 p-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]">
      <motion.div
        ref={box}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
          e.preventDefault();
          onEnter();
        }}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn("relative m-auto w-full max-w-[420px] rounded-[30px] bg-paper p-5 text-ink outline-none lg:p-7", wide && "short:max-w-[720px] short:p-4 lg:max-w-[860px]")}
        initial={{ opacity: 0, y: 26, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 340, damping: 26 }}
      >
        {children}
      </motion.div>
    </div>
  );
}

function BoardSide({ board, className }: { board: readonly ArcadeBoardRow[]; className?: string }) {
  return (
    <section aria-label="Team scores" className={cn("rounded-[22px] bg-cream p-3.5 lg:p-4", className)}>
      <h3 className="mb-2 px-1 text-[13px] font-extrabold tracking-[0.02em]">Your team this week</h3>
      <ArcadeBoard rows={board} />
    </section>
  );
}

export function IntroPanel({ entry, best, board, exitHref, onPlay }: {
  entry: ArcadeGameEntry;
  best: number;
  board: readonly ArcadeBoardRow[];
  exitHref: string;
  onPlay: () => void;
}) {
  const meta = ARCADE_GAMES[entry.key];
  return (
    <Panel label={meta.title} wide onEnter={onPlay}>
      <div className="lg:grid lg:grid-cols-[1.25fr_1fr] lg:gap-6">
        <div className="lg:flex lg:flex-col">
          <Chip tone={meta.tone} className="self-start">{meta.skill}</Chip>
          <BracketHeadline size="h1" className="mt-2.5 text-[40px]! leading-[0.95]! short:mt-1.5 short:text-[32px]! lg:text-[52px]!">
            {meta.bracketTitle}
          </BracketHeadline>
          <p className="mt-2 text-[15px] leading-snug font-medium text-ink-soft">{meta.tagline}</p>
          <ol className="mt-4 flex flex-col gap-2 short:mt-3 short:grid short:grid-cols-3">
            {entry.howTo.map((step, i) => (
              <li key={i} className="flex items-center gap-3 rounded-[20px] bg-cream py-1.5 pr-4 pl-2 short:flex-col short:gap-1 short:px-3 short:pb-3 short:text-center">
                <span className="grid size-[58px] flex-none place-items-center">
                  <ArcadeArt art={step.art} className="max-h-[52px] w-[52px]" />
                </span>
                <span className="text-[14px] leading-snug font-bold">{step.text}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 hidden text-[13px] font-medium text-ink-soft lg:block">{entry.keys}</p>
          <div className="mt-4 flex gap-2.5 lg:mt-auto lg:pt-5">
            <Link href={exitHref} className={LINK}>
              Back
            </Link>
            <Button size="lg" className="flex-1" onClick={onPlay}>
              Play
            </Button>
          </div>
        </div>
        <div className="mt-4 hidden flex-col gap-3 lg:mt-0 lg:flex">
          <div className="flex items-center gap-3 rounded-[22px] bg-ink p-4 text-cream">
            <GameObject name="trophy" size={52} />
            <div>
              <p className="text-[13px] font-bold text-lime">Your best</p>
              <p className="text-[28px] leading-none font-extrabold tabular-nums">{best > 0 ? best.toLocaleString("en-IN") : "Not set yet"}</p>
            </div>
          </div>
          <BoardSide board={board} className="flex-1" />
        </div>
      </div>
    </Panel>
  );
}

export function PausePanel({ exitHref, onResume, onRestart }: { exitHref: string; onResume: () => void; onRestart: () => void }) {
  return (
    <Panel label="Paused" onEnter={onResume}>
      <div className="flex flex-col items-center text-center">
        <Sticker pose="shrug" size={104} />
        <BracketHeadline size="h2" className="mt-1">
          Coffee [break]
        </BracketHeadline>
        <p className="mt-1.5 text-[14px] font-medium text-ink-soft">Nothing moves until you are back.</p>
        <div className="mt-5 flex w-full flex-col gap-2.5">
          <Button size="lg" fullWidth onClick={onResume}>
            Keep playing
          </Button>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" className={LINK} onClick={onRestart}>
              Start again
            </button>
            <Link href={exitHref} className={LINK}>
              Quit
            </Link>
          </div>
        </div>
      </div>
    </Panel>
  );
}

export type SaveState =
  | { readonly status: "saving" }
  | { readonly status: "saved"; readonly result: ArcadeRunResult }
  | { readonly status: "failed"; readonly error: string; readonly canRetry: boolean };

/** Counts up to the final score. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let id = 0;
    const from = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - from) / 900);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <span aria-label={value.toLocaleString("en-IN")}>{shown.toLocaleString("en-IN")}</span>;
}

const HEADLINES = ["Good [try!]", "Nice [work!]", "Great [shift!]", "[Superstar!]"] as const;

export function ResultPanel({ game, end, save, buddy, board, exitHref, onReplay, onRetrySave }: {
  game: ArcadeGameKey;
  end: GameEnd;
  save: SaveState;
  buddy: BuddyKey;
  board: readonly ArcadeBoardRow[];
  exitHref: string;
  onReplay: () => void;
  onRetrySave: () => void;
}) {
  const stars = starsForScore(game, end.score);
  const missing = toNextStar(game, end.score);
  const saved = save.status === "saved" ? save.result : null;
  return (
    <Panel label="Result" wide onEnter={onReplay}>
      <div className="short:grid short:grid-cols-[1.2fr_1fr] short:gap-4 lg:grid lg:grid-cols-[1.2fr_1fr] lg:gap-6">
        <div className="flex flex-col items-center text-center">
          <Sticker pose={stars >= 2 ? "cheer" : stars === 1 ? "thumbs" : "shrug"} accessory={BUDDIES[buddy].accessory} size={104} className="short:hidden" />
          <BracketHeadline size="h1" className="text-[36px]!">
            {HEADLINES[stars]}
          </BracketHeadline>
          <Stars value={stars} size={44} pop className="mt-3" />
          <p className="mt-2 text-[52px] leading-none font-extrabold tracking-[-0.04em] tabular-nums" data-testid="final-score">
            <CountUp value={end.score} />
          </p>
          <div role="status" className="mt-2.5 flex min-h-8 flex-wrap items-center justify-center gap-2">
            {save.status === "saving" && <LoadingDots />}
            {saved?.isNewBest && (
              <span className="motion-safe:animate-hud-pop rounded-pill bg-ink px-3 py-1.5 text-[13px] leading-none font-extrabold text-lime">New best!</span>
            )}
            {saved && saved.xpEarned > 0 && (
              <span className="rounded-pill bg-lime px-3 py-1.5 text-[13px] leading-none font-extrabold">+{saved.xpEarned} XP</span>
            )}
            {saved && !saved.isNewBest && (
              <span className="rounded-pill bg-cream px-3 py-1.5 text-[13px] leading-none font-bold">Best {saved.best.toLocaleString("en-IN")}</span>
            )}
            {saved?.capReached && (
              <span className="w-full text-[13px] font-medium text-ink-soft">You have all of today&apos;s arcade XP. Play on for the best score!</span>
            )}
            {save.status === "failed" && (
              <span className="flex flex-wrap items-center justify-center gap-2 text-[13px] font-bold text-red">
                {save.error}
                {save.canRetry && (
                  <Button size="sm" variant="lime" onClick={onRetrySave}>
                    Try again
                  </Button>
                )}
              </span>
            )}
          </div>
          <dl className="mt-3 flex w-full gap-2">
            {end.stats.map((s) => (
              <div key={s.label} className="flex min-w-0 flex-1 flex-col-reverse justify-end rounded-[18px] bg-cream px-2 py-2.5">
                <dt className="text-[12px] leading-tight font-medium text-ink-soft">{s.label}</dt>
                <dd className="text-[20px] leading-tight font-extrabold tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
          {missing !== null && (
            <p className="mt-2.5 text-[13px] font-bold text-ink-soft">
              {missing.toLocaleString("en-IN")} more for {stars === 0 ? "your first star" : "the next star"}
            </p>
          )}
          <div className="mt-4 flex w-full gap-2.5">
            <Link href={exitHref} className={LINK}>
              All games
            </Link>
            <Button size="lg" className="flex-1" onClick={onReplay}>
              Play again
            </Button>
          </div>
        </div>
        <BoardSide board={board} className="mt-4 short:mt-0 lg:mt-0" />
      </div>
    </Panel>
  );
}
