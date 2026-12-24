import { Suspense, type ReactNode } from "react";
import { ShiftLoaderHost } from "@/components/ui";
import { CelebrationProvider } from "@/features/celebrations";
import { AppSidebar } from "./AppSidebar";
import { AppTabBar } from "./AppTabBar";
import { DailyOpen } from "./DailyOpen";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <CelebrationProvider>
      {/* Phone and tablet: floating tab bar. From lg: fixed 248px sidebar. */}
      <AppSidebar />
      <div className="pb-28 lg:pb-0 lg:pl-[248px]">
        <Suspense fallback={null}>
          <DailyOpen />
        </Suspense>
        {children}
        <AppTabBar />
        <ShiftLoaderHost />
      </div>
    </CelebrationProvider>
  );
}
