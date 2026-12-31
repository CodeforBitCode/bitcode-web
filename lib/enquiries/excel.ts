import { learningPathTitles } from "@/data/site";
import { importLimit } from "./import";
import { enquirySubmissionSchema, type EnquirySubmission } from "./validation";

const fields = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  studentAgeOrClass: "Age or class",
  learningPathInterest: "Learning path",
  message: "Message",
};
const headers = Object.values(fields);
const keys = Object.keys(fields) as (keyof EnquirySubmission)[];
type ExportRow = EnquirySubmission & {
  status: string;
  source: string;
  createdAt: string;
  updatedAt: string;
};

export async function workbook(rows?: ExportRow[]) {
  const { Workbook } = (await import("exceljs/dist/exceljs.bare.min.js")).default;
  const book = new Workbook();
  const sheet = book.addWorksheet("Enquiries", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const titles = rows
    ? [...headers, "Status", "Source", "Created (UTC)", "Updated (UTC)"]
    : headers;
  sheet.columns = titles.map((header, i) => ({
    header,
    width: [24, 34, 22, 18, 42, 56, 16, 16, 28, 28][i],
    style: { numFmt: "@", alignment: { vertical: "middle", wrapText: true } },
  }));
  const head = sheet.getRow(1);
  head.height = 28;
  head.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF10294B" },
    };
    cell.font = { bold: true, color: { argb: "FF69EBE2" } };
  });
  if (rows) {
    for (const item of rows)
      sheet.addRow([
        ...keys.map((k) => item[k]),
        item.status,
        item.source,
        item.createdAt,
        item.updatedAt,
      ]);
    sheet.autoFilter = "A1:J1";
  } else {
    for (let i = 2; i <= importLimit + 1; i++) {
      sheet.getCell(i, 5).dataValidation = {
        type: "list",
        formulae: ['"' + learningPathTitles.join(",") + '"'],
        showErrorMessage: true,
        error: "Select a learning path from the list.",
      };
    }
    sheet.getCell("F1").note = "Enter 10 to 1,500 characters.";
  }
  return book.xlsx.writeBuffer();
}

export async function parseTemplate(buffer: ArrayBuffer) {
  const { Workbook } = (await import("exceljs/dist/exceljs.bare.min.js")).default;
  const book = new Workbook();
  await book.xlsx.load(buffer);
  const sheet = book.worksheets[0];
  if (
    book.worksheets.length !== 1 ||
    sheet.name !== "Enquiries" ||
    sheet.columnCount !== headers.length ||
    headers.some((title, i) => sheet.getCell(1, i + 1).value !== title)
  ) {
    throw new Error(
      "Use the original Enquiries sheet and keep all six headers in order.",
    );
  }
  if (sheet.rowCount > importLimit + 1)
    throw new Error("Use rows 2 to 501 only.");
  const result: EnquirySubmission[] = [];
  sheet.eachRow((row, n) => {
    if (n === 1) return;
    const values = keys.map((key, i) => {
      const value = row.getCell(i + 1).value;
      if (value == null) return "";
      if (
        typeof value === "object" &&
        "hyperlink" in value &&
        key === "email" &&
        value.hyperlink === "mailto:" + value.text
      )
        return value.text;
      if (typeof value !== "string" && typeof value !== "number")
        throw new Error(
          "Row " + n + " · " + fields[key] + ": use plain text or numbers.",
        );
      return String(value).trim();
    });
    if (!values.some(Boolean)) return;
    const parsed = enquirySubmissionSchema.safeParse(
      Object.fromEntries(keys.map((key, i) => [key, values[i]])),
    );
    if (!parsed.success)
      throw new Error(
        "Row " +
          n +
          " · Check " +
          parsed.error.issues
            .map((issue) => fields[issue.path[0] as keyof EnquirySubmission])
            .join(", ") +
          ".",
      );
    result.push(parsed.data);
  });
  if (!result.length)
    throw new Error("Fill in at least one row before importing.");
  return result;
}
