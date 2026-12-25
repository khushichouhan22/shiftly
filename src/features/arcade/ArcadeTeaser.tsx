import Link from "next/link";
import { customerArt } from "@/assets/arcade/people";
import { GameObject, cn } from "@/components/ui";
import { ArcadeArt } from "./ArcadeArt";

const ANGRY = customerArt("beanie", "furious");
const HAPPY = customerArt("bun", "happy");

/** The way into the arcade from Home and Training. */
export function ArcadeTeaser({ className }: { className?: string }) {
  return (
    <Link
      href="/arcade"
      className={cn(
        "group relative flex min-h-[116px] items-center overflow-hidden rounded-card bg-peach py-4 pl-5 transition-transform duration-300 ease-spring hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lav-ink active:scale-[0.98]",
        className,
      )}
    >
      <span className="relative z-10 min-w-0 flex-1">
        <span className="block text-[24px] leading-none font-extrabold tracking-[-0.03em] lg:text-[28px]">Play the arcade</span>
        <span className="mt-1.5 block max-w-[210px] text-[13px] leading-snug font-medium text-ink/75 lg:max-w-none lg:text-[15px]">
          Three quick games, up to 45 XP a day
        </span>
      </span>
      <span aria-hidden="true" className="relative mr-2 flex h-[92px] w-[150px] flex-none items-end lg:mr-6 lg:w-[210px]">
        <ArcadeArt art={ANGRY} size={86} className="absolute -bottom-3 left-0 transition-transform duration-500 ease-spring group-hover:-rotate-6 lg:left-6" />
        <ArcadeArt art={HAPPY} size={92} className="absolute right-0 -bottom-4 transition-transform duration-500 ease-spring group-hover:rotate-6" />
        <GameObject name="puzzle" size={40} float className="absolute top-0 left-[58px] lg:left-[96px]" />
      </span>
    </Link>
  );
}
