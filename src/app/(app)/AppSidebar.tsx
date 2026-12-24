import { Suspense } from "react";
import { SideNavSkeleton } from "@/components/ui";
import { Role } from "@/generated/prisma/client";
import { logoutAction } from "@/server/auth/actions";
import { getViewer } from "@/server/auth/session";
import { AppSideNav } from "./AppSideNav";

const ROLE_LABEL: Record<Role, string> = {
  [Role.EMPLOYEE]: "Employee",
  [Role.MANAGER]: "Manager",
  [Role.ADMIN]: "Admin",
};

async function SidebarContent() {
  const viewer = await getViewer();
  if (!viewer) return <SideNavSkeleton />;
  return (
    <AppSideNav
      viewer={{ name: viewer.name, avatarKey: viewer.avatarKey, subtitle: ROLE_LABEL[viewer.role] }}
      managerHref={viewer.role === Role.EMPLOYEE ? undefined : "/manager"}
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
    />
  );
}

/** Desktop sidebar of the employee app. Reads the session, so it streams inside Suspense. */
export function AppSidebar() {
  return (
    <Suspense fallback={<SideNavSkeleton />}>
      <SidebarContent />
    </Suspense>
  );
}
