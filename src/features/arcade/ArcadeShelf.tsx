import Link from "next/link";
import { BracketHeadline, Rise, Stagger, cn } from "@/components/ui";
import { ARCADE_DAILY_XP_CAP, ARCADE_GAMES, ARCADE_KEYS } from "@/lib/arcade";
import { ArcadeArt } from "./ArcadeArt";
import { COVERS, TONE_BG } from "./covers";

/** The games as their own category on the Training page: one card per game, straight into the game. */
export function ArcadeShelf({ id, className }: { id?: string; className?: string }) {
  return (
    <section id={id} aria-labelledby="arcade-shelf" className={cn("scroll-mt-6", className)}>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p id="arcade-shelf" className="text-[13px] font-bold tracking-[0.06em] text-ink-soft uppercase">Games</p>
          <BracketHeadline as="h2" size="h2" className="mt-1.5 lg:text-[36px]">
            {"Or just [play]"}
          </BracketHeadline>
          <p className="mt-2 text-[13px] leading-snug font-medium text-ink-soft lg:text-[15px]">Up to {ARCADE_DAILY_XP_CAP} XP a day</p>
        </div>
        <Link
          href="/arcade"
          className="inline-flex min-h-11 flex-none items-center text-[13px] font-extrabold text-lav-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink lg:text-[15px]"
        >
          Scores and ranking
        </Link>
      </div>
      <Stagger className="mt-4 flex flex-col gap-3.5 md:gap-4 lg:mt-6 lg:grid lg:grid-cols-3 lg:gap-5">
        {ARCADE_KEYS.map((key) => {
          const game = ARCADE_GAMES[key];
          return (
            <Rise key={key} className="lg:h-full">
              <Link
                href={`/arcade/${key}`}
                data-game={key}
                className={cn(
                  "group flex overflow-hidden rounded-card transition-transform duration-300 ease-spring hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lav-ink active:scale-[0.98] lg:h-full lg:flex-col",
                  TONE_BG[game.tone],
                )}
              >
                <span className="relative block w-[44%] flex-none overflow-hidden rounded-card md:aspect-[16/10] md:w-[250px] lg:w-full lg:rounded-none">
                  <ArcadeArt
                    art={COVERS[key]}
                    className="absolute top-0 left-1/2 h-full w-auto -translate-x-1/2 transition-transform duration-500 ease-spring group-hover:scale-105 lg:left-0 lg:size-full lg:translate-x-0"
                  />
                </span>
                <span className="flex min-w-0 flex-1 flex-col items-start justify-between gap-3 p-4 lg:flex-row lg:items-end lg:px-5 lg:pt-3 lg:pb-5">
                  <span className="min-w-0">
                    <span role="heading" aria-level={3} className="block text-[21px] leading-none font-extrabold tracking-[-0.02em] lg:text-[26px]">{game.title}</span>
                    <span className="mt-1.5 block text-[12.5px] leading-[1.3] font-medium text-ink/75 lg:text-[14px] lg:leading-snug">{game.tagline}</span>
                  </span>
                  <span className="inline-flex min-h-9 flex-none items-center rounded-pill bg-ink px-4 text-[13px] font-bold text-cream transition-colors group-hover:text-lime lg:min-h-10 lg:px-5 lg:text-sm">
                    Play
                  </span>
                </span>
              </Link>
            </Rise>
          );
        })}
      </Stagger>
    </section>
  );
}
