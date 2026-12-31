import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  enquiries,
  registrations,
  studentProfiles,
  receipts,
  lifecycle,
} from "@/lib/db/schema";
import {
  minor,
  rupees,
  type Command,
  type Snapshot,
  type Student,
  type Lead,
} from "./model";

export async function snapshot(): Promise<Snapshot> {
  const db = getDb();
  const [leads, students, payments, history] = await db.batch([
    db.select().from(enquiries).orderBy(desc(enquiries.createdAt)),
    db
      .select({ registration: registrations, profile: studentProfiles })
      .from(registrations)
      .innerJoin(
        studentProfiles,
        eq(studentProfiles.id, registrations.studentId),
      )
      .orderBy(desc(registrations.joined)),
    db.select().from(receipts).orderBy(desc(receipts.paid)),
    db.select().from(lifecycle).orderBy(desc(lifecycle.at)),
  ]);
  return {
    leads: leads.map((l) => ({
      id: l.id,
      name: l.name,
      studentName: l.studentName ?? "",
      email: l.email,
      phone: l.phone,
      institution: l.institution ?? "",
      grade: l.studentAgeOrClass,
      course: l.learningPathInterest as Lead["course"],
      message: l.message,
      source: l.source,
      status: l.status,
      notes: l.notes ?? "",
      enquiryDate:
        l.enquiryDate ??
        new Date(l.createdAt.getTime() + 19800000).toISOString().slice(0, 10),
      agreed: rupees(l.agreed),
      followUp: l.followUp ?? "",
      conversionDate: l.conversionDate ?? "",
    })),
    students: students.map(({ registration: r, profile: p }) => ({
      ...r,
      name: p.fullName,
      email: p.email ?? "",
      phone: p.phone ?? "",
      institution: p.institution ?? "",
      grade: p.gradeOrLevel ?? "",
      expected: r.expected ?? "",
      due: r.due ?? "",
      ended: r.ended ?? "",
      fees: rupees(r.fees),
      discount: rupees(r.discount),
      status: r.status as Student["status"],
    })),
    receipts: payments,
    history: history.map((h) => ({ ...h, at: h.at.toISOString() })),
  };
}

