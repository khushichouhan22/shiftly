import type { NextRequest } from "next/server";
import { runDailyPushReminders, verifyCronSecret } from "@/server/push";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(req: NextRequest) {
  const auth = verifyCronSecret(req.headers.get("authorization"));
  if (!auth.ok) {
    return Response.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE },
    );
  }

  const result = await runDailyPushReminders();
  return Response.json({ ok: true, ...result }, { headers: NO_STORE });
}
