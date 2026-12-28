import { Shimmer } from "@/components/ui";

export default function HabitDetailLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="px-gutter pt-8 md:mx-auto md:w-full md:max-w-2xl lg:grid lg:max-w-[1280px] lg:grid-cols-12 lg:items-start lg:gap-6 lg:px-8 lg:pt-8 lg:pb-12"
    >
      <span className="sr-only">Loading habit</span>
      <Shimmer
        tone="peach"
        className="h-14 w-56 rounded-xl lg:col-span-7 lg:col-start-1 lg:row-start-1 lg:h-20 lg:w-80"
      />
      <Shimmer
        tone="lime"
        peek="wave"
        className="mt-4 h-36 w-full rounded-card lg:col-span-6 lg:col-start-1 lg:row-start-2 lg:mt-0 lg:h-64 xl:col-span-5"
      />
      <div className="mt-3 grid grid-cols-2 gap-3 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:mt-0 lg:grid-cols-3">
        <Shimmer tone="sky" className="h-20 rounded-card" />
        <Shimmer tone="peach" className="h-20 rounded-card" />
        <Shimmer tone="lav" className="hidden h-20 rounded-card lg:block" />
      </div>
      <Shimmer
        tone="paper"
        className="mt-3 h-64 w-full rounded-card lg:col-span-6 lg:col-start-7 lg:row-start-2 lg:mt-0 lg:h-[420px] xl:col-span-7 xl:col-start-6"
      />
    </div>
  );
}
