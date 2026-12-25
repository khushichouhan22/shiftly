import Link from "next/link";
import { BracketHeadline, Chip, GameObject, Rise, Stagger, cn } from "@/components/ui";
import { CALM_CANNON_ART } from "@/assets/arcade/calm-cannon";
import type { ArtDef } from "@/assets/arcade/art";
import { PARCEL_TOWER_ART } from "@/assets/arcade/parcel-tower";
import { SHIFT_RUSH_ART } from "@/assets/arcade/shift-rush";
import { ARCADE_DAILY_XP_CAP, ARCADE_GAMES, starsForScore, type ArcadeData, type ArcadeGameKey } from "@/lib/arcade";
import { ArcadeArt } from "./ArcadeArt";
import { ArcadeBoard } from "./ArcadeBoard";
import { Stars } from "./Stars";

const COVERS: Readonly<Record<ArcadeGameKey, ArtDef>> = {
  "shift-rush": SHIFT_RUSH_ART.cover,
  "parcel-tower": PARCEL_TOWER_ART.cover,
  "calm-cannon": CALM_CANNON_ART.cover,
};
const TONE_BG = { lime: "bg-lime", lav: "bg-lav", peach: "bg-peach", sky: "bg-sky" } as const;

/** The arcade page: every game with its picture, the viewer's best and the team's scores of the week. */
export function ArcadeHub({ data }: { data: ArcadeData }) {
  const xpLeft = Math.max(0, ARCADE_DAILY_XP_CAP - data.xpToday);
  return (
    <main className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12">
      <div className="lg:flex lg:items-end lg:justify-between lg:gap-6">
        <div>
          <p className="text-[13px] font-bold tracking-[0.02em] text-ink-soft">Arcade</p>
          <BracketHeadline size="h1" className="mt-1.5 lg:text-[44px]">
            {"Take a [break],\nstay sharp"}
          </BracketHeadline>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-[22px] bg-ink px-4 py-3 text-cream lg:mt-0 lg:min-w-[300px]">
          <GameObject name="coin" size={44} className="flex-none" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] leading-tight font-extrabold">{xpLeft > 0 ? `${xpLeft} XP left to win today` : "All of today's arcade XP won"}</p>
            <span className="mt-2 block h-2 overflow-hidden rounded-pill bg-cream/20">
              <span
                className="block h-full origin-left rounded-pill bg-lime"
                style={{ transform: `scaleX(${Math.min(1, data.xpToday / ARCADE_DAILY_XP_CAP)})` }}
              />
            </span>
          </div>
        </div>
      </div>

      <Stagger className="mt-6 flex flex-col gap-4 lg:mt-8 lg:grid lg:grid-cols-3 lg:gap-5">
        {data.games.map((g) => {
          const meta = ARCADE_GAMES[g.key];
          return (
            <Rise key={g.key} className="lg:h-full">
              <article className="flex h-full flex-col overflow-hidden rounded-[28px] bg-paper">
                <Link
                  href={`/arcade/${g.key}`}
                  className={cn(
                    "group relative block overflow-hidden rounded-[28px] transition-transform duration-300 ease-spring active:scale-[0.98] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-lav-ink",
                    TONE_BG[meta.tone],
                  )}
                >
                  <span className="block aspect-[16/10] overflow-hidden">
                    <ArcadeArt art={COVERS[g.key]} className="size-full transition-transform duration-500 ease-spring group-hover:scale-105" />
                  </span>
                  <span className="flex items-end justify-between gap-3 px-4 pt-1 pb-4 lg:px-5 lg:pb-5">
                    <span className="min-w-0">
                      <span className="block text-[26px] leading-none font-extrabold tracking-[-0.03em]">{meta.title}</span>
                      <span className="mt-1.5 block text-[13.5px] leading-snug font-medium text-ink/75">{meta.tagline}</span>
                    </span>
                    <span className="inline-flex min-h-11 flex-none items-center rounded-pill bg-ink px-5 text-[15px] font-extrabold text-cream transition-colors group-hover:text-lime">
                      Play
                    </span>
                  </span>
                </Link>
                <div className="flex flex-1 flex-col p-4 lg:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <Stars value={starsForScore(g.key, g.best)} size={20} />
                    <span className="text-[13px] font-bold text-ink-soft">
                      {g.best > 0 ? (
                        <>
                          Your best <span className="text-[17px] font-extrabold text-ink tabular-nums">{g.best.toLocaleString("en-IN")}</span>
                        </>
                      ) : (
                        <Chip tone={meta.tone}>{meta.skill}</Chip>
                      )}
                    </span>
                  </div>
                  <h2 className="mt-3.5 mb-1.5 text-[13px] font-extrabold">Your team this week</h2>
                  <ArcadeBoard rows={g.board} />
                </div>
              </article>
            </Rise>
          );
        })}
      </Stagger>
    </main>
  );
}
