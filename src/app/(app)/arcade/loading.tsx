import { Shimmer } from "@/components/ui";

export default function ArcadeLoading() {
  return (
    <div role="status" aria-busy="true" className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12">
      <span className="sr-only">Loading the arcade</span>
      <Shimmer tone="lav" className="h-3 w-16 rounded-pill" />
      <Shimmer tone="lav" className="mt-3 h-16 w-64 rounded-xl lg:h-24 lg:w-80" />
      <div className="mt-6 flex flex-col gap-4 lg:mt-8 lg:grid lg:grid-cols-3 lg:gap-5">
        <Shimmer tone="peach" peek="cheer" className="h-[300px] rounded-[28px] lg:h-[480px]" />
        <Shimmer tone="sky" className="h-[300px] rounded-[28px] lg:h-[480px]" />
        <Shimmer tone="lav" className="h-[300px] rounded-[28px] lg:h-[480px]" />
      </div>
    </div>
  );
}
