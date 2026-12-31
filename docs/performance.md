# Performance operations

Apply migration 0002 before deploying. It only adds request_limits and an expiry index.
Use the existing server-only DATABASE_URL. Vercel supplies VERCEL and x-vercel-forwarded-for.
Other hosts share a fallback bucket until a trusted proxy is configured.

Wrap POST handlers in limitedResponse(request, endpoint, handler) at the Node route boundary.
Keep origin checks, authorization, body validation and privateResponse inside the handler.
All attempts count, including invalid requests. Per address, login allows 10/minute and
enquiry allows 5/10 minutes. The database atomically resets windows and removes up to
eight expired rows per request. HMAC keys rotate with database credentials.
HTTP 429 includes Retry-After in seconds. Storage errors fail closed with 503.
Identical normalized enquiries reuse the original result for five minutes, serialized
by transaction-scoped advisory locks. No mutation is automatically retried.

Neon HTTP keeps these controls distributed without additional services. Upstash REST
would add another failure mode and credentials. Reconsider if counter traffic dominates
database load. No additional fixed cost within existing quotas. Each protected POST
adds one database round trip. Search is submit-only. Session reuse lasts one render
request and private records are never placed in a CDN cache.

To roll back, revert application changes and leave the additive table in place.
