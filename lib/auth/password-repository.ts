import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { appRoles, hasPermission } from "./roles";

// Keep the staff boundary in one place, including the final write.
const roles = appRoles.filter(role => hasPermission([role], "admin:access"));
const eligible = sql`u.status = 'active' and u.email_verified_at is not null
  and exists (select 1 from staff_mailboxes m where m.user_id = u.id and m.email = u.email)
  and exists (select 1 from user_roles r where r.user_id = u.id
    and r.role in (${sql.join(roles.map(role => sql`${role}`), sql`, `)}))`;

export async function issueReset(email: string, digest: string) {
  const result = await getDb().execute<{ email: string }>(sql`
    with expired as (
      delete from password_resets where token_hash in (
        select token_hash from password_resets where expires_at <= now()
        order by expires_at limit 50 for update skip locked
      )
    )
    insert into password_resets (user_id, email, token_hash, expires_at)
    select u.id, u.email, ${digest}, clock_timestamp() + interval '15 minutes'
    from users u join user_credentials c on c.user_id = u.id
    where lower(btrim(u.email)) = ${email} and ${eligible}
      and c.password_changed_at <= statement_timestamp()
    for update of c returning email
  `);
  return result.rows[0]?.email;
}

const validReset = (digest: string) => sql`exists (
  select 1 from password_resets p where p.user_id = u.id and p.email = u.email
    and p.token_hash = ${digest} and p.expires_at > clock_timestamp()
)`;

export async function resetOwner(digest: string) {
  const result = await getDb().execute<{ id: string; email: string }>(sql`
    select u.id, u.email from users u where ${validReset(digest)} and ${eligible}
  `);
  return result.rows[0];
}

type Proof = { digest: string } | { verifiedHash: string; sessionHash: string };

export async function rotatePassword(id: string, email: string, replacement: string, proof: Proof) {
  const db = getDb();
  const authorized = "digest" in proof ? validReset(proof.digest) : sql`
    c.password_hash = ${proof.verifiedHash} and exists (
      select 1 from auth_sessions s where s.user_id = u.id
        and s.token_hash = ${proof.sessionHash} and s.expires_at > clock_timestamp()
    )`;
  // Neon HTTP batches are transactions. Take the same lock as login and
  // issuance first, then recheck proof in a fresh READ COMMITTED snapshot.
  const [, changed] = await db.batch([
    db.execute(sql`select user_id from user_credentials where user_id = ${id} for update`),
    db.execute(sql`
      with changed as (
        update user_credentials c set password_hash = ${replacement},
          password_changed_at = clock_timestamp(), updated_at = clock_timestamp(),
          failed_login_attempts = 0, locked_until = null
        from users u where c.user_id = ${id} and u.id = c.user_id
          and u.email = ${email} and ${eligible} and ${authorized}
        returning c.user_id
      ), alerted as (
        insert into password_alerts (user_id, email) select user_id, ${email} from changed
      ), revoked as (
        delete from auth_sessions where user_id in (select user_id from changed)
      ), consumed as (
        delete from password_resets where user_id in (select user_id from changed)
      )
      select user_id from changed
    `),
  ]);
  return changed.rows.length === 1;
}
