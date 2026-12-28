import { Shimmer } from "@/components/ui";

export default function AssignmentsLoading() {
  return (
    <div role="status" aria-busy="true" className="w-full space-y-6">
      <span className="sr-only">Loading assignments</span>
      <div className="space-y-3">
        <Shimmer tone="lav" className="h-6 w-40 rounded-pill" />
        <Shimmer tone="lav" className="h-11 w-72 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-4">
          <div className="flex gap-2">
            <Shimmer tone="paper" className="h-10 w-24 rounded-pill" />
            <Shimmer tone="paper" className="h-10 w-24 rounded-pill" />
            <Shimmer tone="paper" className="h-10 w-28 rounded-pill" />
            <Shimmer tone="paper" className="h-10 w-28 rounded-pill" />
          </div>
          <Shimmer tone="paper" className="h-96 rounded-card" />
        </div>
        <Shimmer tone="sky" className="h-80 rounded-card" />
      </div>
    </div>
  );
}
