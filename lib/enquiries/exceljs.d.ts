declare module "exceljs/dist/exceljs.bare.min.js" {
  const ExcelJS: Pick<typeof import("exceljs"), "Workbook">;
  export default ExcelJS;
}
