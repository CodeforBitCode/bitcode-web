"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { enquiryStatuses } from "@/lib/enquiries/status";
import {
  balances,
  format,
  type Fact,
  type Metric,
} from "@/lib/business/metrics";
import {
  days,
  referenceId,
  leadFields,
  studentFields,
  money,
  today,
  statuses,
  type Command,
  type Snapshot,
  type Student,
  type Lead,
} from "@/lib/business/model";
import { Exports, EditorForm, Dialog, Importer, type Editor } from "./Controls";
import { Reports, type Drill } from "./Reports";
import s from "./dashboard.module.css";
const tabs = {
  overview: "Overview",
  enquiries: "Enquiries",
  students: "Current Students",
  past: "Past Students",
  analytics: "Analytics",
};
export type View = keyof typeof tabs;
const match = (row: Student | Lead, q: string) =>
  [...Object.values(row), "studentId" in row ? referenceId(row.studentId) : ""]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
function Select({
  name,
  items,
  value,
  change,
}: {
  name: string;
  items: string[];
  value: string;
  change: (s: string) => void;
}) {
  return (
    <label>
      {name}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">All</option>
        {items.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
function records(row: Student | Lead) {
  const fields: Record<string, string> =
    "studentId" in row ? studentFields : leadFields;
  return Object.fromEntries(
    Object.entries(fields).map(([key, label]) => {
      const value = String(row[key as keyof typeof row] ?? "");
      return [label, label.includes("INR") && value ? Number(value) : value];
    }),
  );
}
export function Dashboard({ view, data }: { view: View; data: Snapshot }) {
  const router = useRouter(),
    params = useSearchParams();
  const [editor, edit] = useState<Editor>(),
    [busy, wait] = useState(false),
    [msg, notice] = useState(""),
    [error, warn] = useState("");
  const [drill, inspect] = useState<{
    name: string;
    rows: Fact[];
    kind: Metric["format"];
  }>();
  const [query, search] = useState(""),
    [q, setQ] = useState(params.get("q") || ""),
    [status, setStatus] = useState(params.get("status") || ""),
    [course, setCourse] = useState(params.get("learningPath") || ""),
    [filter, setFilter] = useState("");
  const [sort, order] = useState("Newest"),
    [page, go] = useState(
      Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1),
    );
  const [school, setSchool] = useState(""),
    [startDate, setStartDate] = useState(""),
    [endDate, setEndDate] = useState("");
  const leads = view === "enquiries",
    directory = leads || view === "students" || view === "past";
  const fees = useMemo(() => balances(data), [data]);
  const lifetime = useMemo(() => {
    const dates = new Map<string, [string, string]>();
    for (const r of data.students) {
      const [a, b] = dates.get(r.studentId) || [r.joined, ""],
        end = r.ended || today();
      dates.set(r.studentId, [a < r.joined ? a : r.joined, b > end ? b : end]);
    }
    return (r: Student) => days(...dates.get(r.studentId)!);
  }, [data]);
  const activeIds = new Set(
    data.students.filter((s) => s.status === "active").map((s) => s.studentId),
  );
  const base = leads
    ? data.leads
    : data.students.filter((s) =>
        view === "students"
          ? activeIds.has(s.studentId)
          : !activeIds.has(s.studentId),
      );
  const stamp = (r: Student | Lead) =>
    "studentId" in r ? r.joined : r.enquiryDate;
  const due = (r: Student | Lead) =>
    ("studentId" in r ? r.due : r.followUp) || "9999";
  const filtered = base
    .filter(
      (r) =>
        match(r, q) &&
        (!school || r.institution === school) &&
        (!startDate || stamp(r) >= startDate) &&
        (!endDate || stamp(r) <= endDate) &&
        (!course || course === r.course) &&
        (!status || status === r.status) &&
        (!filter ||
          filter === ("studentId" in r ? fees.get(r.id)?.state : r.source)),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.name.localeCompare(b.name)
        : sort === "Next due"
          ? due(a).localeCompare(due(b))
          : sort === "Outstanding"
            ? (fees.get(b.id)?.owed || 0) - (fees.get(a.id)?.owed || 0)
            : stamp(b).localeCompare(stamp(a)),
    );
  const pages = Math.max(1, Math.ceil(filtered.length / 20)),
    current = Math.min(page, pages);
  const rows = filtered.map((r) => {
    if (!("studentId" in r)) return { "Enquiry ID": r.id, ...records(r) };
    const f = fees.get(r.id)!;
    return {
      "Student ID": referenceId(r.studentId),
      "Registration ID": r.id,
      ...records(r),
      "Lifetime (days)": lifetime(r),
      "Fees paid (INR)": f.paid / 100,
      "Outstanding (INR)": f.owed / 100,
      "Payment status": f.state,
    };
  });
  const open: Drill = (name, rows, kind = "count") =>
    inspect({ name, rows, kind });
  function start(e: Editor) {
    inspect(undefined);
    edit(e);
    warn("");
    notice("");
    search("");
  }
  function select(r: Lead | Student) {
    start(
      "studentId" in r
        ? { kind: "student", student: r }
        : { kind: "lead", lead: r },
    );
  }
  function close() {
    if (!busy) {
      edit(undefined);
      inspect(undefined);
      warn("");
    }
  }
  async function save(cmd: Command) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      const response = await fetch("/api/admin/business", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cmd),
      });
      if (response.status === 401) {
        router.replace("/admin/login");
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        warn(
          result.message ||
            "Could not save. Check the entered details and retry.",
        );
        return;
      }
      edit(undefined);
      notice(
        (cmd.action === "receipt"
          ? "Payment recorded."
          : cmd.action === "enrol"
            ? "Enrolments added · " + result.inserted
            : cmd.action === "leads"
              ? "Enquiries added · " + result.inserted
              : "Changes saved.") +
          (result.skipped ? " · Skipped " + result.skipped + " matches" : ""),
      );
      router.refresh();
    } catch {
      warn("Check your connection and refresh before retrying.");
    } finally {
      wait(false);
    }
  }
  const all = [...data.leads, ...data.students],
    found = query.trim() ? all.filter((r) => match(r, query)) : [];
  const count = leads
    ? filtered.length + (filtered.length === 1 ? " enquiry" : " enquiries")
    : new Set(filtered.map((r) => ("studentId" in r ? r.studentId : r.id)))
        .size +
      " students · " +
      filtered.length +
      " courses";
  const change = (setter: (s: string) => void) => (value: string) => {
    go(1);
    setter(value);
  };
  return (
    <div className={s.shell}>
      <nav aria-label="Business dashboard">
        {Object.entries(tabs).map(([key, title]) => (
          <Link
            href={key === "overview" ? "/admin" : "/admin/" + key}
            prefetch={false}
            key={key}
            aria-current={key === view ? "page" : undefined}
          >
            {title}
          </Link>
        ))}
      </nav>
      <div className={s.line}>
        <div>
          <span className={s.eyebrow}>BitCode · Operations</span>
          <h1>{tabs[view]}</h1>
          {directory && <p>{count}</p>}
        </div>
        <div className={s.search}>
          <input
            type="search"
            aria-label="Search all records"
            placeholder="Search all records"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") search("");
            }}
          />
          {query.trim() && (
            <div className={s.results}>
              {found.slice(0, 10).map((r) => (
                <button key={r.id} onClick={() => select(r)}>
                  {r.name} · {"studentId" in r ? r.status : "Enquiry"}
                  <small>{r.course}</small>
                </button>
              ))}
              {!found.length && <p>No matches</p>}
            </div>
          )}
        </div>
      </div>
      {msg && (
        <p className={s.success} role="status">
          {msg}
        </p>
      )}
      {!directory ? (
        <Reports detailed={view === "analytics"} data={data} open={open} />
      ) : (
        <>
          <div className={s.line}>
            <div className={s.actions}>
              <button
                className={s.primary}
                onClick={() =>
                  start(leads ? { kind: "lead" } : { kind: "student" })
                }
              >
                {leads ? "Add enquiry" : "Add student"}
              </button>
              <button
                onClick={() => start({ kind: "import", student: !leads })}
              >
                Import Excel
              </button>
            </div>
            <Exports name={leads ? "Enquiries" : "Students"} rows={rows} />
          </div>
          <div className={s.tools}>
            <label>
              Search
              <input
                type="search"
                placeholder="Name, phone, school…"
                value={q}
                onChange={(e) => change(setQ)(e.target.value)}
              />
            </label>
            <Select
              name="Status"
              items={leads ? [...enquiryStatuses] : [...statuses]}
              value={status}
              change={change(setStatus)}
            />
            <Select
              name="Course"
              items={[...new Set(base.map((r) => r.course))]}
              value={course}
              change={change(setCourse)}
            />
            <Select
              name={leads ? "Source" : "Payment"}
              items={
                leads
                  ? [...new Set(data.leads.map((r) => r.source))]
                  : ["Settled", "Overdue", "Part paid", "Unpaid"]
              }
              value={filter}
              change={change(setFilter)}
            />
            <Select
              name="Sort by"
              items={[
                "Newest",
                "Name",
                "Next due",
                ...(leads ? [] : ["Outstanding"]),
              ]}
              value={sort}
              change={change(order)}
            />
            <button
              onClick={() => {
                setQ("");
                setStatus("");
                setCourse("");
                setFilter("");
                setSchool("");
                setStartDate("");
                setEndDate("");
                order("Newest");
                go(1);
              }}
            >
              Clear
            </button>
          </div>
          <details className={s.advanced}>
            <summary>
              More filters {school || startDate || endDate ? "· Active" : ""}
            </summary>
            <div className={s.tools}>
              <Select
                name="Institution"
                items={[
                  ...new Set(base.map((r) => r.institution).filter(Boolean)),
                ]}
                value={school}
                change={change(setSchool)}
              />
              <label>
                {leads ? "Enquired from" : "Joined from"}
                <input
                  type="date"
                  value={startDate}
                  max={endDate || today()}
                  onChange={(e) => change(setStartDate)(e.target.value)}
                />
              </label>
              <label>
                Through
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  max={today()}
                  onChange={(e) => change(setEndDate)(e.target.value)}
                />
              </label>
            </div>
          </details>
          {!filtered.length && (
            <section className={s.panel}>
              <h2>
                {base.length
                  ? "No matching records"
                  : leads
                    ? "No enquiries yet"
                    : view === "past"
                      ? "No past students yet"
                      : "No active students yet"}
              </h2>
              <p>
                {base.length
                  ? "Clear filters or try another search."
                  : view === "past"
                    ? "Students appear here once all their courses end."
                    : "Add a record or import an Excel workbook."}
              </p>
            </section>
          )}
          {filtered.slice((current - 1) * 20, current * 20).map((r) => {
            const student = "studentId" in r,
              f = fees.get(r.id);
            const linked = data.students.find((x) => x.enquiryId === r.id);
            const details = student
              ? {
                  Institution: r.institution,
                  Grade: r.grade,
                  Joined: r.joined,
                  Lifetime: lifetime(r) + " days",
                  Agreed: money(Number(r.fees) * 100),
                  Discount: money(Number(r.discount) * 100),
                  Paid: money(f!.paid),
                  Outstanding: money(f!.owed),
                  "Next payment": r.due,
                  "Expected end": r.expected,
                  Ended: r.ended,
                  Payment: f!.state,
                }
              : {
                  Institution: r.institution,
                  Grade: r.grade,
                  Source: r.source,
                  "Enquiry date": r.enquiryDate,
                  "Follow-up": r.followUp,
                  Converted: r.conversionDate,
                  Agreed: r.agreed ? money(Number(r.agreed) * 100) : "",
                  Contact: r.name,
                };
            return (
              <article key={r.id} className={s.panel}>
                <div className={s.line}>
                  <div>
                    <span className={s.eyebrow}>
                      {student ? referenceId(r.studentId) + " · " : ""}
                      {r.status}
                      {linked ? " · Enrolled" : ""}
                    </span>
                    <h2>{student ? r.name : r.studentName || r.name}</h2>
                    <p>
                      {r.course}
                      {student ? " · " + r.level : ""}
                    </p>
                  </div>
                  <div className={s.actions}>
                    <button onClick={() => select(r)}>Edit & history</button>
                    {student ? (
                      <>
                        <button
                          onClick={() =>
                            start({
                              kind: "student",
                              student: r,
                              another: true,
                            })
                          }
                        >
                          Add course
                        </button>
                        {!!f?.owed && (
                          <button
                            className={s.primary}
                            onClick={() =>
                              start({ kind: "payment", student: r })
                            }
                          >
                            Record payment
                          </button>
                        )}
                      </>
                    ) : linked ? (
                      <button onClick={() => select(linked)}>
                        View enrolment
                      </button>
                    ) : r.status === "converted" ? (
                      <button
                        className={s.primary}
                        onClick={() => start({ kind: "student", lead: r })}
                      >
                        Enrol student
                      </button>
                    ) : null}
                  </div>
                </div>
                <dl>
                  {Object.entries(details).map(([key, value]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd className={value === "Overdue" ? s.overdue : ""}>
                        {value || "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className={s.actions}>
                  <a href={"mailto:" + r.email}>{r.email}</a>
                  <a href={"tel:" + r.phone}>{r.phone}</a>
                </div>
                {(!student || r.notes) && (
                  <details>
                    <summary>{student ? "Notes" : "Message & notes"}</summary>
                    {!student && <p>{r.message}</p>}
                    <p>{r.notes}</p>
                  </details>
                )}
              </article>
            );
          })}
          {pages > 1 && (
            <div className={s.line}>
              <button disabled={current === 1} onClick={() => go(current - 1)}>
                Previous
              </button>
              {current} / {pages}
              <button
                disabled={current === pages}
                onClick={() => go(current + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
      {editor && (
        <Dialog
          close={close}
          title={
            editor.kind === "import"
              ? "Import " + (editor.student ? "students" : "enquiries")
              : editor.kind === "payment"
                ? "Record payment"
                : editor.kind === "lead"
                  ? editor.lead
                    ? "Edit enquiry"
                    : "New enquiry"
                  : editor.another
                    ? "Add course"
                    : editor.student
                      ? "Edit student"
                      : "Enrol student"
          }
        >
          <fieldset disabled={busy}>
            {editor.kind === "import" ? (
              <Importer student={editor.student} save={save} />
            ) : (
              <EditorForm editor={editor} data={data} save={save} />
            )}
          </fieldset>
          {busy && <p role="status">Saving…</p>}
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
      {drill && (
        <Dialog title={drill.name} close={close}>
          <p>{drill.rows.length} supporting records</p>
          <Exports
            name="Records"
            rows={drill.rows.map((r) => ({
              Name: r.label,
              Detail: r.detail,
              Date: r.date,
              Value: format(r.value, drill.kind),
            }))}
          />
          {drill.rows.map((r, i) => (
            <button
              className={s.detail}
              key={i}
              onClick={() => select(all.find((x) => x.id === r.id)!)}
            >
              <strong>
                {r.label} · {format(r.value, drill.kind)}
              </strong>
              <small>
                {r.date} · {r.detail}
              </small>
            </button>
          ))}
        </Dialog>
      )}
    </div>
  );
}
