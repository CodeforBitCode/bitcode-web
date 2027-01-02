import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { appRoles } from "@/lib/auth/roles";
import { enquiryStatuses } from "@/lib/enquiries/status";

export const userStatus = pgEnum("user_status", ["active", "inactive"]);
export const appRole = pgEnum("app_role", appRoles);
export const cohortStatus = pgEnum("cohort_status", [
  "planned",
  "open",
  "active",
  "completed",
  "cancelled",
]);
export const enrollmentStatus = pgEnum("enrollment_status", [
  "pending",
  "active",
  "waitlisted",
  "completed",
  "cancelled",
]);
export const paymentStatus = pgEnum("payment_status", [
  "not_required",
  "pending",
  "paid",
  "failed",
  "refunded",
  "partially_refunded",
]);
export const enquiryStatus = pgEnum("enquiry_status", enquiryStatuses);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 320 }).notNull(),
    displayName: varchar("display_name", { length: 160 }).notNull(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    status: userStatus("status").default("active").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("users_email_unique").on(table.email),
    uniqueIndex("users_normalized_email_unique").on(sql`lower(btrim(${table.email}))`),
    check("users_email_trimmed", sql`${table.email} = btrim(${table.email})`),
  ],
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: appRole("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.role] }),
    index("user_roles_role_idx").on(table.role),
  ],
);

export const userCredentials = pgTable(
  "user_credentials",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    passwordHash: text("password_hash").notNull(),
    failedLoginAttempts: integer("failed_login_attempts").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    passwordChangedAt: timestamp("password_changed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "user_credentials_failed_attempts_nonnegative",
      sql`${table.failedLoginAttempts} >= 0`,
    ),
  ],
);

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("auth_sessions_token_hash_unique").on(table.tokenHash),
    index("auth_sessions_user_idx").on(table.userId),
    index("auth_sessions_expires_idx").on(table.expiresAt),
  ],
);

export const studentProfiles = pgTable(
  "student_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .unique()
      .references(() => users.id, { onDelete: "set null" }),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    email: text("email"),
    phone: text("phone"),
    institution: text("institution"),
    dateOfBirth: date("date_of_birth"),
    gradeOrLevel: varchar("grade_or_level", { length: 120 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("student_profiles_name_idx").on(table.fullName),
    uniqueIndex("student_contact_unique").on(
      sql`lower(trim(${table.fullName}))`,
      sql`lower(${table.email})`,
    ),
  ],
);

export const guardianStudents = pgTable(
  "guardian_students",
  {
    guardianUserId: uuid("guardian_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentProfileId: uuid("student_profile_id")
      .notNull()
      .references(() => studentProfiles.id, { onDelete: "cascade" }),
    relationship: varchar("relationship", { length: 80 }).notNull(),
    isPrimary: boolean("is_primary").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.guardianUserId, table.studentProfileId],
    }),
    index("guardian_students_student_idx").on(table.studentProfileId),
  ],
);

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    summary: text("summary"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("courses_slug_unique").on(table.slug)],
);

export const cohorts = pgTable(
  "cohorts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 80 }).notNull(),
    name: varchar("name", { length: 180 }).notNull(),
    status: cohortStatus("status").default("planned").notNull(),
    startsOn: date("starts_on"),
    endsOn: date("ends_on"),
    capacity: integer("capacity"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("cohorts_code_unique").on(table.code),
    index("cohorts_course_idx").on(table.courseId),
    check(
      "cohorts_capacity_positive",
      sql`${table.capacity} is null or ${table.capacity} > 0`,
    ),
    check(
      "cohorts_dates_valid",
      sql`${table.endsOn} is null or ${table.startsOn} is null or ${table.endsOn} >= ${table.startsOn}`,
    ),
  ],
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentProfileId: uuid("student_profile_id")
      .notNull()
      .references(() => studentProfiles.id, { onDelete: "restrict" }),
    cohortId: uuid("cohort_id")
      .notNull()
      .references(() => cohorts.id, { onDelete: "restrict" }),
    status: enrollmentStatus("status").default("pending").notNull(),
    paymentStatus: paymentStatus("payment_status")
      .default("not_required")
      .notNull(),
    amountMinor: integer("amount_minor"),
    currency: varchar("currency", { length: 3 }),
    paymentProvider: varchar("payment_provider", { length: 80 }),
    externalOrderReference: varchar("external_order_reference", {
      length: 180,
    }),
    externalPaymentReference: varchar("external_payment_reference", {
      length: 180,
    }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("enrollments_student_cohort_unique").on(
      table.studentProfileId,
      table.cohortId,
    ),
    index("enrollments_cohort_status_idx").on(table.cohortId, table.status),
    index("enrollments_external_order_idx").on(
      table.paymentProvider,
      table.externalOrderReference,
    ),
    check(
      "enrollments_amount_nonnegative",
      sql`${table.amountMinor} is null or ${table.amountMinor} >= 0`,
    ),
    check(
      "enrollments_currency_with_amount",
      sql`(${table.amountMinor} is null and ${table.currency} is null) or (${table.amountMinor} is not null and ${table.currency} is not null)`,
    ),
  ],
);

