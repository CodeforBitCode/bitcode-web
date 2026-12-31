import { expect, it, vi } from "vitest";
import { Workbook } from "exceljs";
import { learningPathTitles } from "@/data/site";
import { workbook, parseTemplate } from "./excel";
import { handleEnquiryImport } from "./admin-handler";

const row = {
  name: "Test Student",
  email: "test@example.com",
  phone: "0123456789",
  studentAgeOrClass: "12",
  learningPathInterest: learningPathTitles[0],
  message: "Interested in coding",
};
it("round trips the supplied template and rejects formula cells and changed headers", async () => {
  const book = new Workbook();
  await book.xlsx.load(await workbook());
  const sheet = book.worksheets[0];
  expect(sheet.getCell("E2").dataValidation.type).toBe("list");
  expect(sheet.getColumn(3).numFmt).toBe("@");
  const read = async () => parseTemplate(await book.xlsx.writeBuffer());
  await expect(read()).rejects.toThrow("Fill");
  sheet.getRow(2).values = Object.values(row);
  expect(await read()).toEqual([row]);
  sheet.getCell("F2").value = { formula: "1+1" };
  await expect(read()).rejects.toThrow("Row 2");
  sheet.getCell("A1").value = "Other";
  await expect(read()).rejects.toThrow("headers");
});
it("exports text and metadata as values", async () => {
  const book = new Workbook();
  await book.xlsx.load(
    await workbook([
      {
        ...row,
        message: "=1+1",
        source: "excel",
        status: "new",
        createdAt: "today",
        updatedAt: "today",
      },
    ]),
  );
  expect(book.worksheets[0].getCell("F2").value).toBe("=1+1");
  expect(book.worksheets[0].getCell("G2").value).toBe("new");
});
it("rejects unauthorized, foreign and invalid batches before saving valid rows", async () => {
  const save = vi.fn().mockResolvedValue(1);
  const run = (
    data: unknown,
    kind = "authorized",
    origin = "https://bitcode.example",
  ) =>
    handleEnquiryImport(
      new Request("https://bitcode.example/api/admin/enquiries", {
        method: "POST",
        headers: { origin, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
      vi.fn().mockResolvedValue({ kind }),
      save,
    );
  expect((await run([row], "unauthenticated")).status).toBe(401);
  expect((await run([row], "authorized", "https://example.org")).status).toBe(
    403,
  );
  expect((await run([row, { ...row, email: "bad" }])).status).toBe(422);
  expect((await run(Array(501).fill(row))).status).toBe(422);
  expect(save).not.toHaveBeenCalled();
  expect(await (await run([row, row])).json()).toEqual({
    success: true,
    inserted: 1,
    skipped: 1,
  });
});
