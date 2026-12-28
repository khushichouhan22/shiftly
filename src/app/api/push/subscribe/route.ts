import type { NextRequest } from "next/server";
import { z } from "zod";
import { getViewer } from "@/server/auth/session";
import {
  isPushConfigured,
  PushSubscriptionSchema,
  removePushSubscription,
  savePushSubscription,
} from "@/server/push";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const UnsubscribeSchema = z.object({
  endpoint: z.string().url("Invalid push endpoint").max(2048).optional(),
});

async function resolveViewer() {
  try {
    return await getViewer();
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const viewer = await resolveViewer();
  if (!viewer) {
    return Response.json(
      { error: "Unauthenticated" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (!isPushConfigured()) {
    return Response.json(
      { error: "Push notifications are not configured" },
      { status: 503, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = PushSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid subscription" },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    await savePushSubscription(viewer.id, parsed.data);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    console.error("Failed to save push subscription:", err);
    return Response.json(
      { error: "Failed to save subscription" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const viewer = await resolveViewer();
  if (!viewer) {
    return Response.json(
      { error: "Unauthenticated" },
      { status: 401, headers: NO_STORE },
    );
  }

  let endpoint: string | undefined;
  const rawText = await req.text();
  if (rawText.trim().length > 0) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return Response.json(
        { error: "Invalid JSON body" },
        { status: 400, headers: NO_STORE },
      );
    }
    const parsed = UnsubscribeSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        { status: 400, headers: NO_STORE },
      );
    }
    endpoint = parsed.data.endpoint;
  }

  try {
    const removed = await removePushSubscription(viewer.id, endpoint);
    return Response.json({ ok: true, removed }, { headers: NO_STORE });
  } catch (err) {
    console.error("Failed to remove push subscription:", err);
    return Response.json(
      { error: "Failed to remove subscription" },
      { status: 500, headers: NO_STORE },
    );
  }
}
