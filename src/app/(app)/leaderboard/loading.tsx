import { Shimmer } from "@/components/ui";

export default function LeaderboardLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12"
    >
      <span className="sr-only">Loading leaderboard</span>
      <div className="lg:flex lg:items-end lg:justify-between lg:gap-6">
        <div>
          <Shimmer tone="lav" className="h-3 w-24 rounded-pill" />
          <Shimmer tone="lav" className="mt-3 h-16 w-60 rounded-xl" />
        </div>
        <div className="lg:flex lg:w-[260px] lg:flex-col lg:gap-2 xl:w-auto xl:flex-row xl:gap-2.5">
          <Shimmer tone="lav" className="mt-5 h-12 w-full rounded-pill lg:mt-0 xl:w-[260px]" />
          <Shimmer tone="paper" className="mt-2 h-10 w-full rounded-pill lg:mt-0 xl:h-12 xl:w-[260px]" />
        </div>
      </div>
      <div className="lg:mt-10 lg:grid lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
        <div className="mt-6 flex items-end gap-2 lg:mt-0">
          <Shimmer tone="sky" className="h-44 flex-1 rounded-t-[20px]" />
          <Shimmer tone="lav" peek="cheer" className="h-56 flex-1 rounded-t-[20px]" />
          <Shimmer tone="peach" className="h-36 flex-1 rounded-t-[20px]" />
        </div>
        <div className="mt-4 flex flex-col gap-2 lg:mt-0">
          <Shimmer tone="paper" className="h-[62px] w-full rounded-[18px]" />
          <Shimmer tone="paper" className="h-[62px] w-full rounded-[18px]" />
          <Shimmer tone="paper" className="h-[62px] w-full rounded-[18px]" />
        </div>
      </div>
    </div>
  );
}
