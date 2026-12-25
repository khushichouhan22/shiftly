import { Shimmer } from "@/components/ui";

export default function HabitsLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:grid lg:max-w-[1280px] lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-6 lg:px-8 lg:pt-8 lg:pb-12 xl:grid-cols-[minmax(0,1fr)_340px]"
    >
      <span className="sr-only">Loading habits</span>
      <div className="lg:col-span-2 lg:col-start-1 lg:row-start-1">
        <Shimmer tone="lime" className="h-3 w-24 rounded-pill" />
        <Shimmer tone="lime" className="mt-3 h-16 w-64 rounded-xl" />
      </div>
      <Shimmer
        tone="lav"
        peek="cheer"
        className="mt-5 h-28 w-full rounded-card lg:col-start-2 lg:row-start-2 lg:mt-0 lg:h-48"
      />
      <div className="mt-5 flex flex-col gap-2 lg:col-start-1 lg:row-start-2 lg:mt-0 lg:gap-3 xl:grid xl:grid-cols-2 xl:gap-4">
        <Shimmer tone="paper" className="h-[68px] w-full rounded-[18px] lg:h-40 lg:rounded-card" />
        <Shimmer tone="paper" className="h-[68px] w-full rounded-[18px] lg:h-40 lg:rounded-card" />
        <Shimmer tone="paper" className="h-[68px] w-full rounded-[18px] lg:h-40 lg:rounded-card" />
      </div>
    </div>
  );
}
