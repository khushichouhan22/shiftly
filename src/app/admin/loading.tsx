import { Shimmer } from "@/components/ui";

export default function AdminLoading() {
  return (
    <div role="status" aria-busy="true" className="w-full space-y-6">
      <span className="sr-only">Loading admin page</span>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Shimmer tone="lav" className="h-10 w-64 rounded-xl" />
          <Shimmer tone="paper" className="mt-2.5 h-5 w-48 rounded-pill" />
        </div>
        <Shimmer tone="ink" className="h-11 w-36 rounded-pill" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Shimmer tone="paper" className="h-28 rounded-card" />
        <Shimmer tone="sky" className="h-28 rounded-card" />
        <Shimmer tone="lime" className="h-28 rounded-card" />
        <Shimmer tone="peach" className="h-28 rounded-card" />
      </div>
      <Shimmer tone="paper" className="h-96 rounded-card" />
    </div>
  );
}
