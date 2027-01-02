# Staff password recovery

Active users with verified email, credentials and `admin:access` (admin or marketing) can request a link from `/admin/login`. Account settings at `/admin/settings` requires a staff session and the current password. Both flows use the existing 12–128 character policy and Argon2id. Success clears the login lock, signs out every device, invalidates every outstanding link and schedules an alert to the registered mailbox. Sign in again manually.

## Rollout

1. In the Neon console select the correct project and **engg-dev**. Match its branch ID, database and endpoint against the intended connection using the console's Connect panel. Account for the pooler's `-pooler` suffix. Do not print the connection string. Stop on mismatch or if the branch cannot be confirmed. Check for duplicate case-insensitive staff addresses and confirm mailbox ownership before setting any missing verification timestamps.
2. Review the pending migration history. With a separate migration role and an isolated environment, run `npm run db:check` then `npm run db:migrate` against that verified branch. Migration 0004 adds an empty table and two indexes. The runtime needs SELECT, INSERT, DELETE on password_resets and UPDATE privilege on one column (e.g. expires_at) for the cleanup row lock. Include UPDATE on user_credentials.password_changed_at alongside existing credential, session and request_limits permissions. Use the default READ COMMITTED isolation.
3. Configure server-only variables separately for each approved environment. No email is sent until configured. Without complete configuration all three password endpoints return 503 and existing login remains available.
   - `PASSWORD_ORIGIN` is the exact trusted HTTPS origin, e.g. `https://staff.example.org`, with no path, port or trailing slash. Use the host serving this app and the same database. Never use request headers to build the link.
   - `PASSWORD_MAIL_FROM` is a bare address on a verified sending domain. Verify SPF and DKIM through the provider's DNS records, set DMARC and disable click tracking, open tracking and URL rewriting.
   - `RESEND_API_KEY` is a domain-scoped sending-only key in the Vercel secret store. Keep preview and production secrets separate. Never give previews production mail or database access.
4. With approval, check delivery using a controlled test mailbox and isolated data. Verify link preservation including the fragment, 15-minute expiry, alert receipt and rejection of the prior session. Monitor provider quotas, bounces and the generic `password_mail_failed` event. Next.js `after` runs within the function lifetime. Delivery is best effort with a five-second transport timeout. A failed alert cannot undo a committed change. Investigate and re-notify the verified owner without sending credentials. Request a fresh link if delivery fails.
5. Production writes and deployments require separate approval. For rollback disable mail configuration and roll back the app, leaving the additive table in place. Revoke outstanding links before re-enabling. Never restore stale credential or session data.

### Email choice

No mail provider was configured. [Resend Free](https://resend.com/pricing) supports a small staff workload via HTTPS and a restricted key without a new runtime package. [Brevo Free](https://www.brevo.com/pricing/) also offers transactional mail with sender verification and an API key, but requires a different adapter. Check current quotas and retention terms before activation. Keep billing upgrades disabled. No provider account or subscription is created by the code. Restrict access to provider message history as email necessarily contains bearer links.

## Security and reuse

- POST only, mandatory matching Origin, same-origin Fetch Metadata when present, bounded JSON and private no-store responses. Requests for syntactically valid addresses return the same 202 before eligibility, account throttling or mail work. Requesting a link never locks the account or cancels earlier links.
- The existing PostgreSQL limiter counts keyed digests. Over 15 minutes the IP limits for request/reset/change are 10/20/15, with account limits 3/5/5. Request counts use normalized email. Reset counts use the owner of a valid digest before Argon2, and changes use authenticated user ID. Invalid links have no identifiable account. Only Vercel's platform header supplies the IP. Other environments share a conservative bucket.
- 32 random bytes are sent as a base64url fragment. The form removes it from history and submits it only in the HTTPS POST body. Reopen the email after refreshing. GET cannot spend a link. PostgreSQL stores only SHA-256 digests, user ID, registered address and expiry. Issuance cleans up expired rows in bounded batches. Never record request bodies, full links, cookies, query parameters or provider payloads in logs, analytics, traces or support tickets.
- Login, issuance and password updates serialize on the credential row. The Neon HTTP batch locks first and checks eligibility, email and unexpired proof again before writing. Password rotation and both deletions succeed or roll back together. A stale login cannot mint a session after rotation.
- Tokens belong to users. Staff eligibility is centralized in `lib/auth/password-repository.ts` and follows RBAC. For future audiences, bind issuance and redemption to the intended permission and audience, use separate routes and review guardian and mailbox verification rules. No student-facing access is enabled.

## Sole administrator emergency procedure

1. Before an incident, keep independent MFA recovery codes for the mailbox, DNS, Neon, GitHub, Vercel and email provider offline. Record the sole administrator's immutable user ID and verified address in the protected operations inventory.
2. From a trusted device, secure the mailbox first. Revoke unknown sessions, forwarding rules and app passwords. Verify DNS and sender settings. Restore delivery and use the normal reset flow whenever possible.
3. If mailbox access cannot be restored, verify the owner independently against the offline inventory and provider ownership records. Record explicit authorization for the exact branch and account. Stop if identity or branch is uncertain. Establish and independently verify a replacement MFA-protected mailbox. Never accept an address supplied only by an inbound support request.
4. An authorized database operator using short-lived credentials can rebind the mailbox. Rehearse on verified engg-dev with synthetic data first. In a parameterized transaction lock the credential and user rows by recorded UUID, check the old address, active status and admin role, and require exactly one match. Replace the password hash with an Argon2id hash of a fresh, discarded 32-byte random secret using the project's hashPassword helper. Update password_changed_at and the verified address and verification timestamp, then delete all auth_sessions and password_resets for that UUID. Check affected rows before commit and roll back on any discrepancy. Keep SQL parameter capture off. Do not create a second admin, expose a recovery endpoint or send temporary passwords.
5. Use normal recovery at the new mailbox. Confirm the alert, successful login, rejected old sessions and unchanged roles. Review account activity, rotate compromised infrastructure secrets, revoke operator access and record timestamps, approvals and outcome without secrets.

## Isolated integration test

On a non-root development machine with port 55437 free, install the disposable test dependency outside the application lockfile and run the test from the repository root.

```sh
npm install --prefix scripts/integration --no-save --package-lock=false embedded-postgres@17.12.0-beta.19
node --import tsx scripts/integration/password.mjs
```

The harness overrides DATABASE_URL, applies all migrations to a fresh local PostgreSQL cluster and maps Neon HTTP requests to separate local connections. It tests race winners, rollback on failed session deletion, expiry, stale credentials, replay, role exclusion and concurrent rate limits. It never needs Neon or a mail key.
