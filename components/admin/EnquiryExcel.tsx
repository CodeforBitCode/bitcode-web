"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { workbook, parseTemplate } from "@/lib/enquiries/excel";
import type { EnquirySubmission } from "@/lib/enquiries/validation";
import type { EnquiryListFilters } from "@/lib/enquiries/admin-repository";
import s from "./EnquiryExcel.module.css";

const endpoint = "/api/admin/enquiries";

export function EnquiryExcel({
  filters,
  total,
}: {
  filters: EnquiryListFilters;
  total: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<EnquirySubmission[]>([]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch {
      setMessage(
        "Could not complete the request. Check your connection and sign-in, then retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function download(template: boolean) {
    const items = [];
    if (template) {
      setRows([]);
      setOpen(true);
    } else {
      const params = new URLSearchParams();
      if (filters.status) params.set("status", filters.status);
      if (filters.q) params.set("q", filters.q);
      if (filters.learningPath)
        params.set("learningPath", filters.learningPath);
      for (let page = 1; ; page++) {
        params.set("page", String(page));
        const res = await fetch(endpoint + "?" + params, { cache: "no-store" });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (data.total !== total || data.page !== page) throw Error();
        items.push(...data.items);
        if (page >= data.totalPages) break;
      }
      if (new Set(items.map((item) => item.id)).size !== total) throw Error();
    }
    const buffer = await workbook(template ? undefined : items);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    link.download = template
      ? "BitCode-enquiry-template.xlsx"
      : "BitCode-enquiries.xlsx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  async function check(file: File) {
    setRows([]);
    if (!/\.xlsx$/i.test(file.name) || file.size > 2000000) {
      setMessage("Choose an .xlsx file up to 2 MB.");
      return;
    }
    try {
      const data = await parseTemplate(await file.arrayBuffer());
      setRows(data);
      setMessage(
        data.length +
          " ready to import from " +
          file.name +
          ". Exact duplicates will be skipped.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error && /^(Row |Use |Fill )/.test(error.message)
          ? error.message
          : "Could not read this workbook. Use the downloaded Excel template.",
      );
    }
  }
  async function save() {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rows),
    });
    if (!res.ok) throw Error();
    const result = await res.json();
    setRows([]);
    setOpen(false);
    setMessage(
      "Imported " +
        result.inserted +
        " · Skipped " +
        result.skipped +
        " duplicates.",
    );
    router.refresh();
  }
  return (
    <>
      <div className={s.actions}>
        <button
          className="button button--secondary"
          disabled={busy}
          aria-expanded={open}
          onClick={() => run(() => download(true))}
        >
          Import Excel
        </button>
        <button
          className="button button--primary"
          disabled={busy || !total}
          title="Export all matching enquiries"
          onClick={() => run(() => download(false))}
        >
          Export Excel
        </button>
      </div>
      {open && (
        <section className={s.panel} aria-label="Import enquiries">
          <div className={s.actions}>
            <strong>Import new enquiries</strong>
            <button
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setRows([]);
                setMessage("");
              }}
            >
              Cancel
            </button>
          </div>
          <p>
            Fill all six columns in the downloaded template. Choose a learning
            path from the dropdown and enter a message of 10–1,500 characters.
            Keep the headers unchanged.
          </p>
          <div className={s.actions}>
            <label>
              Completed template · .xlsx, up to 500 rows and 2 MB
              <input
                type="file"
                accept=".xlsx"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) run(() => check(file));
                }}
              />
            </label>
            <button
              className="button button--primary"
              disabled={!rows.length || busy}
              onClick={() => run(save)}
            >
              Confirm import
            </button>
          </div>
        </section>
      )}
      <div className={s.notice} role="status">
        {busy ? "Working…" : message}
      </div>
    </>
  );
}
