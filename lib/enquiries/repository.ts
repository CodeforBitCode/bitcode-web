import { getDb } from "@/lib/db";
import type { EnquirySubmission } from "./validation";

export type CreatedEnquiry = {
  id: string;
  createdAt: Date;
};

export type SaveEnquiry = (
  submission: EnquirySubmission,
) => Promise<CreatedEnquiry>;

export const saveEnquiry: SaveEnquiry = async (submission) => {
  const db = getDb();
  const { email, name, phone, message, studentAgeOrClass, learningPathInterest } = submission;
  // Separate statements under READ COMMITTED let a waiting retry see the winner.
  const [, result] = await db.$client.transaction([
    db.$client`select pg_advisory_xact_lock(hashtextextended(${email}, 0))`,
    db.$client`
      with existing as (
        select id, created_at from enquiries
        where email = ${email} and name = ${name} and phone = ${phone}
          and message = ${message} and student_age_or_class = ${studentAgeOrClass}
          and learning_path_interest = ${learningPathInterest} and source = 'website'
          and created_at >= now() - interval '5 minutes'
        order by created_at desc limit 1
      ), saved as (
        insert into enquiries (email, name, phone, message, student_age_or_class, learning_path_interest)
        select ${email}, ${name}, ${phone}, ${message}, ${studentAgeOrClass}, ${learningPathInterest}
        where not exists (select 1 from existing)
        returning id, created_at
      )
      select * from saved union all select * from existing
    `,
  ], { isolationLevel: "ReadCommitted" });
  const created = result[0];
  if (!created) throw new Error("The enquiry was not created.");
  return { id: created.id, createdAt: new Date(created.created_at) };
};
