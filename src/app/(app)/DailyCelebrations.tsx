"use client";

import { useEffect, useRef } from "react";
import { useCelebrate } from "@/features/celebrations";
import type { CelebrationEvent } from "@/lib/celebrations";

/** Fires daily-open celebrations once on mount inside CelebrationProvider. */
export function DailyCelebrations({ events }: { events: readonly CelebrationEvent[] }) {
  const celebrate = useCelebrate();
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current || events.length === 0) return;
    firedRef.current = true;
    celebrate(events);
  }, [celebrate, events]);

  return null;
}
