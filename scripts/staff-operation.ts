import type { operatorDb } from "./operator-db";

type Connection = Awaited<ReturnType<typeof operatorDb>>;
export type Operation = {
  id: string;
  currentEmail: string;
  email: string;
  ticket: string;
  passwordHash?: string;
};

// Only called after independent identity confirmation and fresh mailbox proof.
// Lock credentials first to serialize with login and reset. Every assertion
// runs in the same transaction as the corresponding writes.
export async function commitOperation({ db, guard }: Connection, input: Operation) {
  const { id, currentEmail, email, passwordHash, ticket } = input;
  const emergency = !!passwordHash;
  if (!emergency && currentEmail !== email) throw new Error();
  await db.transaction([
    guard(),
    db`set local lock_timeout='5s'`,
    db`select user_id from user_credentials where user_id=${id} for update`,
    db`select 1/(count(*)=1)::int from (
      select u.id from users u join user_credentials c on c.user_id=u.id
      join user_roles r on r.user_id=u.id
      where u.id=${id} and lower(u.email)=${currentEmail} and u.status='active'
        and (r.role='admin' or (not ${emergency} and r.role='marketing'))
      order by r.role limit 1 for update of u,r
    ) target`,
    db`update users set email=${email}, email_verified_at=now(), updated_at=now() where id=${id}`,
    db`insert into staff_mailboxes(user_id,email) values (${id},${email})
       on conflict (user_id) do update set email=excluded.email,verified_at=now()`,
    db`delete from password_resets where user_id=${id}`,
    ...(passwordHash ? [
      db`update user_credentials set password_hash=${passwordHash}, failed_login_attempts=0,
         locked_until=null, password_changed_at=clock_timestamp(),updated_at=now() where user_id=${id}`,
      db`delete from auth_sessions where user_id=${id}`,
      db`insert into password_alerts(user_id,email) values (${id},${email})`,
    ] : []),
    db`insert into operator_audit(user_id,operation,ticket)
       values (${id},${emergency ? "recover" : "verify"},${ticket})`,
  ]);
}
