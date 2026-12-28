import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Shimmer } from "@/components/ui";
import { requireAdmin } from "@/server/admin/guard";
import { logoutAction } from "@/server/auth/actions";
import { AdminChrome } from "./AdminChrome";

export const metadata: Metadata = {
  title: "Admin · shiftly",
};

function AdminLayoutSkeleton() {
  return (
    <div className="min-h-dvh bg-cream">
      <div className="flex min-h-dvh items-center justify-center px-6 lg:hidden">
        <Shimmer tone="paper" className="h-64 w-full max-w-md rounded-card" />
      </div>
      <div className="hidden min-h-dvh lg:flex">
        <aside
          aria-hidden="true"
          className="fixed inset-y-0 left-0 flex w-[248px] flex-col justify-between border-r border-muted bg-paper px-5 py-6"
        >
          <div>
            <Shimmer tone="lav" className="h-8 w-28 rounded-xl" />
            <Shimmer tone="paper" className="mt-2 h-4 w-24 rounded-pill" />
            <div className="mt-7 flex flex-col gap-2">
              <Shimmer tone="ink" className="h-11 w-full rounded-pill" />
              <Shimmer tone="paper" className="h-11 w-full rounded-pill" />
              <Shimmer tone="paper" className="h-11 w-full rounded-pill" />
              <Shimmer tone="paper" className="h-11 w-full rounded-pill" />
              <Shimmer tone="paper" className="h-11 w-full rounded-pill" />
              <Shimmer tone="paper" className="h-11 w-full rounded-pill" />
            </div>
          </div>
          <div className="flex flex-col gap-3 border-t border-muted pt-4">
            <Shimmer tone="lime" className="h-10 w-full rounded-pill" />
            <Shimmer tone="sky" className="h-14 w-full rounded-2xl" />
            <Shimmer tone="ink" className="h-10 w-full rounded-pill" />
          </div>
        </aside>
        <div className="min-w-0 flex-1 p-8 lg:ml-[248px]">
          <Shimmer tone="lav" className="h-12 w-72 rounded-xl" />
          <Shimmer tone="paper" className="mt-6 h-80 rounded-card" />
        </div>
      </div>
    </div>
  );
}

async function AdminLayoutContent({ children }: { children: ReactNode }) {
  const viewer = await requireAdmin();

  return (
    <AdminChrome
      viewer={{
        name: viewer.name,
        avatarKey: viewer.avatarKey,
      }}
      logout={
        <form action={logoutAction} className="w-full">
          <button
            type="submit"
            className="inline-flex min-h-10 w-full items-center justify-center rounded-pill bg-muted px-4 text-sm font-bold text-ink transition-colors hover:bg-peach focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lav-ink"
          >
            Log out
          </button>
        </form>
      }
    >
      {children}
    </AdminChrome>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminLayoutSkeleton />}>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </Suspense>
  );
}
