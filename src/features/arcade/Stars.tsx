"use client";

import { motion } from "motion/react";
import { cn } from "@/components/ui";
import type { ArcadeStars } from "@/lib/arcade";

const STAR = "M12 1.8l3 6.4 7 .9-5.1 4.900 1.300 7L12 17.600 5.800 21l1.300-7L2 9.100l7-.9z";

/** Three stars. `pop` brings the earned ones in one after another. */
export function Stars({ value, size = 18, pop = false, className }: { value: ArcadeStars; size?: number; pop?: boolean; className?: string }) {
  return (
    <span role="img" aria-label={`${value} of 3 stars`} className={cn("inline-flex items-center gap-1", className)}>
      {[1, 2, 3].map((n) => {
        const on = value >= n;
        return (
          <span key={n} aria-hidden="true" className="relative" style={{ width: size, height: size, translate: pop && n === 2 ? "0 -14%" : undefined }}>
            <svg viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0 fill-ink/12">
              <path d={STAR} />
            </svg>
            {on && (
              <motion.svg
                viewBox="0 0 24 24"
                width={size}
                height={size}
                className="absolute inset-0 fill-xp-gold stroke-ink stroke-[1.4] [stroke-linejoin:round]"
                initial={pop ? { scale: 0, rotate: -50 } : false}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 14, delay: 0.25 + n * 0.22 }}
              >
                <path d={STAR} />
              </motion.svg>
            )}
          </span>
        );
      })}
    </span>
  );
}
