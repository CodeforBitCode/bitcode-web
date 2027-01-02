import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { mailConfiguration, mailFailure, sendPasswordMail } from "./password-mail";

export async function drainAlerts() {
  const mail = mailConfiguration();
  if (!mail) {
    console.error(JSON.stringify({ event: "password_alert_deferred", category: "configuration" }));
    return;
  }
  const db = getDb();
  // Lease before sending. A crash can cause another attempt, never lost work
  // before the attempt cap. Keep the stable event ID for provider deduplication.
  const { rows } = await db.execute<{ id: string; email: string; attempts: number }>(sql`
    with pending as (
      select id from password_alerts
      where attempts < 4 and due_at <= now()
      order by due_at limit 3 for update skip locked
    )
    update password_alerts a set attempts = attempts + 1,
      due_at = now() + case attempts when 0 then interval '2 minutes'
        when 1 then interval '15 minutes' else interval '1 hour' end
    from pending p where p.id = a.id returning a.id, a.email, a.attempts
  `);
  await Promise.all(rows.map(async alert => {
    try {
      await sendPasswordMail(mail, alert.email, { kind: "changed", eventId: alert.id });
      await db.execute(sql`delete from password_alerts where id = ${alert.id}`);
    } catch (error) {
      mailFailure(alert.attempts >= 4 ? "password_alert_exhausted" : "password_alert_retry", error, alert.attempts);
    }
  }));
}
