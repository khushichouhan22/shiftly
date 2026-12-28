import { Shimmer } from "@/components/ui";

export default function GamesLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="mx-auto w-full max-w-md px-gutter pt-6 md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8"
    >
      <span className="sr-only">Loading skill arcade</span>
      <div className="flex justify-between">
        <Shimmer tone="lav" className="h-10 w-24 rounded-pill" />
        <Shimmer tone="lime" className="h-8 w-28 rounded-pill" />
      </div>
      <Shimmer tone="lav" className="mt-5 h-3 w-36 rounded-pill" />
      <Shimmer tone="lav" className="mt-3 h-16 w-60 rounded-xl" />
      <div className="mt-5 flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:gap-5">
        <Shimmer tone="lav" peek="wave" className="h-32 rounded-card lg:col-span-2" />
        <Shimmer tone="peach" className="h-36 rounded-card" />
        <Shimmer tone="sky" className="h-36 rounded-card" />
        <Shimmer tone="lime" className="h-36 rounded-card" />
        <Shimmer tone="peach" className="h-36 rounded-card" />
      </div>
    </div>
  );
}
