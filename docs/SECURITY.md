# BitCode security handoff

## Authentication and database access

Use the [staff password operations runbook](PASSWORD-RECOVERY.md) for deployment, mailbox proof, alerts and emergency access. The application requires the restricted bitcode_runtime login. Operator credentials stay off application hosts. Review scripts/runtime-role.sql for grants.

PostgreSQL counters enforce login limits of 10 requests per minute and enquiries of 5 per 10 minutes. Authentication locks a credential after five failures for 15 minutes. Rate limits use keyed digests and trust only platform-provided IP metadata on Vercel. Do not log request bodies, credentials, recovery links or raw identifiers.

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
