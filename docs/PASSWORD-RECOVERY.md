# Staff password operations

Staff use **Forgot password?** on `/admin/login` or **Account settings** at `/admin/settings`. Active admin and marketing accounts require a verified mailbox matching the current email. Existing passwords still work at login. Both password operations revoke all sessions and outstanding links, clear failed login counters and queue an alert. Sign in again manually.

## Activation checklist

1. Confirm the intended Neon project, database, branch ID and endpoint independently in the console. Keep development, preview and production credentials separate. Only use synthetic users in development. Production writes, deployment and merge require explicit approval.
2. Follow the database instructions below. Check that the runtime URL uses the restricted login before enabling this build. An owner URL will be rejected for **all** application database operations.
3. Configure a delivery adapter, a trusted application origin and a cron secret. Ensure the sender and recovery inbox are independent. Verify delivery using a controlled mailbox before enabling real recovery. Confirm the link arrives unchanged, expires, and cannot be reused. Verify receipt of the password-change alert and rejection of old sessions.
4. Verify the existing administrator with `npm run admin:verify`. Check the operator audit and confirm recovery eligibility before relying on email. Historical timestamps alone do not count as proof.
5. Monitor delivery failures and the queue. If rollback is required, keep the new schema, stop issuing links, revoke pending links using an approved operator transaction and drain alerts. Never restore earlier password hashes or sessions.

## Database and migration history

Keep `MIGRATION_DATABASE_URL` and `EXPECTED_NEON_BRANCH_ID` on a trusted operator workstation, outside the application process. Use a named, short-lived operator account. Never copy these values to Vercel, CI or a browser. Use a protected environment injection mechanism and disable command tracing. Keep separate secrets for each branch. For a network restricted to the Neon pooler HTTPS host, the CLI accepts `NEON_POOLER_HTTPS=1` with Node's environment proxy and trusted CA support.

- Run `npm run db:check` then `npm run db:migrate`. The first checks metadata only. The second checks the branch before writes, validates the recorded hash and timestamp prefix, then commits each migration with its journal record. Concurrent runs serialize on the journal. An empty journal with an existing application schema requires investigation.
- On **engg-dev only**, the previous empty journal was reconciled using `scripts/reconcile-dev.ts`. This one-time tool replays 0000–0003 in a fresh, isolated schema and compares both directions of the catalog descriptions for tables, columns, defaults, constraints, indexes, enums, triggers and functions. It rehearses journal insertion in the sandbox by default. The explicit apply mode repeats the comparison and requires an empty journal and the pinned development branch ID. Do not run it on a database with newer migrations or use it to stamp other environments.
- Migration 0004 adds reset digests. Migration 0005 adds operator-only mailbox proofs and audit records, an alert queue and a unique lowercased email index. Check for surrounding spaces and duplicates grouped by `lower(btrim(email))` before rollout. Stop and resolve identity conflicts independently. No records are automatically merged, verified or deleted.
- Run `npm run db:runtime` once on a new database with the required role-management permission. Review [the grants](../scripts/runtime-role.sql). On engg-dev the role already exists. Set a unique generated password securely in Neon for `bitcode_runtime` and place only its restricted connection string in server-side `DATABASE_URL`. Do not grant ownership, membership in elevated roles, access to the operator audit, or writes to verified mailboxes, identities or RBAC. Recheck grants after migrations and branch cloning. Verify login, enquiries and business functions with the restricted login.

## Delivery without a custom domain

