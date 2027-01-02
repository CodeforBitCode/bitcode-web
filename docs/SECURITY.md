# BitCode security handoff

## Agent 4 integration

Agent 4 owns distributed counting, request identity and route wiring. Call a shared
`enforceRateLimit(request: Request, policy: Policy): Promise<Response | null>`
once before parsing, hashing or database access. Null continues. A rejection
returns 429, Retry-After in seconds, Cache-Control no-store and generic JSON.
Use trusted platform IP metadata, never arbitrary forwarded chains. Use keyed
digests for identifiers and never log bodies, credentials or raw identifiers.

| Policy | Route | Per IP |
| --- | --- | --- |
| login | POST /api/admin/login | 10 per 15 min |
| logout | POST /api/admin/logout | 30 per minute |
| enquiry | POST /api/enquiries | 5 per 10 min |
| list | GET /api/admin/enquiries | 60 per minute |
| status | PATCH /api/admin/enquiries/:id/status | 30 per minute across IDs |
| mcp | GET, POST, DELETE /mcp | 60 per minute |

Fail closed with generic 503 on login and enquiry limiter outages. Existing
database lockout applies after five failed attempts for 15 minutes. These limits
are a contract pending Redis integration. Do not add a second local limiter.

## Deployment

Set DATABASE_URL only on the server. Use a separate runtime role with schema
USAGE, SELECT on users and user_roles, SELECT and UPDATE of hash, failure,
lock and update fields on user_credentials, SELECT/INSERT/DELETE on auth_sessions,
and SELECT/INSERT plus UPDATE of status and updated_at on enquiries.
Reserve table ownership, migrations and staff creation for operators.
The inspected local connection owns all ten public tables. Verify Vercel's
role independently. No grants or credentials were changed.

Only NEXT_PUBLIC_SITE_URL is allowed as an optional public origin. MCP CORS
is public without credentials for stateless public data only. Keep staff and
enquiry APIs same-origin. Production cookies use Secure, HttpOnly and SameSite=Lax.

New hashes use Argon2id with 64 MiB, three iterations, one lane and random
16-byte salts. Five local samples measured 109–253 ms, median 129 ms.
Successful legacy verification triggers a conditional upgrade. Retain scrypt
verification until all accounts have migrated. See [password recovery](PASSWORD-RECOVERY.md) for
the single-use reset flow, database permissions and sole-admin runbook.

## Remaining checks

Public pages still allow inline script elements for Next hydration. Inline event
attributes are blocked. Keep React escaping and escaped structured data.
The development-only Drizzle Kit dependency chain reports four moderate audit
entries for esbuild. Do not expose development servers. Recheck after upstream updates.
