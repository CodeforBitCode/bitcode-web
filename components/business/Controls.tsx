"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { learningPathTitles } from "@/data/site";
import { enquiryStatuses } from "@/lib/enquiries/status";
import {
  commandSchema,
  defaults,
  dateKeys,
  moneyKeys,
  studentFields,
  intakeFields,
  leadFields,
  statuses,
  today,
  money,
  referenceId,
  type Command,
  type Lead,
  type Student,
  type Snapshot,
} from "@/lib/business/model";
import {
  buildFile,
  download,
  parseBusinessFile,
  exportFile,
  type Table,
} from "@/lib/business/files";
import s from "./dashboard.module.css";

export function Dialog({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={s.dialog}
      aria-labelledby="dialog-title"
      onCancel={close}
    >
      <header>
        <h2 id="dialog-title">{title}</h2>
        <button onClick={close} aria-label="Close">
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Exports({ name, rows }: { name: string; rows: Table }) {
  const [msg, set] = useState("");
  async function run(csv: boolean) {
    set("Preparing…");
    try {
      await exportFile(name, rows, csv);
      set("");
    } catch {
      set("Export failed. Please retry.");
    }
  }
  return (
    <div className={s.actions}>
      <button
        disabled={!rows.length || msg === "Preparing…"}
        onClick={() => run(false)}
      >
        Export Excel
      </button>
      <button
        disabled={!rows.length || msg === "Preparing…"}
        onClick={() => run(true)}
      >
        CSV
      </button>
      {msg && <span role="status">{msg}</span>}
    </div>
  );
}
export type Editor =
  | { kind: "lead"; lead?: Lead }
  | { kind: "student"; student?: Student; lead?: Lead; another?: boolean }
  | { kind: "payment"; student: Student }
  | { kind: "import"; student: boolean };
type Save = (cmd: Command) => Promise<void>;
export function Importer({ student, save }: { student: boolean; save: Save }) {
  const [command, set] = useState<Command>();
  const [msg, show] = useState(""),
    [busy, wait] = useState(false);
  const name = student ? "Students" : "Enquiries";
  const template = useCallback(async () => {
    try {
      download(await buildFile(name), name + "-template.xlsx");
    } catch {
      show("Cannot download the template. Please retry.");
    }
  }, [name]);
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      void template();
    }
  }, [template]);
  async function read(file: File) {
    set(undefined);
    wait(true);
    show("Checking workbook…");
    try {
      if (file.size > 2000000 || !/\.xlsx$/i.test(file.name))
        throw Error("Use an .xlsx file of up to 2 MB.");
      const cmd = await parseBusinessFile(await file.arrayBuffer(), student);
      set(cmd);
      show("Ready to import. Existing matches will be skipped.");
    } catch (error) {
      show(
        error instanceof Error && /^(Row|Use|Fill)/.test(error.message)
          ? error.message
          : "Could not read the file. Use the downloaded template.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>
        Fill the turquoise columns in the downloaded template without changing
        the headings. Use YYYY-MM-DD for dates and INR for fees. Up to 500 rows
        per workbook.
      </p>
      <p>
        {student
          ? "Use one row per course. A matching name and email reuse a student profile. Enter the joining date and fees. Past courses need an end date. Record any opening payment with its actual date."
          : "Fill the first six columns and the enquiry date. The message must be 10–1,500 characters. Converted leads can be enrolled after import."}
      </p>
      <button onClick={template}>Download template again</button>
      <label>
        Completed template
        <input
          disabled={busy}
          type="file"
          accept=".xlsx"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void read(f);
            e.target.value = "";
          }}
        />
      </label>
      <p role="status">{msg}</p>
      {command && "rows" in command && (
        <>
          <strong>{command.rows.length} rows · Preview</strong>
          {command.rows.slice(0, 4).map((r, i) => (
            <p key={i}>
              {r.name} · {r.course} · {r.status}
            </p>
          ))}
        </>
      )}
      <button
        className={s.primary}
        disabled={!command || busy}
        onClick={() => command && save(command)}
      >
        Confirm import
      </button>
    </>
  );
}
export function EditorForm({
  editor,
  data,
  save,
}: {
  editor: Exclude<Editor, { kind: "import" }>;
  data: Snapshot;
  save: Save;
}) {
  const { kind } = editor;
  const student = kind !== "lead" ? editor.student : undefined;
  const lead = kind !== "payment" ? editor.lead : undefined;
  const edit = kind === "student" && student && !editor.another;
  const id = kind === "lead" ? lead?.id : edit ? student?.id : undefined;
  const fields: Record<string, string> =
    kind === "payment"
      ? {
          amount: "Amount received (INR)",
          paid: "Payment date",
          reference: "Receipt / transaction reference",
          due: "Next payment date",
        }
      : kind === "lead"
        ? leadFields
        : edit
          ? studentFields
          : intakeFields;
  const initial: Record<string, string> =
    kind === "payment"
      ? { paid: today(), due: student?.due || "" }
      : kind === "lead"
        ? { ...defaults(false), source: "Direct", ...lead }
        : {
            ...defaults(true),
            ...(student
              ? {
                  name: student.name,
                  grade: student.grade,
                  institution: student.institution,
                  email: student.email,
                  phone: student.phone,
                }
              : {}),
            ...(edit
              ? Object.fromEntries(
                  Object.keys(studentFields).map((k) => [
                    k,
                    student![k as keyof Student] || "",
                  ]),
                )
              : {}),
            ...(lead
              ? {
                  name: lead.studentName || lead.name,
                  grade: lead.grade,
                  institution: lead.institution,
                  email: lead.email,
                  phone: lead.phone,
                  course: lead.course,
                  fees: lead.agreed,
                  notes: lead.notes,
                }
              : {}),
          };
  const [values, setValues] = useState(initial),
    [error, setError] = useState("");
  const linked =
    kind === "lead" &&
    lead &&
    data.students.some((r) => r.enquiryId === lead.id);
  const receipts = data.receipts.filter(
    (r) => r.registrationId === student?.id,
  );
  function change(k: string, value: string) {
    const next = { ...values, [k]: value };
    if (k === "status") {
      if (kind === "lead")
        next.conversionDate =
          value === "converted" ? values.conversionDate || today() : "";
      else next.ended = value === "active" ? "" : values.ended || today();
    }
    setValues(next);
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const row = Object.fromEntries(
          Object.keys(fields).map((k) => [k, values[k]?.trim() || ""]),
        );
        const raw =
          kind === "payment"
            ? { action: "receipt", id: student?.id, ...row }
            : kind === "lead"
              ? lead
                ? { action: "lead", id, row }
                : { action: "leads", rows: [row] }
              : edit
                ? { action: "edit", id, row }
                : { action: "enrol", rows: [row], enquiryId: lead?.id };
        const parsed = commandSchema.safeParse(raw);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          setError(
            (fields[String(issue.path.at(-1))] || "Record") +
              " · " +
              issue.message,
          );
          return;
        }
        setError("");
        void save(parsed.data);
      }}
    >
      {student && (
        <p>
          {referenceId(student.studentId)} · {student.name} · {student.course}
        </p>
      )}
      {edit && (
        <p>
          Profile edits apply to all courses for this student. Record new
          payments separately.
        </p>
      )}
      {kind === "student" && !edit && (
        <p>
          Matching student names and emails reuse the existing profile. Enter
          fees before discount.
        </p>
      )}
      {kind === "payment" && (
        <p>
          Use a unique receipt reference. Clear the next payment date if fully
          paid.
        </p>
      )}
      <div className={s.form}>
        {Object.entries(fields).map(([k, label]) => {
          const list =
            k === "status"
              ? kind === "lead"
                ? enquiryStatuses
                : statuses
              : k === "course" && kind === "lead"
                ? learningPathTitles
                : null;
          const required =
            [
              "name",
              "grade",
              "email",
              "phone",
              "level",
              "course",
              "source",
              "enquiryDate",
              "joined",
              "fees",
              "message",
              "amount",
              "reference",
              "status",
            ].includes(k) ||
            (k === "paid" && kind === "payment") ||
            (k === "ended" && values.status !== "active") ||
            (k === "paidOn" && Number(values.paid) > 0);
          const shared = {
            id: "field-" + k,
            value: values[k] || "",
            required,
            onChange: (e: { target: { value: string } }) =>
              change(k, e.target.value),
          };
          const multiline = ["notes", "message"].includes(k);
          const numeric =
            (moneyKeys.includes(k) && kind !== "payment") || k === "amount";
          const fixed =
            kind === "student" &&
            editor.another &&
            ["name", "email", "phone", "grade", "institution"].includes(k);
          return (
            <label key={k} className={multiline ? s.wide : ""}>
              {label}
              {required ? " *" : ""}
              {list ? (
                <select {...shared} disabled={!!linked && k === "status"}>
                  <option value="">Select</option>
                  {list.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              ) : multiline ? (
                <textarea {...shared} rows={3} maxLength={1500} />
              ) : (
                <input
                  {...shared}
                  readOnly={!!fixed}
                  type={
                    dateKeys.includes(k) || (k === "paid" && kind === "payment")
                      ? "date"
                      : numeric
                        ? "number"
                        : k === "email"
                          ? "email"
                          : "text"
                  }
                  min={numeric ? 0 : undefined}
                  step={numeric ? "0.01" : undefined}
                  list={k === "course" ? "course-list" : undefined}
                />
              )}
            </label>
          );
        })}
      </div>
      <datalist id="course-list">
        {learningPathTitles.map((t) => (
          <option value={t} key={t} />
        ))}
      </datalist>
      {error && <p role="alert">{error}</p>}
      <button className={s.primary} type="submit">
        {kind === "payment"
          ? "Record payment"
          : edit
            ? "Save changes"
            : kind === "lead"
              ? "Save enquiry"
              : "Enrol student"}
      </button>
      {id && (
        <section className={s.history}>
          <h3>Activity</h3>
          {receipts.map((r) => (
            <p key={r.reference}>
              {r.paid} · {money(r.amount)} · {r.reference}
            </p>
          ))}
          {data.history
            .filter((h) => h.recordId === id)
            .map((h, i) => (
              <p key={i}>
                {new Date(h.at).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                · {h.status}
              </p>
            ))}
          {!receipts.length && !data.history.some((h) => h.recordId === id) && (
            <p>No recorded changes yet.</p>
          )}
        </section>
      )}
    </form>
  );
}
