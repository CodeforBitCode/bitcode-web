import { useMemo, useState } from "react";
import { type Snapshot, today, days, shift } from "@/lib/business/model";
import {
  format,
  report,
  type Chart,
  type Fact,
  type Metric,
} from "@/lib/business/metrics";
import { Exports } from "./Controls";
import s from "./dashboard.module.css";

export type Drill = (
  name: string,
  rows: Fact[],
  kind?: Metric["format"],
) => void;
function Bars({ chart, open }: { chart: Chart; open: Drill }) {
  const [all, show] = useState(false);
  const peak =
    chart.format === "percent"
      ? 100
      : chart.groups.reduce((n, g) => Math.max(n, g.value), 1);
  return (
    <section className={s.panel}>
      <h3>{chart.name}</h3>
      <p>{chart.hint}</p>
      {!chart.groups.some((g) => g.rows.length) ? (
        <p className={s.empty}>No matching records in this period.</p>
      ) : (
        (all ? chart.groups : chart.groups.slice(0, 6)).map((g) => (
          <button
            className={s.bar}
            key={g.name}
            title={
              g.name +
              " · " +
              format(g.value, chart.format) +
              " · " +
              g.rows.length +
              " records"
            }
            onClick={() =>
              open(
                chart.name + " · " + g.name,
                g.rows,
                chart.format === "money" ? "money" : "count",
              )
            }
          >
            <span>{g.name}</span>
            <strong>{format(g.value, chart.format)}</strong>
            <i>
              <b style={{ width: (100 * g.value) / peak + "%" }} />
            </i>
          </button>
        ))
      )}
      {chart.groups.length > 6 && (
        <button onClick={() => show(!all)}>
          {all ? "Show less" : "Show all " + chart.groups.length}
        </button>
      )}
    </section>
  );
}
export function Reports({
  data,
  detailed,
  open,
}: {
  data: Snapshot;
  detailed: boolean;
  open: Drill;
}) {
  const [from, setFrom] = useState(""),
    [to, setTo] = useState(today()),
    [yearly, setYearly] = useState(false);
  const end = to || today(),
    valid =
      end >= from &&
      end <= today() &&
      end >= "1901-01-01" &&
      (!from || from >= "1901-01-01");
  const { metrics, charts, insights } = useMemo(
    () => report(data, valid ? from : "", valid ? end : today(), yearly),
    [data, from, end, valid, yearly],
  );
  const previous = useMemo(
    () =>
      valid && from
        ? report(data, shift(from, -days(from, end)), shift(from, -1)).metrics
        : null,
    [data, valid, from, end],
  );
  const exportRows = [
    ...metrics.map((m) => ({
      Metric: m.name,
      Group: "",
      Value:
        m.value === null ? "" : m.format === "money" ? m.value / 100 : m.value,
      Unit: m.format === "money" ? "INR" : m.format,
      Definition: m.hint,
    })),
    ...charts.flatMap((c) =>
      c.groups.map((g) => ({
        Metric: c.name,
        Group: g.name,
        Value: c.format === "money" ? g.value / 100 : g.value,
        Unit: c.format === "money" ? "INR" : c.format,
        Definition: c.hint,
      })),
    ),
  ].map((r) => ({ From: from || "Inception", Through: end, ...r }));
  return (
    <>
      <div className={s.tools}>
        <label>
          From
          <input
            type="date"
            min="1901-01-01"
            max={end}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          Through
          <input
            type="date"
            min={from || "1901-01-01"}
            max={today()}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            setFrom(shift(today(), -29));
            setTo(today());
          }}
        >
          Last 30 days
        </button>
        <button
          onClick={() => {
            setFrom("");
            setTo(today());
          }}
        >
          All time
        </button>
        <Exports name="Performance" rows={valid ? exportRows : []} />
      </div>
      {!valid ? (
        <p role="alert">Select a valid date range through today.</p>
      ) : (
        <>
          <div className={s.metrics}>
            {metrics.map((m, i) => {
              const p = previous?.[i].value;
              const delta =
                p && m.value !== null
                  ? ((m.value - p) * 100) / Math.abs(p)
                  : null;
              return (
                <button
                  key={m.name}
                  className={s.kpi}
                  title={m.hint}
                  onClick={() =>
                    open(
                      m.name,
                      m.rows,
                      ["money", "days"].includes(m.format) ? m.format : "count",
                    )
                  }
                >
                  <span>
                    {m.name}
                    <svg
                      aria-hidden="true"
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    >
                      <path
                        d={
                          [
                            "M4 4h16v12H9l-5 4z M8 8h8M8 12h4",
                            "M3 12l6 6L21 6",
                            "M5 19L19 5M7 5a2 2 0 1 0 .01 0M17 15a2 2 0 1 0 .01 0",
                            "M2 10l10-5 10 5-10 5z M6 12v5q6 5 12 0v-5",
                            "M10 4a4 4 0 1 0 .01 0 M3 20q1-9 14-5M19 11v8M15 15h8",
                            "M3 5h16v4H3v11h18V9h-4M16 13h5v4h-5z",
                            "M4 20v-5M10 20V9M16 20V4M22 20V7",
                            "M12 3a9 9 0 1 0 .01 0M12 8v5l4 2",
                            "M6 4h12M6 9h12M9 4q10 8-2 10l7 7",
                            "M6 3h12M6 21h12M7 4c0 9 10 7 10 16M17 4c0 9-10 7-10 16",
                            "M3 11a9 9 0 1 1 2 7M3 6v5h5",
                            "M3 17l7-7 4 4 7-9M15 5h6v6",
                          ][i]
                        }
                      />
                    </svg>
                  </span>
                  <strong>{format(m.value, m.format)}</strong>
                  <small>
                    {delta !== null && i !== 11
                      ? (delta > 0 ? "+" : "") +
                        format(delta, "percent") +
                        " vs prior period"
                      : m.hint}
                  </small>
                </button>
              );
            })}
          </div>
          <section className={s.panel}>
            <h2>Business insights</h2>
            {!insights.length && (
              <p>
                Insights will appear as leads, enrolments and payments are
                recorded.
              </p>
            )}
            <div className={s.insights}>
              {insights.map((item, i) => (
                <button
                  key={i}
                  onClick={() =>
                    open(
                      item.forecast
                        ? "Potential collection"
                        : "Supporting records",
                      item.rows,
                      item.forecast || item.rows.some((r) => r.value > 1)
                        ? "money"
                        : "count",
                    )
                  }
                >
                  <small>{item.forecast ? "Projection" : "Actual"}</small>
                  {item.text}
                </button>
              ))}
            </div>
          </section>
          <div className={s.line}>
            <h2>{detailed ? "Performance breakdown" : "At a glance"}</h2>
            <label>
              Revenue period
              <select
                value={yearly ? "Yearly" : "Monthly"}
                onChange={(e) => setYearly(e.target.value === "Yearly")}
              >
                <option>Monthly</option>
                <option>Yearly</option>
              </select>
            </label>
          </div>
          <div className={s.charts}>
            {charts.slice(0, detailed ? undefined : 4).map((chart) => (
              <Bars key={chart.name} chart={chart} open={open} />
            ))}
          </div>
          <p>
            Amounts in INR · Dates in India time. Select a metric or bar to
            inspect records. Rates without a baseline show a dash. Historical
            figures use current fee terms and recorded dates.
          </p>
        </>
      )}
    </>
  );
}
