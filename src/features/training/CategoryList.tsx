import Link from "next/link";
import {
  BracketHeadline,
  GameObject,
  MasteryRing,
  Rise,
  Stagger,
  cn,
} from "@/components/ui";
import { ArcadeTeaser } from "@/features/arcade/ArcadeTeaser";
import type { Category } from "@/lib/types";
import { TONE_BG, objectFor } from "./tones";

export function CategoryList({ categories }: { categories: readonly Category[] }) {
  return (
    <main className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12">
      <p className="text-[13px] font-bold tracking-[0.06em] text-ink-soft uppercase">
        Training mode
      </p>
      <BracketHeadline size="h1" className="mt-1.5 lg:text-[44px]">
        {"Pick a [skill]\nto sharpen"}
      </BracketHeadline>

      {categories.length === 0 ? (
        <p className="mt-8 rounded-card bg-paper p-5 text-center text-sm font-medium text-ink-soft">
          No training categories yet. Check back soon.
        </p>
      ) : (
        <Stagger className="mt-6 flex flex-col gap-3.5 md:gap-4 lg:mt-8 lg:grid lg:grid-cols-2 lg:gap-5">
          {categories.map((c) => {
            const started = c.progress.completedLevels > 0;
            const pct = Math.round(c.progress.mastery * 100);
            return (
              <Rise key={c.key} className="lg:h-full">
                <Link
                  href={`/training/${c.key}`}
                  data-category={c.key}
                  className={cn(
                    "group relative block overflow-hidden rounded-card p-4 transition-transform active:scale-[0.98] md:p-5 lg:flex lg:h-full lg:flex-col lg:justify-between lg:p-6 lg:hover:-translate-y-0.5",
                    "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lav-ink",
                    TONE_BG[c.colorToken],
                  )}
                >
                  <div className="flex items-center gap-3 lg:grid lg:grid-cols-[1fr_auto] lg:items-start lg:gap-4">
                    <GameObject
                      name={objectFor(c.objectKey)}
                      size={76}
                      float
                      className="flex-none lg:col-start-1 lg:row-start-1 lg:size-[96px] xl:size-[108px]"
                    />
                    <div className="min-w-0 flex-1 lg:col-span-2 lg:row-start-2">
                      <h2 className="text-[21px] leading-none font-extrabold tracking-[-0.02em] lg:text-[26px] lg:leading-[1.08]">
                        {c.name}
                      </h2>
                      <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-[1.3] font-medium text-ink/75 lg:mt-2 lg:line-clamp-none lg:text-[15px] lg:leading-[1.45]">
                        {c.description}
                      </p>
                    </div>
                    <MasteryRing
                      value={pct}
                      tone="ink"
                      size={56}
                      strokeWidth={7}
                      label={`${c.name} mastery`}
                      className="flex-none lg:col-start-2 lg:row-start-1 lg:size-[64px]! lg:[&>svg]:size-[64px]"
                    >
                      <span className="text-[12px] font-extrabold lg:text-sm">{pct}%</span>
                    </MasteryRing>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between lg:mt-6">
                    <span className="rounded-pill bg-paper/70 px-3 py-1 text-xs font-bold lg:px-3.5 lg:py-1.5 lg:text-[13px]">
                      {c.progress.completedLevels}/{c.progress.totalLevels} levels
                    </span>
                    <span className="inline-flex min-h-9 items-center rounded-pill bg-ink px-4 text-[13px] font-bold text-cream transition-colors group-hover:bg-ink/85 lg:min-h-10 lg:px-5 lg:text-sm">
                      {started ? "Continue" : "Start"}
                    </span>
                  </div>
                </Link>
              </Rise>
            );
          })}
        </Stagger>
      )}
      <ArcadeTeaser className="mt-3.5 md:mt-4 lg:mt-5" />
    </main>
  );
}
