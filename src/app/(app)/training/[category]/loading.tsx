import { Shimmer } from "@/components/ui";

export default function CategoryLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="px-gutter pt-6 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12"
    >
      <span className="sr-only">Loading category path</span>
      <Shimmer tone="paper" className="size-10 rounded-full" />

      <div className="contents lg:mt-6 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[320px_minmax(0,1fr)] xl:gap-12">
        <Shimmer tone="peach" peek="think" className="mt-4 h-28 rounded-card lg:mt-0 lg:h-80" />

        <div className="mt-6 flex flex-col gap-12 pb-4 md:mx-auto md:w-full md:max-w-[440px] lg:mt-0 lg:max-w-[480px]">
          <div className="flex items-center justify-start gap-3">
            <Shimmer tone="lime" className="size-[84px] flex-none rounded-full" />
            <Shimmer tone="paper" className="h-16 w-44 rounded-[18px]" />
          </div>
          <div className="flex items-center justify-center gap-3">
            <Shimmer tone="lime" className="size-[84px] flex-none rounded-full" />
            <Shimmer tone="paper" className="h-16 w-44 rounded-[18px]" />
          </div>
          <div className="flex items-center justify-end gap-3">
            <Shimmer tone="lav" className="size-[84px] flex-none rounded-full" />
            <Shimmer tone="paper" className="h-16 w-48 rounded-[18px]" />
          </div>
          <div className="flex items-center justify-center gap-3">
            <Shimmer tone="paper" className="size-[84px] flex-none rounded-full" />
            <Shimmer tone="paper" className="h-16 w-44 rounded-[18px]" />
          </div>
          <div className="flex items-center justify-start gap-3">
            <Shimmer tone="peach" className="size-[104px] flex-none rounded-full" />
            <Shimmer tone="paper" className="h-16 w-48 rounded-[18px]" />
          </div>
        </div>
      </div>
    </div>
  );
}
