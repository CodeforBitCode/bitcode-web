import { learningPathTitles } from "@/data/site";
import { enquiryStatuses } from "@/lib/enquiries/status";
import { parseTemplate } from "@/lib/enquiries/excel";
import { importLimit } from "@/lib/enquiries/import";
import {
  leadSchema,
  intakeSchema,
  leadFields,
  intakeFields,
  dateKeys,
  moneyKeys,
  defaults,
  statuses,
  type Command,
} from "./model";
export type Table = Record<string, string | number>[];
export function download(data: BlobPart, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([data], {
      type: name.endsWith(".csv")
        ? "text/csv;charset=utf-8"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  link.download = "BitCode-" + name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function safeCSV(x: string | number) {
  const value =
    typeof x === "string" && /^[\s\u0000-\u0020]*[=+@-]/.test(x)
      ? "'" + x
      : String(x);
  return '"' + value.replaceAll('"', '""') + '"';
}
export async function buildFile(name: string, rows: Table = [], csv = false) {
  const student = name === "Students",
    fields = student ? intakeFields : leadFields;
  const titles = rows.length ? Object.keys(rows[0]) : Object.values(fields);
  if (csv)
    return (
      "\uFEFF" +
      [titles, ...rows.map((r) => titles.map((k) => r[k] ?? ""))]
        .map((row) => row.map(safeCSV).join(","))
        .join("\r\n")
    );
  const { Workbook } = (await import("exceljs/dist/exceljs.bare.min.js"))
    .default;
  const book = new Workbook(),
    sheet = book.addWorksheet(name, {
      views: [{ state: "frozen", xSplit: 1, ySplit: 1 }],
    });
  const keys = Object.keys(fields);
  sheet.columns = titles.map((header, i) => ({
    header,
    width: Math.max(
      header.length + 5,
      /message|notes|course|email|detail|id$/i.test(header) ? 38 : 21,
    ),
    style: {
      numFmt:
        !rows.length && moneyKeys.includes(keys[i])
          ? "#,##0.00"
          : !rows.length && dateKeys.includes(keys[i])
            ? "yyyy-mm-dd"
            : rows.length && typeof rows[0][header] === "number"
              ? "General"
              : "@",
      alignment: { vertical: "middle", wrapText: true },
    },
  }));
  sheet.getRow(1).height = 32;
  sheet.getRow(1).eachCell((cell, col) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF10294B" },
    };
    cell.font = { bold: true, color: { argb: "FF69EBE2" } };
    if (rows.length) return;
    const k = keys[col - 1];
    const required = [
      "name",
      "email",
      "phone",
      "grade",
      "course",
      "message",
      "level",
      "fees",
      "joined",
      "enquiryDate",
    ].includes(k);
    if (!required) cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.note =
      (required ? "Required. " : "Optional. ") +
      (k === "ended"
        ? "Required for past students. Use YYYY-MM-DD."
        : dateKeys.includes(k)
          ? "Use YYYY-MM-DD."
          : moneyKeys.includes(k)
            ? "INR, up to two decimal places."
            : k === "message"
              ? "Enter 10 to 1,500 characters."
              : k === "phone"
                ? "Keep as text. Include the country code."
                : "");
  });
  if (rows.length) {
    for (const row of rows) sheet.addRow(titles.map((k) => row[k] ?? ""));
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: titles.length },
    };
  } else {
    for (let i = 2; i <= importLimit + 1; i++) {
      for (const [col, key] of keys.entries()) {
        if (moneyKeys.includes(key))
          sheet.getCell(i, col + 1).dataValidation = {
            type: "decimal",
            operator: "between",
            formulae: [0, 21474836.47],
            allowBlank: true,
            showErrorMessage: true,
            error: "Enter a non-negative INR amount.",
          };
      }
      for (const [k, choices] of [
        ["status", student ? statuses : enquiryStatuses],
        ["course", learningPathTitles],
      ] as const) {
        sheet.getCell(i, keys.indexOf(k) + 1).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: ['"' + choices.join(",") + '"'],
          showErrorMessage: k !== "course" || !student,
          error: "Select an option from the list.",
        };
      }
    }
  }
  return book.xlsx.writeBuffer();
}
export async function exportFile(name: string, rows: Table, csv = false) {
  if (rows.length)
    download(await buildFile(name, rows, csv), name + (csv ? ".csv" : ".xlsx"));
}
export async function parseBusinessFile(
  buffer: ArrayBuffer,
  student: boolean,
): Promise<Command> {
  const { Workbook } = (await import("exceljs/dist/exceljs.bare.min.js"))
    .default;
  const book = new Workbook();
  await book.xlsx.load(buffer);
  const sheet = book.worksheets[0];
  if (!student && sheet?.columnCount === 6) {
    const original = await parseTemplate(buffer);
    return {
      action: "leads",
      rows: original.map((r) =>
        leadSchema.parse({
          ...defaults(false),
          name: r.name,
          email: r.email,
          phone: r.phone,
          grade: r.studentAgeOrClass,
          course: r.learningPathInterest,
          message: r.message,
          studentName: "",
          institution: "",
          conversionDate: "",
          agreed: "",
          followUp: "",
          notes: "",
        }),
      ),
    };
  }
  const fields: Record<string, string> = student ? intakeFields : leadFields,
    keys = Object.keys(fields);
  if (
    book.worksheets.length !== 1 ||
    sheet.name !== (student ? "Students" : "Enquiries") ||
    sheet.columnCount !== keys.length ||
    keys.some((k, i) => sheet.getCell(1, i + 1).value !== fields[k])
  )
    throw Error("Use the downloaded template without changing the headers.");
  if (sheet.rowCount > importLimit + 1) throw Error("Use rows 2 to 501 only.");
  const rows: Record<string, string>[] = [];
  sheet.eachRow((row, n) => {
    if (n === 1) return;
    const values = Object.fromEntries(
      keys.map((k, i) => {
        const value = row.getCell(i + 1).value;
        if (value instanceof Date && dateKeys.includes(k))
          return [k, value.toISOString().slice(0, 10)];
        if (value && typeof value === "object") {
          if (
            "hyperlink" in value &&
            k === "email" &&
            value.hyperlink === "mailto:" + value.text
          )
            return [k, value.text];
          throw Error(
            "Row " +
              n +
              " · " +
              fields[k] +
              " must be a value, without formulas.",
          );
        }
        return [k, String(value ?? "").trim()];
      }),
    );
    if (!Object.values(values).some(Boolean)) return;
    for (const [k, v] of Object.entries(defaults(student)))
      if (!values[k] && !["joined", "enquiryDate"].includes(k)) values[k] = v;
    const result = (student ? intakeSchema : leadSchema).safeParse(values);
    if (!result.success) {
      const issue = result.error.issues[0];
      throw Error(
        "Row " +
          n +
          " · " +
          fields[String(issue.path[0])] +
          " · " +
          issue.message,
      );
    }
    rows.push(result.data);
  });
  if (!rows.length) throw Error("Fill at least one row.");
  return student
    ? { action: "enrol", rows: rows.map((r) => intakeSchema.parse(r)) }
    : { action: "leads", rows: rows.map((r) => leadSchema.parse(r)) };
}
