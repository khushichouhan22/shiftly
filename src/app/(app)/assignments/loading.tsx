import { Shimmer } from "@/components/ui";

export default function AssignmentsLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12"
    >
      <span className="sr-only">Loading assignments</span>
      <div className="flex items-center gap-3">
        <Shimmer tone="paper" className="size-10 rounded-full" />
        <Shimmer tone="lav" className="h-3 w-32 rounded-pill" />
      </div>
      <div className="mt-3 lg:flex lg:items-end lg:justify-between lg:gap-6">
        <Shimmer tone="lav" className="h-10 w-64 rounded-xl lg:h-12 lg:w-72" />
        <div className="mt-3.5 flex gap-2 lg:mt-0">
          <Shimmer tone="paper" className="h-9 w-20 rounded-pill" />
          <Shimmer tone="lime" className="h-9 w-20 rounded-pill" />
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-3 lg:mt-8 lg:grid-cols-2 lg:gap-4">
        <Shimmer tone="paper" peek="think" className="h-40 rounded-card" />
        <Shimmer tone="paper" className="h-40 rounded-card" />
        <Shimmer tone="paper" className="h-40 rounded-card" />
      </div>
    </div>
  );
}