export const enquiries = pgTable(
  "enquiries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    email: varchar("email", { length: 320 }).notNull(),
    phone: varchar("phone", { length: 18 }).notNull(),
    studentAgeOrClass: varchar("student_age_or_class", {
      length: 80,
    }).notNull(),
    learningPathInterest: varchar("learning_path_interest", {
      length: 160,
    }).notNull(),
    message: text("message").notNull(),
    source: varchar("source", { length: 40 }).default("website").notNull(),
    studentName: text("student_name"),
    institution: text("institution"),
    enquiryDate: date("enquiry_date"),
    conversionDate: date("conversion_date"),
    followUp: date("follow_up"),
    agreed: integer("agreed"),
    notes: text("notes"),
    status: enquiryStatus("status").default("new").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("enquiries_status_created_idx").on(table.status, table.createdAt),
    index("enquiries_created_id_idx").on(table.createdAt, table.id),
    index("enquiries_email_idx").on(table.email),
  ],
);

// Short-lived, pseudonymous counters shared by all serverless instances.
export const requestLimits = pgTable(
  "request_limits",
  {
    bucket: text("bucket").primaryKey(),
    hits: integer("hits").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("request_limits_expiry_idx").on(table.expiresAt)],
);

export const registrations = pgTable(
  "course_registrations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => studentProfiles.id),
    enquiryId: uuid("enquiry_id")
      .references(() => enquiries.id)
      .unique(),
    course: text("course").notNull(),
    level: text("level").notNull(),
    joined: date("joined").notNull(),
    expected: date("expected"),
    ended: date("ended"),
    status: text("status").notNull(),
    fees: integer("fees").notNull(),
    discount: integer("discount").notNull(),
    due: date("due"),
    notes: text("notes").notNull(),
  },
  (t) => [
    uniqueIndex("registration_unique").on(
      t.studentId,
      sql`lower(${t.course})`,
      sql`lower(${t.level})`,
      t.joined,
    ),
    uniqueIndex("registration_active_unique")
      .on(t.studentId, sql`lower(${t.course})`, sql`lower(${t.level})`)
      .where(sql`${t.status}='active'`),
    check(
      "registration_amounts",
      sql`${t.fees}>=${t.discount} and ${t.discount}>=0`,
    ),
    check(
      "registration_dates",
      sql`(${t.status}='active' and ${t.ended} is null) or (${t.status} in ('completed','discontinued','inactive') and ${t.ended} is not null and ${t.ended}>=${t.joined})`,
    ),
  ],
);
export const receipts = pgTable(
  "fee_receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    registrationId: uuid("registration_id")
      .notNull()
      .references(() => registrations.id),
    amount: integer("amount").notNull(),
    paid: date("paid").notNull(),
    reference: text("reference").notNull(),
  },
  (t) => [
    uniqueIndex("receipt_reference_unique").on(
      t.registrationId,
      sql`lower(${t.reference})`,
    ),
    check("positive_receipt", sql`${t.amount}>0`),
  ],
);
export const lifecycle = pgTable(
  "business_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recordId: uuid("record_id").notNull(),
    status: text("status").notNull(),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("business_record_idx").on(t.recordId)],
);

export const passwordResets = pgTable(
  "password_resets",
  {
    tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 320 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("password_resets_user_idx").on(table.userId),
    index("password_resets_expiry_idx").on(table.expiresAt),
  ],
);

// Historical email_verified_at was set on creation without mailbox proof.
// Only an operator can bind a verified address. Never backfill from users.
export const staffMailboxes = pgTable("staff_mailboxes", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 320 }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }).defaultNow().notNull(),
});

export const operatorAudit = pgTable("operator_audit", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull(),
  operation: text("operation").notNull(),
  ticket: text("ticket").notNull(),
  actor: text("actor").default(sql`session_user`).notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
});

// Only change alerts are durable. Never store recovery messages or challenges.
export const passwordAlerts = pgTable("password_alerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 320 }).notNull(),
  attempts: integer("attempts").default(0).notNull(),
  dueAt: timestamp("due_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, t => [
  index("password_alerts_due_idx").on(t.dueAt),
  check("password_alerts_attempts", sql`${t.attempts} between 0 and 4`),
]);
