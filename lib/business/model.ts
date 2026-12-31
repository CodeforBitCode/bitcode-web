import { z } from "zod/v4";
import { enquiryStatuses } from "@/lib/enquiries/status";
import { learningPathTitles } from "@/data/site";
import { importLimit } from "@/lib/enquiries/import";

const localDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const today = () => localDate.format(new Date());
export const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const days = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  }).format(n / 100);
export const minor = (value: string) => Math.round(Number(value) * 100);
export const rupees = (value: number | null) =>
  value == null ? "" : String(value / 100);
export const statuses = [
  "active",
  "completed",
  "discontinued",
  "inactive",
] as const;
const text = (max: number, min = 0) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((x) => !x.includes("\0"));
const amount = z
  .string()
  .regex(/^\d{1,8}(\.\d{1,2})?$/)
  .refine((x) => minor(x) <= 2147483647);
const past = z.iso
  .date()
  .refine((x) => x <= today(), "Cannot be in the future");
const date = z.union([z.literal(""), z.iso.date()]);
const contact = {
  name: text(100, 2).transform((v) => v.replace(/\s+/g, " ")),
  email: z.string().trim().toLowerCase().email().max(320),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9 ()-]{8,18}$/)
    .refine((x) => /^\d{7,15}$/.test(x.replace(/\D/g, ""))),
  institution: text(160),
  grade: text(80, 1),
  notes: text(1500),
};
export const leadSchema = z
  .strictObject({
    ...contact,
    studentName: text(100),
    course: z.enum(learningPathTitles),
    message: text(1500, 10),
    source: text(40, 1),
    enquiryDate: past,
    status: z.enum(enquiryStatuses),
    conversionDate: date,
    followUp: date,
    agreed: amount.or(z.literal("")),
  })
  .refine(
    (x) =>
      !x.conversionDate ||
      (x.status === "converted" &&
        x.conversionDate >= x.enquiryDate &&
        x.conversionDate <= today()),
    {
      path: ["conversionDate"],
      message: "Select converted and use a date between enquiry and today.",
    },
  )
  .refine((x) => !x.followUp || x.followUp >= x.enquiryDate, {
    path: ["followUp"],
    message: "Follow-up precedes enquiry.",
  });
export const studentSchema = z
  .strictObject({
    ...contact,
    course: text(160, 1),
    level: text(80, 1),
    joined: past,
    expected: date,
    ended: date,
    status: z.enum(statuses),
    fees: amount,
    discount: amount,
    due: date,
  })
  .refine((x) => minor(x.fees) >= minor(x.discount), {
    path: ["discount"],
    message: "Discount exceeds fees.",
  })
  .refine((x) => !x.expected || x.expected >= x.joined, {
    path: ["expected"],
    message: "Completion precedes joining.",
  })
  .refine(
    (x) =>
      x.status === "active"
        ? !x.ended
        : !!x.ended && x.ended >= x.joined && x.ended <= today(),
    {
      path: ["ended"],
      message: "Only past courses need an end date, between joining and today.",
    },
  );
export const intakeSchema = studentSchema
  .safeExtend({ paid: amount, paidOn: date })
  .refine((x) => minor(x.paid) <= minor(x.fees) - minor(x.discount), {
    path: ["paid"],
    message: "Payment exceeds net fees.",
  })
  .refine(
    (x) => (minor(x.paid) > 0 ? !!x.paidOn && x.paidOn <= today() : !x.paidOn),
    {
      path: ["paidOn"],
      message: "Enter a payment date only for money received.",
    },
  );
const id = z.uuid();
export const commandSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("leads"),
    rows: z.array(leadSchema).min(1).max(importLimit),
  }),
  z.strictObject({ action: z.literal("lead"), id, row: leadSchema }),
  z.strictObject({
    action: z.literal("enrol"),
    rows: z.array(intakeSchema).min(1).max(importLimit),
    enquiryId: id.optional(),
  }),
  z.strictObject({ action: z.literal("edit"), id, row: studentSchema }),
  z.strictObject({
    action: z.literal("receipt"),
    id,
    amount: amount.refine((x) => minor(x) > 0),
    paid: past,
    reference: text(100, 1),
    due: date,
  }),
]);
export type Command = z.infer<typeof commandSchema>;
export type LeadInput = z.infer<typeof leadSchema>;
export type StudentInput = z.infer<typeof studentSchema>;
export type Intake = z.infer<typeof intakeSchema>;
export type Lead = LeadInput & { id: string };
export type Student = StudentInput & {
  id: string;
  studentId: string;
  enquiryId: string | null;
};
export type Receipt = {
  registrationId: string;
  amount: number;
  paid: string;
  reference: string;
};
export type HistoryEntry = { recordId: string; status: string; at: string };
export type Snapshot = {
  leads: Lead[];
  students: Student[];
  receipts: Receipt[];
  history: HistoryEntry[];
};
export const leadFields = {
  name: "Contact name",
  email: "Email",
  phone: "Phone",
  grade: "Grade / academic year",
  course: "Interested course",
  message: "Message",
  studentName: "Student name",
  institution: "School / college",
  source: "Lead source",
  enquiryDate: "Enquiry date",
  status: "Conversion status",
  conversionDate: "Conversion date",
  agreed: "Agreed fees (INR)",
  followUp: "Follow-up date",
  notes: "Notes",
};
export const studentFields = {
  name: "Student name",
  email: "Email",
  phone: "Phone",
  institution: "School / college",
  grade: "Grade / academic year",
  course: "Enrolled course",
  level: "Course level",
  joined: "Joining date",
  status: "Student status",
  expected: "Expected completion",
  ended: "End date",
  fees: "Total fees (INR)",
  discount: "Discount (INR)",
  due: "Next payment date",
  notes: "Notes",
};
export const intakeFields = {
  ...studentFields,
  paid: "Fees paid (INR)",
  paidOn: "Payment date",
};
export const dateKeys = [
  "joined",
  "expected",
  "ended",
  "due",
  "paidOn",
  "enquiryDate",
  "conversionDate",
  "followUp",
];
export const moneyKeys = ["fees", "discount", "paid", "agreed"];
export function defaults(student: boolean): Record<string, string> {
  return student
    ? { status: "active", joined: today(), discount: "0", paid: "0" }
    : { source: "excel", enquiryDate: today(), status: "new" };
}
export const net = (s: StudentInput) => minor(s.fees) - minor(s.discount);
export const referenceId = (id: string) => "BC-" + id.slice(0, 8).toUpperCase();
