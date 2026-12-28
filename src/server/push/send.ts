import "server-only";

import { sendNotification } from "web-push";
import { getVapidConfig } from "./config";
import {
  deletePushSubscriptionsByIds,
  type StoredPushSubscription,
} from "./subscriptions";

export interface PushNotificationPayload {
  readonly title: string;
  readonly body: string;
  readonly url: string;
  readonly tag?: string;
}

export interface PushSendResult {
  readonly sent: number;
  readonly failed: number;
  readonly removed: number;
  readonly skipped: boolean;
}

const PUSH_TTL_SECONDS = 60 * 60 * 12;

export function isDeadSubscriptionError(err: unknown): boolean {
  if (typeof err !== "object" || err === null || !("statusCode" in err)) {
    return false;
  }
  const code = (err as { statusCode?: unknown }).statusCode;
  return code === 404 || code === 410;
}

/**
 * Sends a web push notification to the given subscriptions.
 * Automatically deletes 404/410 dead subscriptions and never throws.
 */
export async function sendPushToSubscriptions(
  subscriptions: readonly StoredPushSubscription[],
  payload: PushNotificationPayload,
): Promise<PushSendResult> {
  const vapid = getVapidConfig();
  if (!vapid) {
    return { sent: 0, failed: 0, removed: 0, skipped: true };
  }
  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, removed: 0, skipped: false };
  }

  const body = JSON.stringify(payload);
  const options = {
    vapidDetails: {
      subject: vapid.subject,
      publicKey: vapid.publicKey,
      privateKey: vapid.privateKey,
    },
    TTL: PUSH_TTL_SECONDS,
  };

  let sent = 0;
  let failed = 0;
  const deadIds: string[] = [];

  try {
    const outcomes = await Promise.allSettled(
      subscriptions.map((sub) =>
        sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body,
          options,
        ),
      ),
    );

    outcomes.forEach((outcome, index) => {
      if (outcome.status === "fulfilled") {
        sent += 1;
        return;
      }
      const sub = subscriptions[index];
      if (sub && isDeadSubscriptionError(outcome.reason)) {
        deadIds.push(sub.id);
        return;
      }
      failed += 1;
      console.warn("Web push delivery failed:", outcome.reason);
    });

    if (deadIds.length > 0) {
      try {
        await deletePushSubscriptionsByIds(deadIds);
      } catch (cleanupErr) {
        console.warn("Failed to remove dead push subscriptions:", cleanupErr);
      }
    }
  } catch (err) {
    console.warn("Web push batch failed:", err);
  }

  return {
    sent,
    failed,
    removed: deadIds.length,
    skipped: false,
  };
}