// A short transaction lock serializes fee checks, profile matches and batch retries.
export async function save(command: Command) {
  const db = getDb().$client;
  const lock = db`select pg_advisory_xact_lock(729403190)`;
  if (command.action === "leads") {
    const [, added] = await db.transaction([
      lock,
      db`
 with incoming as (select distinct * from jsonb_to_recordset(${JSON.stringify(command.rows)}::jsonb) as r(name text,email text,phone text,grade text,course text,message text,"studentName" text,institution text,source text,"enquiryDate" date,status enquiry_status,"conversionDate" text,agreed text,"followUp" text,notes text))
 insert into enquiries(name,email,phone,student_age_or_class,learning_path_interest,message,student_name,institution,source,enquiry_date,status,conversion_date,agreed,follow_up,notes)
 select distinct on(email,name,phone,grade,course,message,"studentName") name,email,phone,grade,course,message,"studentName",institution,source,"enquiryDate",status,nullif("conversionDate",'')::date,(nullif(agreed,'')::numeric*100)::int,nullif("followUp",'')::date,notes from incoming i
 where not exists(select 1 from enquiries e where e.email=i.email and e.name=i.name and e.phone=i.phone and e.message=i.message and e.student_age_or_class=i.grade and e.learning_path_interest=i.course and coalesce(e.student_name,'')=i."studentName")
 returning id`,
    ]);
    return added.length;
  }
  if (command.action === "lead") {
    const l = command.row;
    const [, updated] = await db.transaction([
      lock,
      db`update enquiries set name=${l.name},student_name=${l.studentName},email=${l.email},phone=${l.phone},institution=${l.institution},student_age_or_class=${l.grade},learning_path_interest=${l.course},message=${l.message},source=${l.source},enquiry_date=${l.enquiryDate},status=${l.status},conversion_date=${l.conversionDate || null},agreed=${l.agreed ? minor(l.agreed) : null},follow_up=${l.followUp || null},notes=${l.notes},updated_at=now() where id=${command.id} and not exists(select 1 from course_registrations where enquiry_id=${command.id} and joined<coalesce(${l.conversionDate || null}::date, (now() at time zone 'Asia/Kolkata')::date)) returning id`,
    ]);
    return updated.length;
  }
  if (command.action === "enrol") {
    const source = command.enquiryId ?? null;
    if (
      source &&
      (command.rows.length !== 1 || command.rows[0].status !== "active")
    )
      return 0;
    const rows = JSON.stringify(command.rows);
    const [, , added] = await db.transaction([
      lock,
      db`insert into student_profiles(full_name,email,phone,institution,grade_or_level)
 select distinct on(lower(name),email) name,email,phone,institution,grade from jsonb_to_recordset(${rows}::jsonb) as r(name text,email text,phone text,institution text,grade text,joined date)
 where ${source}::uuid is null or exists(select 1 from enquiries where id=${source} and status='converted' and coalesce(conversion_date,enquiry_date,(created_at at time zone 'Asia/Kolkata')::date)<=r.joined and not exists(select 1 from course_registrations where enquiry_id=${source}) for update)
 on conflict do nothing`,
      db`with incoming as (
 select gen_random_uuid() reg_id,p.id profile_id,r.* from jsonb_to_recordset(${rows}::jsonb)
 as r(name text,email text,course text,level text,joined date,status text,expected text,ended text,fees numeric,discount numeric,due text,notes text,paid numeric,"paidOn" text)
 join student_profiles p on lower(trim(p.full_name))=lower(r.name) and lower(p.email)=r.email
 where ${source}::uuid is null or exists(select 1 from enquiries where id=${source} and status='converted' and coalesce(conversion_date,enquiry_date,(created_at at time zone 'Asia/Kolkata')::date)<=r.joined for update)
 ), added as (
 insert into course_registrations(id,student_id,enquiry_id,course,level,joined,status,expected,ended,fees,discount,due,notes)
 select reg_id,profile_id,${source},course,level,joined,status,nullif(expected,'')::date,nullif(ended,'')::date,(fees*100)::int,(discount*100)::int,nullif(due,'')::date,notes from incoming
 on conflict do nothing returning id
 ), initial as (
 insert into fee_receipts(registration_id,amount,paid,reference)
 select id,(paid*100)::int,"paidOn"::date,'Opening payment' from added join incoming on reg_id=id where paid>0
 ) select id from added`,
    ]);
    return added.length;
  }
  if (command.action === "edit") {
    const r = command.row;
    const [, updated] = await db.transaction([
      lock,
      db`with changed as(
 update course_registrations set course=${r.course},level=${r.level},joined=${r.joined},status=${r.status},expected=${r.expected || null},ended=${r.ended || null},fees=${minor(r.fees)},discount=${minor(r.discount)},due=${r.due || null},notes=${r.notes}
 where id=${command.id} and ${minor(r.fees) - minor(r.discount)}>=coalesce((select sum(amount) from fee_receipts where registration_id=${command.id}),0)
 and not exists(select 1 from enquiries where id=course_registrations.enquiry_id and conversion_date>${r.joined}::date)
 returning student_id)
 update student_profiles set full_name=${r.name},email=${r.email},phone=${r.phone},grade_or_level=${r.grade},institution=${r.institution},updated_at=now() where id in (select student_id from changed) returning id`,
    ]);
    return updated.length;
  }
  const amount = minor(command.amount);
  const [, saved] = await db.transaction([
    lock,
    db`with payment as(
 insert into fee_receipts(registration_id,amount,paid,reference) select id,${amount},${command.paid},${command.reference}
 from course_registrations where id=${command.id} and fees-discount>=${amount}::int+coalesce((select sum(amount) from fee_receipts where registration_id=${command.id}),0)
 on conflict do nothing returning registration_id)
 update course_registrations set due=${command.due || null} where id in(select registration_id from payment) returning id`,
  ]);
  return saved.length;
}
