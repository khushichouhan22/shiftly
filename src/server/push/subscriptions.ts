import "server-only";

import { z } from "zod";

export const PushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .url("Invalid push endpoint")
    .max(2048)
    .refine((url) => url.startsWith("https://"), "Push endpoint must use HTTPS"),
  keys: z.object({
    p256dh: z.string().min(1, "Missing p256dh key").max(512),
    auth: z.string().min(1, "Missing auth key").max(512),
  }),
});

export type PushSubscriptionInput = z.infer<typeof PushSubscriptionSchema>;

export interface StoredPushSubscription {
  readonly id: string;
  readonly userId: string;
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

const g = globalThis as {
  __shiftlyMockPushSubscriptions?: Map<string, StoredPushSubscription>;
  __shiftlyMockPushSeq?: number;
};

function getMockStore(): Map<string, StoredPushSubscription> {
  if (!g.__shiftlyMockPushSubscriptions) {
    g.__shiftlyMockPushSubscriptions = new Map();
  }
  return g.__shiftlyMockPushSubscriptions;
}

export function resetMockPushSubscriptions(): void {
  g.__shiftlyMockPushSubscriptions = undefined;
  g.__shiftlyMockPushSeq = undefined;
}

export function listAllMockSubscriptions(): StoredPushSubscription[] {
  return Array.from(getMockStore().values());
}

export async function savePushSubscription(
  userId: string,
  input: PushSubscriptionInput,
): Promise<void> {
  if (process.env.DATA_SOURCE !== "real") {
    const store = getMockStore();
    const existing = store.get(input.endpoint);
    if (existing) {
      store.set(input.endpoint, {
        ...existing,
        userId,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
      });
      return;
    }
    g.__shiftlyMockPushSeq = (g.__shiftlyMockPushSeq ?? 0) + 1;
    store.set(input.endpoint, {
      id: `push-mock-${g.__shiftlyMockPushSeq}`,
      userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    });
    return;
  }

  const { db } = await import("@/server/db");
  await db.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    update: {
      userId,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
    create: {
      userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
  });
}

export async function removePushSubscription(
  userId: string,
  endpoint?: string,
): Promise<number> {
  if (process.env.DATA_SOURCE !== "real") {
    const store = getMockStore();
    let removed = 0;
    for (const [key, sub] of store.entries()) {
      if (sub.userId === userId && (!endpoint || sub.endpoint === endpoint)) {
        store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  const { db } = await import("@/server/db");
  const result = await db.pushSubscription.deleteMany({
    where: endpoint ? { userId, endpoint } : { userId },
  });
  return result.count;
}

export async function listUserSubscriptionEndpoints(
  userId: string,
): Promise<string[]> {
  if (process.env.DATA_SOURCE !== "real") {
    return listAllMockSubscriptions()
      .filter((s) => s.userId === userId)
      .map((s) => s.endpoint);
  }

  const { db } = await import("@/server/db");
  const rows = await db.pushSubscription.findMany({
    where: { userId },
    select: { endpoint: true },
  });
  return rows.map((r) => r.endpoint);
}

export async function deletePushSubscriptionsByIds(
  ids: readonly string[],
): Promise<void> {
  if (ids.length === 0) return;

  if (process.env.DATA_SOURCE !== "real") {
    const idSet = new Set(ids);
    const store = getMockStore();
    for (const [key, sub] of store.entries()) {
      if (idSet.has(sub.id)) {
        store.delete(key);
      }
    }
    return;
  }

  const { db } = await import("@/server/db");
  await db.pushSubscription.deleteMany({
    where: { id: { in: [...ids] } },
  });
}
