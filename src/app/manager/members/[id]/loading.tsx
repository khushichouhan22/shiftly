import { Shimmer } from "@/components/ui";

export default function MemberDetailLoading() {
  return (
    <div role="status" aria-busy="true" className="w-full space-y-6">
      <span className="sr-only">Loading team member details</span>
      <div className="flex items-center justify-between">
        <Shimmer tone="paper" className="h-10 w-44 rounded-pill" />
        <Shimmer tone="lime" className="h-7 w-32 rounded-pill" />
      </div>
      <Shimmer tone="lav" className="h-36 rounded-[26px]" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Shimmer tone="paper" className="h-44 rounded-card" />
            <Shimmer tone="paper" className="h-44 rounded-card" />
            <Shimmer tone="paper" className="h-44 rounded-card" />
            <Shimmer tone="paper" className="h-44 rounded-card" />
          </div>
          <Shimmer tone="paper" className="h-64 rounded-card" />
          <Shimmer tone="sky" className="h-80 rounded-card" />
        </div>
        <div className="space-y-6 lg:col-span-2">
          <Shimmer tone="paper" className="h-64 rounded-card" />
          <Shimmer tone="peach" className="h-64 rounded-card" />
        </div>
      </div>
    </div>
  );
}
