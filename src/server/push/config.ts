import "server-only";

import { timingSafeEqual } from "node:crypto";

export interface VapidConfig {
  readonly publicKey: string;
  readonly privateKey: string;
  readonly subject: string;
}

/**
 * Reads VAPID settings from env. Returns null if any required key is missing
 * so the app works without push configured and hides opt-in UI.
 */
export function getVapidConfig(): VapidConfig | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();

  if (!publicKey || !privateKey || !subject) {
    return null;
  }

  return { publicKey, privateKey, subject };
}

export function isPushConfigured(): boolean {
  return getVapidConfig() !== null;
}

export type CronAuthResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly status: 401 | 503; readonly error: string };

/**
 * Validates `Authorization: Bearer <CRON_SECRET>` for scheduled cron routes.
 * Always refuses when CRON_SECRET is unset or empty.
 */
export function verifyCronSecret(authHeader: string | null): CronAuthResult {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return { ok: false, status: 503, error: "CRON_SECRET is not configured" };
  }

  const expected = `Bearer ${secret}`;
  if (!authHeader) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  return { ok: true };
}
