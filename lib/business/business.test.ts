import { describe, it, expect } from "vitest";
import { Workbook } from "exceljs";
import { hasPermission } from "@/lib/auth/roles";
import { learningPathTitles } from "@/data/site";
import { balances, report } from "./metrics";
import {
  commandSchema,
  intakeSchema,
  leadSchema,
  type Snapshot,
  type Student,
} from "./model";
import { buildFile, parseBusinessFile } from "./files";

const person = {
  name: "Example",
  phone: "0123456789",
  email: "student@example.com",
  institution: "Example School",
  grade: "10",
  notes: "",
  course: learningPathTitles[0],
};
const lead = {
  ...person,
  source: "Direct",
  studentName: "Example",
  message: "Trying a lesson",
  enquiryDate: "2025-01-15",
  conversionDate: "2025-02-01",
  followUp: "",
  status: "converted" as const,
  agreed: "500",
};
const course = {
  ...person,
  status: "active" as const,
  joined: "2025-02-02",
  expected: "",
  ended: "",
  due: "2025-03-03",
  level: "Basic",
  fees: "500",
  discount: "50",
};
const student: Student = {
  ...course,
  studentId: "student-1",
  id: "a",
  enquiryId: "lead",
};
const data: Snapshot = {
  history: [],
  leads: [{ ...lead, id: "lead" }],
  students: [
    student,
    {
      ...student,
      enquiryId: null,
      course: "Other",
      id: "b",
      joined: "2025-03-05",
    },
  ],
  receipts: [
    {
      registrationId: "a",
      amount: 10000,
      paid: "2025-02-02",
      reference: "First",
    },
    {
      registrationId: "b",
      amount: 30000,
      paid: "2025-03-05",
      reference: "Second",
    },
  ],
};
describe("business metrics", () => {
  it("counts people once and payments once across enrolments", () => {
    const { metrics, charts, insights } = report(
      data,
      "2025-03-01",
      "2025-03-31",
    );
    expect(metrics.map((m) => m.value)).toEqual([
      0,
      0,
      null,
      1,
      0,
      30000,
      30000,
      50000,
      30000,
      58,
      100,
      200,
    ]);
    expect(
      charts.find((c) => c.name === "Lifetime value")?.groups[0].value,
    ).toBe(40000);
    expect(balances(data, "2025-03-31").get("a")).toEqual({
      paid: 10000,
      owed: 35000,
      state: "Overdue",
    });
    expect(insights.some((x) => x.text.includes("overdue"))).toBe(true);
  });
  it("respects receipt and conversion dates, distinguishes projections", () => {
    const january = report(data, "", "2025-01-31");
    expect(january.metrics[1].value).toBe(0);
    expect(january.metrics[5].value).toBe(0);
    const feb = report(data, "", "2025-02-28", true);
    expect(feb.metrics[1].value).toBe(1);
    expect(feb.metrics[7].value).toBe(35000);
    expect(feb.insights.some((x) => x.forecast)).toBe(true);
    expect(feb.charts[0].groups[0].name).toBe("2025");
  });
  it("counts churn only on the last exit, excludes completed courses", () => {
    const ended: Student = {
      ...student,
      status: "inactive",
      ended: "2025-03-10",
    };
    const churn = (students: Student[]) =>
      report({ ...data, students }, "2025-03-01", "2025-03-31").charts.at(-1)
        ?.groups.length;
    expect(churn([ended, data.students[1]])).toBe(0);
    expect(churn([ended])).toBe(1);
    expect(churn([{ ...ended, status: "completed" }])).toBe(0);
  });
});
it("limits access and validates lifecycle and fees", () => {
  expect(hasPermission(["marketing"], "business:manage")).toBe(false);
  expect(hasPermission(["admin"], "business:manage")).toBe(true);
  expect(
    leadSchema.safeParse({ ...lead, conversionDate: "2024-12-01" }).success,
  ).toBe(false);
  expect(
    intakeSchema.safeParse({ ...course, paid: "451", paidOn: "2025-03-01" })
      .success,
  ).toBe(false);
  expect(
    intakeSchema.safeParse({
      ...course,
      status: "completed",
      paid: "0",
      paidOn: "",
    }).success,
  ).toBe(false);
  expect(commandSchema.safeParse({ action: "enrol", rows: [] }).success).toBe(
    false,
  );
});
it("round trips both expanded templates, keeps phone text, accepts native dates and rejects renamed columns", async () => {
  for (const student of [false, true]) {
    const file = new Workbook();
    const bytes = await buildFile(student ? "Students" : "Enquiries");
    if (typeof bytes === "string") throw Error();
    await file.xlsx.load(bytes);
    const sheet = file.worksheets[0];
    const date = new Date("2025-02-02T00:00:00Z");
    sheet.getRow(2).values = student
      ? [
          person.name,
          person.email,
          person.phone,
          person.institution,
          "10",
          person.course,
          "Basic",
          date,
          "active",
          "",
          "",
          500,
          50,
          "2025-03-03",
          "",
          100,
          date,
        ]
      : [
          person.name,
          person.email,
          person.phone,
          "10",
          person.course,
          lead.message,
          lead.studentName,
          person.institution,
          lead.source,
          lead.enquiryDate,
          "converted",
          lead.conversionDate,
          500,
        ];
    const parse = async () =>
      parseBusinessFile(await file.xlsx.writeBuffer(), student);
    expect(await parse()).toEqual(
      student
        ? {
            action: "enrol",
            rows: [{ ...course, paid: "100", paidOn: "2025-02-02" }],
          }
        : { action: "leads", rows: [lead] },
    );
    sheet.getCell("A1").value = "wrong";
    await expect(parse()).rejects.toThrow("headers");
  }
});
it("escapes spreadsheet formulas in CSV", async () => {
  expect(await buildFile("Report", [{ name: "=1+1" }], true)).toContain(
    "'=1+1",
  );
});
