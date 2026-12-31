import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { enquiries } from "@/lib/db/schema";
import type { EnquiryStatus } from "./status";

export const adminEnquiriesPageSize = 20;

export type EnquiryListFilters = {
  q?: string;
  status?: EnquiryStatus;
  learningPath?: string;
  page: number;
};

async function retryRead<T>(read: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await read();
    } catch (error) {
      if (attempt >= 2 || !(error instanceof Error) ||
          !/fetch failed|Error connecting to database|timeout/i.test(error.message)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150 * 2 ** attempt));
    }
  }
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function listAdminEnquiries(filters: EnquiryListFilters) {
  const conditions: SQL[] = [];
  if (filters.q) {
    const pattern = `%${escapeLike(filters.q)}%`;
    const search = or(
      ilike(enquiries.name, pattern),
      ilike(enquiries.email, pattern),
      ilike(enquiries.phone, pattern),
    );
    if (search) conditions.push(search);
  }
  if (filters.status) conditions.push(eq(enquiries.status, filters.status));
  if (filters.learningPath) {
    conditions.push(
      eq(enquiries.learningPathInterest, filters.learningPath),
    );
  }

  const where = conditions.length ? and(...conditions) : undefined;
  const database = getDb();
  const fetchPage = (page: number) => database
    .select({
      id: enquiries.id,
      name: enquiries.name,
      email: enquiries.email,
      phone: enquiries.phone,
      studentAgeOrClass: enquiries.studentAgeOrClass,
      learningPathInterest: enquiries.learningPathInterest,
      message: enquiries.message,
      source: enquiries.source,
      status: enquiries.status,
      createdAt: enquiries.createdAt,
      updatedAt: enquiries.updatedAt,
    })
    .from(enquiries)
    .where(where)
    .orderBy(desc(enquiries.createdAt), desc(enquiries.id))
    .limit(adminEnquiriesPageSize)
    .offset((page - 1) * adminEnquiriesPageSize);

  const [totals, requested] = await retryRead(() => database.batch([
    database.select({ total: count() }).from(enquiries).where(where),
    fetchPage(filters.page),
  ]));
  const total = totals[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / adminEnquiriesPageSize));
  const page = Math.min(filters.page, totalPages);
  const items = page === filters.page ? requested : await fetchPage(page);

  return {
    items,
    page,
    pageSize: adminEnquiriesPageSize,
    total,
    totalPages,
  };
}

export async function updateEnquiryStatus(
  id: string,
  status: EnquiryStatus,
  now = new Date(),
) {
  const [updated] = await getDb()
    .update(enquiries)
    .set({ status, updatedAt: now })
    .where(eq(enquiries.id, id))
    .returning({
      id: enquiries.id,
      status: enquiries.status,
      updatedAt: enquiries.updatedAt,
    });
  return updated ?? null;
}

export async function importEnquiries(
  rows: import("./validation").EnquirySubmission[],
) {
  const db = getDb().$client;
  // Serialize imports so simultaneous uploads cannot create duplicate enquiries.
  const [, saved] = await db.transaction(
    [
      db`select pg_advisory_xact_lock(729403190)`,
      db`
      with incoming as (
        select distinct * from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
        as x(name text, email text, phone text, "studentAgeOrClass" text, "learningPathInterest" text, message text)
      )
      insert into enquiries (name,email,phone,student_age_or_class,learning_path_interest,message,source)
      select name,email,phone,"studentAgeOrClass","learningPathInterest",message,'excel'
      from incoming i where not exists (
        select 1 from enquiries e where e.email=i.email and e.name=i.name and e.phone=i.phone
        and e.student_age_or_class=i."studentAgeOrClass" and e.learning_path_interest=i."learningPathInterest"
        and e.message=i.message
      ) returning id
    `,
    ],
    { isolationLevel: "ReadCommitted" },
  );
  return saved.length;
}
