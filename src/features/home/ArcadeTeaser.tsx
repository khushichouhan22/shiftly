import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { GameObject } from "@/components/ui/GameObject";
import { SectionHead } from "./SectionHead";

export function ArcadeTeaser() {
  return (
    <section aria-label="Skill arcade">
      <SectionHead title="Skill [Arcade]" note="5 mini-games" />
      <Link
        href="/games"
        className="block transition-transform duration-300 ease-spring active:scale-[0.98]"
      >
        <Card tone="lav" padding="md" className="flex items-center gap-3 rounded-[22px]">
          <GameObject name="rocket" size={56} float className="flex-none" />
          <div className="min-w-0 flex-1">
            <Chip tone="paper">Quick play · +XP</Chip>
            <p className="mt-1.5 truncate text-[16px] leading-tight font-extrabold">
              Ticket Blitz, Tone Match &amp; more
            </p>
            <p className="mt-0.5 truncate text-xs text-ink/75">
              Fast 60s rounds + daily Streak Chest
            </p>
          </div>
          <span className="inline-flex min-h-10 flex-none items-center rounded-pill bg-ink px-4 text-[13px] font-extrabold text-cream">
            Play
          </span>
        </Card>
      </Link>
    </section>
  );
}
