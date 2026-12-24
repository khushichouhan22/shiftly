import { Shimmer } from "@/components/ui";

export default function AssignmentsLoading() {
  return (
    <div role="status" aria-busy="true" className="px-8 py-8">
      <span className="sr-only">Loading assignments</span>
      <Shimmer tone="lav" className="h-12 w-72 rounded-xl" />
      <Shimmer tone="sky" className="mt-6 h-96 rounded-card" />
    </div>
  );
}
