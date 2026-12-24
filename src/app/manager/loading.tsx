import { Shimmer } from "@/components/ui";

export default function ManagerLoading() {
  return (
    <div role="status" aria-busy="true" className="w-full">
      <span className="sr-only">Loading team overview</span>

      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Shimmer tone="lav" className="h-10 w-64 rounded-xl" />
          <Shimmer tone="paper" className="mt-2.5 h-5 w-48 rounded-pill" />
        </div>
        <div className="flex gap-2">
          <Shimmer tone="ink" className="h-10 w-36 rounded-pill" />
          <Shimmer tone="paper" className="h-10 w-36 rounded-pill" />
        </div>
      </div>

      {/* 5 KPI cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Shimmer tone="paper" className="h-28 rounded-card" />
        <Shimmer tone="sky" className="h-28 rounded-card" />
        <Shimmer tone="lime" className="h-28 rounded-card" />
        <Shimmer tone="lav" className="h-28 rounded-card" />
        <Shimmer tone="peach" className="h-28 rounded-card" />
      </div>

      {/* Row 3: 14-day chart + Skills */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Shimmer tone="paper" className="h-80 rounded-card lg:col-span-8" />
        <Shimmer tone="peach" className="h-80 rounded-card lg:col-span-4" />
      </div>

      {/* Row 4: Team table + Needs attention & Assignments due */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Shimmer tone="paper" className="h-96 rounded-card lg:col-span-8" />
        <div className="flex flex-col gap-6 lg:col-span-4">
          <Shimmer tone="peach" className="h-44 rounded-card" />
          <Shimmer tone="sky" className="h-44 rounded-card" />
        </div>
      </div>
    </div>
  );
}
