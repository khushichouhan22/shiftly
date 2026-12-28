import { useEffect, useRef, type MouseEvent, type ReactNode, type Ref } from "react";
import { cn } from "@/components/ui";
import { ARCADE_GAMES, starsForScore, type ArcadeGameKey } from "@/lib/arcade";
import { Stars } from "../Stars";
import { useHudCounters, type HudStore } from "./hud";
import { useMuted } from "./sound";

const HEART = "M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z";

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        // Give the keyboard back to the game: Space must not press this button again.
        e.currentTarget.blur();
        onClick();
      }}
      className="pointer-events-auto grid size-11 flex-none place-items-center rounded-full bg-paper text-ink shadow-[0_2px_0_0_var(--color-muted)] transition-transform duration-200 ease-spring hover:bg-lime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink active:scale-90"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-none stroke-current stroke-[2.6] [stroke-linecap:round] [stroke-linejoin:round]">
        {children}
      </svg>
    </button>
  );
}

export function SoundButton({ onToggle }: { onToggle: () => void }) {
  const muted = useMuted();
  return (
    <IconButton label={muted ? "Turn sound on" : "Turn sound off"} onClick={onToggle}>
      <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor" />
      {muted ? <path d="M16 9.500l5 5M21 9.500l-5 5" /> : <path d="M15.500 9a4 4 0 0 1 0 6M18.200 6.500a8 8 0 0 1 0 11" />}
    </IconButton>
  );
}

/** Moves on every frame, so it writes its own style: rendering the whole bar each time costs slow phones half their frames. */
function TimeBar({ store }: { store: HudStore }) {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let shown = -1;
    const show = () => {
      const el = line.current;
      const step = Math.round(Math.max(0, Math.min(1, store.get().progress ?? 0)) * 300);
      if (!el || step === shown) return;
      shown = step;
      el.style.transform = `scaleX(${step / 300})`;
      el.classList.toggle("bg-red", step < 60);
      el.classList.toggle("bg-ink", step >= 60);
    };
    show();
    return store.subscribe(show);
  }, [store]);
  return (
    <div aria-hidden="true" className="mx-auto mt-3 h-2 w-full max-w-[420px] overflow-hidden rounded-pill bg-paper/70">
      <div ref={line} data-testid="time-bar" className="h-full origin-left rounded-pill bg-ink will-change-transform" />
    </div>
  );
}

/** Pause, score with stars, combo, hearts and the thin time bar. */
export function HudBar({ ref, game, store, onPause, onToggleSound }: {
  ref: Ref<HTMLDivElement>;
  game: ArcadeGameKey;
  store: HudStore;
  onPause: () => void;
  onToggleSound: () => void;
}) {
  const hud = useHudCounters(store);
  const maxHearts = hud.maxHearts ?? hud.hearts ?? 0;
  const top = ARCADE_GAMES[game].stars[2];
  return (
    <div ref={ref} className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-[max(12px,env(safe-area-inset-top))] pb-2 lg:px-6 lg:pt-5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        <div className="flex gap-2">
          <IconButton label="Pause" onClick={onPause}>
            <path d="M8.500 6v12M15.500 6v12" strokeWidth="3.600" />
          </IconButton>
          <SoundButton onToggle={onToggleSound} />
        </div>

        <div className="relative flex min-w-[118px] flex-col items-center rounded-[20px] bg-paper px-4 pt-1.5 pb-2 shadow-[0_2px_0_0_var(--color-muted)] lg:min-w-[150px]">
          <span className="text-[26px] leading-none font-extrabold tracking-[-0.03em] tabular-nums lg:text-[32px]" data-testid="score">
            {hud.score.toLocaleString("en-IN")}
          </span>
          <Stars value={starsForScore(game, hud.score)} size={13} className="mt-1" />
          <span aria-hidden="true" className="absolute inset-x-4 -bottom-[3px] h-1.5 overflow-hidden rounded-pill bg-muted">
            <span className="block h-full origin-left rounded-pill bg-xp-gold transition-transform duration-300" style={{ transform: `scaleX(${Math.min(1, hud.score / top)})` }} />
          </span>
        </div>

        <div className="relative flex h-11 flex-col items-end">
          {maxHearts > 0 && (
            <span role="img" aria-label={`${hud.hearts ?? 0} of ${maxHearts} hearts`} className="flex h-11 items-center gap-0.5 rounded-pill bg-paper px-2.5 shadow-[0_2px_0_0_var(--color-muted)]">
              {Array.from({ length: maxHearts }, (_, i) => (
                <svg key={i} viewBox="0 0 24 24" aria-hidden="true" className={cn("size-[21px] transition-all duration-300 ease-spring", i < (hud.hearts ?? 0) ? "fill-red" : "scale-75 fill-ink/15")}>
                  <path d={HEART} />
                </svg>
              ))}
            </span>
          )}
          {hud.combo > 1 && (
            <span key={hud.combo} className="motion-safe:animate-hud-pop absolute top-[50px] right-0 z-10 rounded-pill bg-ink px-3 py-1 text-[15px] leading-none font-extrabold text-lime lg:text-lg">
              x{hud.combo}
            </span>
          )}
        </div>
      </div>
      {hud.progress !== undefined && <TimeBar store={store} />}
    </div>
  );
}
