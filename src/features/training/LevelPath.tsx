import Link from "next/link";
import { GameObject, Pop, Rise, Stagger, cn } from "@/components/ui";
import type { Category, LevelNode } from "@/lib/types";
import { deriveLevelStates, type NodeState } from "./levelState";
import { StarRow } from "./StarRow";
import { TONE_BG, objectFor } from "./tones";

const SIDE = [
  "justify-start",
  "justify-center",
  "justify-end",
  "justify-center",
  "justify-start",
] as const;
const TILT = ["rotate-[14deg]", "-rotate-[14deg]", "-rotate-[14deg]", "rotate-[14deg]"] as const;
const CONNECTOR_MD = [
  "md:mx-0 md:ml-[20%] md:h-11 md:-rotate-[32deg]",
  "md:mx-0 md:ml-[40%] md:h-11 md:-rotate-[32deg]",
  "md:mx-0 md:ml-[40%] md:h-11 md:rotate-[32deg]",
  "md:mx-0 md:ml-[20%] md:h-11 md:rotate-[32deg]",
] as const;

const NODE: Record<NodeState, string> = {
  done: "bg-lime text-ink",
  current: "bg-ink text-cream",
  unlocked: "bg-paper text-ink",
  locked: "bg-muted text-ink-soft",
};

function Lock() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={26}
      height={26}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="9" rx="2.5" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </svg>
  );
}

export function LevelPath({
  category,
  levels,
}: {
  category: Category;
  levels: readonly LevelNode[];
}) {
  const states = deriveLevelStates(levels);
  const base = `/training/${category.key}`;
  const masteryPct = Math.round(category.progress.mastery * 100);

  return (
    <main className="px-gutter pt-6 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12">
      <Link
        href="/training"
        aria-label="Back to training"
        className="grid size-10 place-items-center rounded-full bg-paper transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
      >
        <svg
          viewBox="0 0 24 24"
          width={18}
          height={18}
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </Link>

      <div className="contents lg:mt-6 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[320px_minmax(0,1fr)] xl:gap-12">
        <div className="contents lg:sticky lg:top-8 lg:block">
          <header
            data-category={category.key}
            className={cn(
              "relative mt-4 overflow-hidden rounded-card p-5 lg:mt-0 lg:flex lg:flex-col lg:p-6",
              TONE_BG[category.colorToken],
            )}
          >
            <div className="max-w-[62%] lg:max-w-none">
              <h1 className="text-[28px] leading-[0.95] font-extrabold tracking-[-0.03em] lg:text-[32px]">
                {category.name}
              </h1>
              <p className="mt-2 text-[12.5px] leading-[1.3] font-medium text-ink/75 lg:text-sm lg:font-semibold">
                {category.progress.completedLevels}/{category.progress.totalLevels} levels done
              </p>
              <p className="mt-3 hidden text-[15px] leading-[1.45] font-medium text-ink/80 lg:block">
                {category.description}
              </p>
              <div className="mt-5 hidden rounded-[18px] bg-paper/75 p-4 lg:block">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-ink-soft uppercase tracking-[0.05em]">Mastery</span>
                  <span className="text-sm font-extrabold tabular-nums">{masteryPct}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-pill bg-ink/15">
                  <span
                    className="block h-full rounded-pill bg-ink"
                    style={{ width: `${masteryPct}%` }}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs font-bold">
                  <span className="text-ink-soft uppercase tracking-[0.05em]">Stars earned</span>
                  <span className="text-sm font-extrabold tabular-nums">
                    {category.progress.stars}/{category.progress.maxStars}
                  </span>
                </div>
              </div>
            </div>
            <GameObject
              name={objectFor(category.objectKey)}
              size={104}
              float
              className="absolute top-1/2 -right-1 -translate-y-1/2 lg:static lg:order-first lg:mb-4 lg:size-[120px] lg:translate-y-0 lg:self-center"
            />
          </header>
        </div>

        {states.length === 0 ? (
          <p className="mt-8 rounded-card bg-paper p-5 text-center text-sm font-medium text-ink-soft lg:mt-0">
            No levels here yet.
          </p>
        ) : (
          <Stagger className="mt-6 pb-4 md:mx-auto md:w-full md:max-w-[440px] lg:mt-0 lg:max-w-[480px]" gap={0.1}>
            <ol className="flex flex-col">
              {states.map(({ node, state }, i) => {
                const boss = node.kind === "boss";
                const href = boss ? `${base}/boss` : `${base}/${node.level}`;
                const locked = state === "locked";
                const tag = boss ? "Boss level" : `Level ${node.level}`;
                const body = (
                  <>
                    <span
                      className={cn(
                        "relative grid flex-none place-items-center rounded-full text-[30px] font-extrabold transition-transform group-hover:scale-105",
                        boss ? "size-[104px]" : "size-[84px]",
                        NODE[state],
                        state === "current" && "ring-[6px] ring-lav motion-safe:animate-pulse",
                        boss && !locked && "ring-4 ring-red",
                      )}
                    >
                      {locked ? (
                        <Lock />
                      ) : boss ? (
                        <GameObject name="trophy" size={64} />
                      ) : (
                        node.level
                      )}
                    </span>
                    <span className="min-w-0 rounded-[18px] bg-paper px-3.5 py-2.5 text-left transition-colors group-hover:bg-cream lg:px-4 lg:py-3">
                      <span className="block text-[11px] font-bold tracking-[0.06em] text-ink-soft uppercase">
                        {tag}
                        {state === "current" && " · up next"}
                      </span>
                      <span className="block text-[15px] leading-[1.15] font-bold lg:text-base">
                        {node.title}
                      </span>
                      <StarRow stars={node.stars} size={16} className="mt-1" />
                    </span>
                  </>
                );
                return (
                  <li key={node.level} data-state={state} className="flex flex-col">
                    <Rise className={cn("flex", SIDE[i % SIDE.length])}>
                      {locked ? (
                        <div
                          aria-disabled="true"
                          aria-label={`${tag}: ${node.title}, locked`}
                          className="flex max-w-full items-center gap-3 opacity-70"
                        >
                          {body}
                        </div>
                      ) : (
                        <Link
                          href={href}
                          className="group flex max-w-full items-center gap-3 transition-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lav-ink active:scale-[0.97]"
                        >
                          {body}
                        </Link>
                      )}
                    </Rise>
                    {i < states.length - 1 && (
                      <Pop
                        className={cn(
                          "mx-auto my-1.5 h-10 w-0 border-l-[5px] border-dotted border-ink/25",
                          TILT[i % TILT.length],
                          CONNECTOR_MD[i % CONNECTOR_MD.length],
                        )}
                      >
                        <span aria-hidden="true" />
                      </Pop>
                    )}
                  </li>
                );
              })}
            </ol>
          </Stagger>
        )}
      </div>
    </main>
  );
}
