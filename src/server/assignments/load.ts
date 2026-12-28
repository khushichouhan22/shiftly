import "server-only";

import type { MyAssignmentsView } from "@/lib/assignments";

/** Stub: the data worker replaces this body (keep the signature). */
export async function loadMyAssignments(userId: string): Promise<MyAssignmentsView> {
  void userId;
  return { teamName: null, items: [] };
}
