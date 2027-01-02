import { timingSafeEqual } from "node:crypto";
import { drainAlerts } from "@/lib/auth/password-alerts";
import { privateResponse } from "@/lib/security/http";

export const runtime = "nodejs";

export function GET(request: Request) {
  return privateResponse(async () => {
    const key = process.env.CRON_SECRET;
    const expected = Buffer.from(`Bearer ${key}`);
    const received = Buffer.from(request.headers.get("authorization") ?? "");
    if (!key || key.length < 32 || received.length !== expected.length ||
        !timingSafeEqual(received, expected)) return new Response(null, { status: 401 });
    await drainAlerts();
    return new Response(null, { status: 204 });
  });
}
