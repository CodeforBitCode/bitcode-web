import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "./db";
import { requestLimits } from "./db/schema";

const policies = {
  enquiry: { limit: 5, seconds: 600 },
  login: { limit: 10, seconds: 60 },
  forgot: { limit: 10, seconds: 900 },
  reset: { limit: 20, seconds: 900 },
  change: { limit: 15, seconds: 900 },
} as const;

type Endpoint = keyof typeof policies;

async function consume(bucket: string, seconds: number) {
  // A single atomic upsert across regions. Bound cleanup work on each call.
  const result = await getDb().execute<{ hits: number; retry: number }>(sql`
    with expired as (
      delete from ${requestLimits} where bucket in (
        select bucket from ${requestLimits}
        where expires_at <= now() and bucket <> ${bucket}
        order by expires_at limit 8 for update skip locked
      )
    )
    insert into ${requestLimits} as r (bucket, hits, expires_at)
    values (${bucket}, 1, now() + ${seconds} * interval '1 second')
    on conflict (bucket) do update set
      hits = case when r.expires_at <= now() then 1 else r.hits + 1 end,
      expires_at = case when r.expires_at <= now() then excluded.expires_at else r.expires_at end
    returning hits, greatest(1, ceil(extract(epoch from expires_at - now())))::int as retry
  `);
  return result.rows[0];
}

export async function limitedResponse(
  request: Request,
  endpoint: Endpoint,
  handler: () => Promise<Response>,
  count = consume,
) {
  const { limit, seconds } = policies[endpoint];
  try {
    // Only trust the platform-provided address on Vercel.
    const address = process.env.VERCEL === "1"
      ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim()
      : undefined;
    const bucket = createHmac("sha256", process.env.DATABASE_URL || "local")
      .update(`bitcode:${endpoint}:${address || "shared"}`).digest("hex");
    const { hits, retry } = await count(bucket, seconds);
    if (hits > limit) {
      return Response.json(
        { success: false, code: "RATE_LIMITED", message: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retry), "Cache-Control": "private, no-store" } },
      );
    }
    const response = await handler();
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    console.error(JSON.stringify({ level: "error", event: "request_unavailable", endpoint }));
    return Response.json(
      { success: false, code: "SERVICE_UNAVAILABLE" },
      { status: 503, headers: { "Retry-After": "30", "Cache-Control": "private, no-store" } },
    );
  }
}

export async function allowPasswordAttempt(action: "forgot" | "reset" | "change", account: string) {
  const bucket = createHmac("sha256", process.env.DATABASE_URL || "local")
    .update(`bitcode:account:${action}:${account}`).digest("hex");
  const { hits } = await consume(bucket, 900);
  return hits <= (action === "forgot" ? 3 : 5);
}
