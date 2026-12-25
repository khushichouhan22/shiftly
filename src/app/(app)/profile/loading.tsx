import { Shimmer } from "@/components/ui";

export default function ProfileLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:grid lg:max-w-[1280px] lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 lg:pt-8 lg:pb-12 xl:grid-cols-[340px_minmax(0,1fr)]"
    >
      <span className="sr-only">Loading profile</span>
      <div className="lg:col-start-1">
        <Shimmer tone="lav" peek="headset" className="h-72 w-full rounded-[28px]" />
        <div className="mt-3 flex gap-2 lg:grid lg:grid-cols-2 lg:gap-2.5">
          <Shimmer tone="paper" className="h-16 flex-1 rounded-[18px]" />
          <Shimmer tone="paper" className="h-16 flex-1 rounded-[18px]" />
          <Shimmer tone="paper" className="h-16 flex-1 rounded-[18px]" />
          <Shimmer tone="paper" className="h-16 flex-1 rounded-[18px]" />
        </div>
      </div>
      <div className="lg:col-start-2">
        <Shimmer tone="lav" className="mt-7 h-6 w-40 rounded-pill lg:mt-0" />
        <div className="mt-3 grid grid-cols-3 gap-2 lg:grid-cols-4 xl:grid-cols-6">
          <Shimmer tone="peach" className="h-28 rounded-[18px]" />
          <Shimmer tone="sky" className="h-28 rounded-[18px]" />
          <Shimmer tone="lime" className="h-28 rounded-[18px]" />
        </div>
      </div>
    </div>
  );
}
