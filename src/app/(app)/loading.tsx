import { Shimmer, ShiftLoading } from "@/components/ui";

/**
 * Home and any (app) route without its own loading file. The quick shimmer is always
 * there; the full "Shift Change" sweep joins it on the first load of the app, and later
 * only when something is slow (1.2 s), so tab taps never trigger a full-screen animation.
 */
export default function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mx-auto w-full max-w-md space-y-4 px-4 pt-5 md:max-w-2xl lg:grid lg:max-w-[1280px] lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0 lg:px-8 lg:pt-8 lg:pb-12"
    >
      <span className="sr-only">Loading</span>
      <ShiftLoading firstEntryOnly />
      <div className="flex items-center gap-3 lg:col-span-12 lg:row-start-1">
        <Shimmer tone="lime" className="size-12 rounded-full lg:hidden" />
        <Shimmer tone="lime" className="h-8 w-40 rounded-xl lg:h-11 lg:w-60" />
      </div>
      <Shimmer tone="lime" className="h-3 w-full rounded-pill lg:col-span-12 lg:row-start-2" />
      <Shimmer
        tone="lime"
        peek="wave"
        className="h-44 w-full rounded-card lg:col-span-7 lg:col-start-1 lg:row-start-3 lg:h-[210px] xl:col-span-8"
      />
      <Shimmer
        tone="paper"
        className="h-16 w-full rounded-card lg:col-span-7 lg:col-start-1 lg:row-start-4 lg:h-20 xl:col-span-8"
      />
      <Shimmer
        tone="paper"
        className="h-16 w-full rounded-card lg:col-span-5 lg:col-start-8 lg:row-start-3 lg:row-span-2 lg:h-full xl:col-span-4 xl:col-start-9"
      />
      <Shimmer
        tone="lav"
        className="h-40 w-full rounded-card lg:col-span-12 lg:col-start-1 lg:row-start-5 lg:h-44"
      />
    </div>
  );
}
