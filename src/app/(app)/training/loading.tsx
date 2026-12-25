import { Shimmer } from "@/components/ui";

export default function TrainingLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12"
    >
      <span className="sr-only">Loading training</span>
      <Shimmer tone="lav" className="h-3 w-24 rounded-pill" />
      <Shimmer tone="lav" className="mt-3 h-16 w-64 rounded-xl lg:h-20 lg:w-80" />
      <Shimmer tone="lav" className="mt-4 h-11 w-52 rounded-pill lg:hidden" />
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-1 md:gap-4 lg:mt-8 lg:grid-cols-2 lg:gap-5">
        <Shimmer tone="lav" peek="think" className="h-40 rounded-card md:h-32 lg:h-56" />
        <Shimmer tone="lime" className="h-40 rounded-card md:h-32 lg:h-56" />
        <Shimmer tone="peach" className="h-40 rounded-card md:h-32 lg:h-56" />
        <Shimmer tone="sky" className="h-40 rounded-card md:h-32 lg:h-56" />
      </div>
    </div>
  );
}