The recommended initial option is a dedicated consumer Gmail sender if app passwords are available. No BitCode DNS records or additional subscription are needed. Check current [Google app password eligibility](https://support.google.com/accounts/answer/185833) and [sending limits](https://support.google.com/mail/answer/22839). Google may block serverless sign-ins. Test from the actual approved hosting environment before relying on it.

| Server-side variable | Configuration |
| --- | --- |
| `PASSWORD_ORIGIN` | Exact HTTPS origin without a path, port or trailing slash. Use `https://bitcode-web.vercel.app` only for the approved production app. Use a separate trusted test origin for development. |
| `PASSWORD_MAIL_PROVIDER` | Explicitly select `gmail` or `resend`. No automatic fallback. |
| `PASSWORD_MAIL_FROM` | Bare sender address. For Gmail this is the dedicated Gmail login. |
| `GMAIL_APP_PASSWORD` | Gmail only. Enable two-step verification and generate a dedicated 16-character app password. Never use the normal Google password. |
| `RESEND_API_KEY` | Resend only. Use a sending-only key restricted to the verified domain. |
| `CRON_SECRET` | Random secret, at least 32 bytes encoded in hex. Protects the Vercel retry job. |

Use server-side sensitive environment variables. The operator CLI needs the mail configuration for proof, but no cron secret. Do not use public environment variables, send secrets in chat or check credentials into Git. Disable SMTP debugging, tracking, link rewriting, request body logging, analytics on password forms and tracing of sensitive parameters. Restrict provider message retention and mailbox access, including Gmail Sent mail. Mail providers and recipients necessarily receive bearer links. BitCode does not persist raw links, verification codes or reset tokens.

**Gmail** uses Nodemailer on the Node.js runtime, implicit TLS on port 465 with certificate verification, bounded socket timeouts and no persistent pool. It requires outbound SMTP connectivity. The Edge runtime is unsuitable. Use an account separate from the administrator's mailbox, secure it with MFA and keep offline recovery codes. Rotate the app password after an incident or Google account password change. Do not lower account protections to enable app passwords.

**Resend** uses HTTPS with a bounded timeout. The [test sender](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain) can only reach the address associated with the Resend account. Even for a matching sole administrator it cannot support arbitrary replacement inboxes. This application rejects that sender for operational use. The Vercel hostname does not grant control of sending-domain DNS. For a future switch, verify a domain you control, configure SPF, DKIM and DMARC, disable tracking, check [free quotas](https://resend.com/pricing), set the sender and key, and switch the provider variable. Authentication and database code stay unchanged.

## Delivery guarantees and monitoring

- A valid forgot request returns 202 before mailbox lookup or sending. Missing configuration returns 503 uniformly. Links and mailbox challenges receive at most one transient retry in memory. Request a fresh link after delivery failure. The 15-minute expiry is measured from issuance.
- Authenticated changes and already-issued valid resets can complete during a mail outage. The transaction writes a change alert with just the recipient, user ID, event ID, timestamps and attempt count. The message contains no credential. A failed database enqueue rolls back the entire change.
- Next.js `after` handles immediate delivery and checks pending alerts after successful login. A daily Vercel cron at 03:15 UTC provides a fallback compatible with daily scheduling. Authorize the internal job only with the cron secret. Actual execution is subject to the hosting plan and function lifetime. Check the deployment's scheduler and secret after approval.
- Workers claim up to three events using row locks, with four total attempts. Retry eligibility begins after 2 minutes, 15 minutes, then 1 hour. Delivery waits for the next worker invocation, potentially a day. Successful sends remove the record. A crash after delivery may result in a duplicate. Resend receives a stable idempotency key and Gmail a stable Message-ID.
- Alert on `password_task_failed`, `password_alert_deferred`, `password_alert_worker_failed`, `password_alert_retry` and `password_alert_exhausted`. Check provider bounces separately. Monitor aggregate queue age and counts without exporting recipient data. Missing configuration leaves queued alerts intact. After four attempts review failed rows, independently notify the verified owner and remove resolved events under the incident retention policy. Do not blindly reset attempt counters.

## Mailbox ownership and emergency procedure

- On a trusted interactive terminal use `npm run admin:create` for new staff and `npm run admin:verify` for existing staff. The mailbox holder must enter the random code in the supervised terminal within ten minutes. The single attempt is bound to that process and target. Never request a forwarded code or give the mailbox holder shell access. Losing the terminal requires a fresh proof. Passwords and codes use hidden input.
- Before an incident, keep independent offline recovery for the mailbox, Neon, GitHub, email provider and Vercel. Record the administrator's UUID and registered address in a protected inventory. Test recovery regularly with a synthetic account.
- Secure the registered mailbox and remove suspicious forwarding rules and sessions. Prefer ordinary password reset. If the administrator cannot regain access, verify their identity and ownership using independent offline inventory and provider records. Document explicit authorization for the exact account and database in a ticket. Stop on any discrepancy.
- With authorized short-lived operator credentials, run `npm run admin:recover`. Enter the inventory UUID, recorded address, independently confirmed destination, ticket reference such as `OPS-123`, and matching branch ID. Enter a new unique password and prove possession of the destination mailbox. Restore a working sender first if necessary. There is no HTTP bypass or mail-free override.
- The operator transaction requires an active admin, locks credentials, sets the verified address and Argon2id hash, resets lockout, deletes sessions and reset links, queues an alert and records the action. The audit records database actor, UUID, ticket, operation and timestamp. Review starts without completion before retrying. Preserve restricted external incident records since a database owner can modify database logs.
- Confirm the new login and alert, old session rejection, expected role and address. Review account activity, rotate compromised secrets and revoke temporary operator access.

## Controls and tests

POST handlers enforce matching origin, bounded JSON and no-store responses. Vercel IP limits per 15 minutes are 10 requests, 20 redemptions and 15 changes. Account limits are 3, 5 and 5 respectively. Other hosts share a conservative IP bucket. Existing login accepts 12–128 characters. New passwords require at least 15 Unicode code points within the existing 128 UTF-16 unit maximum, with offline common-password, repetition and sequence screening. New hashes use Argon2id.

A 32-byte random bearer value travels in a URL fragment removed on hydration. Only its SHA-256 digest is stored. GET cannot consume it. Under READ COMMITTED, the credential lock precedes a fresh eligibility and proof check, then credential update, alert insertion and revocations commit together. Tokens belong to users. Future audiences require separate permission checks and explicit audience binding. No student portal is enabled.

After building, install Chromium and run the following on a non-root machine with local ports 55437 and 35671 free.

```sh
npm ci --prefix scripts/integration --ignore-scripts
npm run test:recovery
```

CI runs the real Next.js forms and endpoints against disposable PostgreSQL under the restricted role. Only the Neon HTTP wire and external email transport are replaced. The integration suite covers concurrent redemption, rollback, expired and reused tokens, RBAC, operator recovery, normalized uniqueness, provider failure and retry limits. It requires no live credentials.
