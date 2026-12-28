import "server-only";
import { getMockUser } from "@/server/admin/mock/people";

export async function getOnboardingStatus(userId: string): Promise<{ onboarded: boolean }> {
  if (!userId) {
    return { onboarded: false };
  }

  if (process.env.DATA_SOURCE !== "real") {
    const mockUser = getMockUser(userId);
    if (mockUser) {
      return { onboarded: Boolean(mockUser.onboardedAt) };
    }
    return { onboarded: true };
  }

  const { db } = await import("@/server/db");
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { onboardedAt: true },
  });
  return {
    onboarded: Boolean(user?.onboardedAt),
  };
}
