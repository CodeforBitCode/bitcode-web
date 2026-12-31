import {
  days,
  money,
  net,
  referenceId,
  shift,
  today,
  type Lead,
  type Student,
  type Snapshot,
} from "./model";
export type Fact = {
  id: string;
  label: string;
  detail: string;
  value: number;
  date: string;
};
export type Metric = {
  name: string;
  value: number | null;
  format: "count" | "percent" | "money" | "days";
  rows: Fact[];
  hint: string;
};
export type Chart = {
  name: string;
  format: Metric["format"];
  groups: { name: string; value: number; rows: Fact[] }[];
  hint: string;
};
const unique = (rows: Student[]) =>
  Array.from(new Map(rows.map((s) => [s.studentId, s])).values());
const activeOn = (s: Student, day: string) =>
  s.joined <= day && (!s.ended || s.ended > day);
const ratio = (a: number, b: number) => (b ? (100 * a) / b : null);
export function format(value: number | null, kind: Metric["format"]) {
  if (value === null) return "—";
  if (kind === "money") return money(value);
  return (
    value.toLocaleString("en-IN", { maximumFractionDigits: 1 }) +
    { days: " days", percent: "%", count: "" }[kind]
  );
}
export function balances(data: Snapshot, asOf = today()) {
  const totals = new Map<string, number>();
  for (const r of data.receipts)
    if (r.paid <= asOf)
      totals.set(
        r.registrationId,
        (totals.get(r.registrationId) ?? 0) + r.amount,
      );
  return new Map(
    data.students.map((s) => {
      const paid = totals.get(s.id) ?? 0,
        owed = net(s) - paid;
      return [
        s.id,
        {
          paid,
          owed,
          state:
            owed === 0
              ? "Settled"
              : s.due && s.due < asOf
                ? "Overdue"
                : paid
                  ? "Part paid"
                  : "Unpaid",
        },
      ] as const;
    }),
  );
}
const leadFact = (l: Lead): Fact => ({
  id: l.id,
  label: l.studentName || l.name,
  detail: l.source + " · " + l.status,
  value: 1,
  date: l.enquiryDate,
});
const fact = (s: Student): Fact => ({
  id: s.id,
  label: s.name,
  detail: referenceId(s.studentId) + " · " + s.course,
  value: 1,
  date: s.joined,
});
const sum = (rows: Fact[]) => rows.reduce((n, r) => n + r.value, 0);
function groups(rows: Fact[], label: (r: Fact) => string, chrono = false) {
  const map = new Map<string, Fact[]>();
  for (const row of rows) {
    const key = label(row) || "Unspecified";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(row);
  }
  return Array.from(map, ([name, rows]) => ({
    name,
    rows,
    value: sum(rows),
  })).sort((a, b) =>
    chrono ? a.name.localeCompare(b.name) : b.value - a.value,
  );
}
export function report(
  data: Snapshot,
  start: string,
  end: string,
  yearly = false,
) {
  const from = start || "0001-01-01",
    inRange = (d: string) => d >= from && d <= end;
  const courses = new Map(data.students.map((s) => [s.id, s]));
  const leads = data.leads.filter((l) => inRange(l.enquiryDate));
  const conversions = leads.filter(
    (l) =>
      l.status === "converted" &&
      (!l.conversionDate || l.conversionDate <= end),
  );
  const touched = new Set(
    data.history
      .filter((h) => h.status === "contacted" && h.at.slice(0, 10) <= end)
      .map((h) => h.recordId),
  );
  const convertedIds = new Set(conversions.map((l) => l.id));
  const followed = leads.filter(
    (l) =>
      touched.has(l.id) || l.status === "contacted" || convertedIds.has(l.id),
  );
  const active = unique(data.students.filter((s) => activeOn(s, end)));
  const first = new Map<string, Student>();
  for (const s of data.students)
    if (
      s.joined <= end &&
      (!first.has(s.studentId) || first.get(s.studentId)!.joined > s.joined)
    )
      first.set(s.studentId, s);
  const people = [...first.values()],
    fresh = people.filter((s) => inRange(s.joined)),
    cohort = data.students.filter((s) => inRange(s.joined));
  const month = end.slice(0, 7) + "-01",
    prevEnd = shift(month, -1),
    prevStart = prevEnd.slice(0, 7) + "-01";
  const payments = data.receipts
    .filter((r) => r.paid <= end && courses.has(r.registrationId))
    .map((r) => ({
      ...fact(courses.get(r.registrationId)!),
      date: r.paid,
      value: r.amount,
      detail: courses.get(r.registrationId)!.course + " · " + r.reference,
    }));
  const received = payments.filter((r) => inRange(r.date)),
    monthly = payments.filter((r) => r.date >= month),
    prior = payments.filter((r) => r.date >= prevStart && r.date <= prevEnd);
  const balancesAtEnd = balances(data, end);
  const outstanding = data.students
    .filter((s) => s.joined <= end && balancesAtEnd.get(s.id)!.owed > 0)
    .map((s) => ({
      ...fact(s),
      value: balancesAtEnd.get(s.id)!.owed,
      date: s.due,
    }));
  const retainedSince = start || prevEnd;
  const base = unique(data.students.filter((s) => activeOn(s, retainedSince)));
  const still = new Set(active.map((s) => s.studentId));
  const retained = base.filter((s) => still.has(s.studentId));
  const lastDay = new Map<string, string>();
  for (const s of data.students.filter((s) => s.joined <= end)) {
    const date = s.ended && s.ended < end ? s.ended : end;
    if ((lastDay.get(s.studentId) || "") < date) lastDay.set(s.studentId, date);
  }
  const spans = people.map((s) => ({
    ...fact(s),
    value: days(s.joined, lastDay.get(s.studentId)!),
  }));
  const metrics: Metric[] = [];
  function card(
    name: string,
    rows: Fact[],
    hint: string,
    format: Metric["format"] = "count",
    value: number | null = sum(rows),
  ) {
    metrics.push({ name, rows, hint, format, value });
  }
  card(
    "Total enquiries",
    leads.map(leadFact),
    "Received in the selected period",
  );
  card(
    "Conversions",
    conversions.map(leadFact),
    "Selected leads converted by the end date",
  );
  card(
    "Conversion rate",
    leads.map(leadFact),
    "Converted ÷ enquiries in this cohort",
    "percent",
    ratio(conversions.length, leads.length),
  );
  card(
    "Active students",
    active.map(fact),
    "Distinct learners active on the end date",
  );
  card(
    "New this month",
    people.filter((s) => s.joined >= month).map(fact),
    "First joining date in " + month.slice(0, 7),
  );
  card(
    "Revenue collected",
    received,
    "Receipts dated in the selected period",
    "money",
  );
  card(
    "Monthly revenue",
    monthly,
    "Receipts in " + month.slice(0, 7) + " through the end date",
    "money",
  );
  card(
    "Outstanding fees",
    outstanding,
    "Net agreed fees less receipts through the end date",
    "money",
  );
  card(
    "Revenue per student",
    received,
    "Period revenue ÷ all students joined by the end date",
    "money",
    people.length ? sum(received) / people.length : null,
  );
  card(
    "Average lifetime",
    spans,
    "First joining through final exit or end date, including gaps",
    "days",
    spans.length ? sum(spans) / spans.length : null,
  );
  card(
    "Student retention",
    base.map((s) => ({
      ...fact(s),
      detail: still.has(s.studentId) ? "Retained" : "No longer active",
    })),
    "Share of students active on " +
      retainedSince +
      " still active at period end",
    "percent",
    ratio(retained.length, base.length),
  );
  card(
    "Revenue growth",
    monthly.concat(prior),
    "End month to date versus prior full month",
    "percent",
    ratio(sum(monthly) - sum(prior), sum(prior)),
  );
  const leadById = new Map(leads.map((l) => [l.id, l]));
  const linked = new Set(
    data.students
      .filter((s) => s.enquiryId && activeOn(s, end))
      .map((s) => s.enquiryId),
  );
  const charts: Chart[] = [];
  function chart(
    name: string,
    groups: Chart["groups"],
    format: Chart["format"] = "count",
    hint = "Selected period",
  ) {
    charts.push({ name, groups, format, hint });
  }
  const time = (r: Fact) => r.date.slice(0, yearly ? 4 : 7);
  chart("Revenue trends", groups(received, time, true), "money");
  chart(
    "Conversion funnel",
    [
      ["Enquiries", leads],
      ["Followed up", followed],
      ["Converted", conversions],
      ["Active", conversions.filter((l) => linked.has(l.id))],
    ].map(([name, rows]) => ({
      name: name as string,
      value: rows.length,
      rows: (rows as Lead[]).map(leadFact),
    })),
    "count",
    "Converted leads count as followed up. Active requires a linked course.",
  );
  chart(
    "Student growth",
    groups(fresh.map(fact), (r) => r.date.slice(0, 7), true),
    "count",
    "First enrolments by month",
  );
  const schools = groups(
    fresh.map(fact),
    (r) => courses.get(r.id)!.institution,
  );
  chart("Schools & colleges", schools, "count", "New students by institution");
  const byCourse = (r: Fact) => courses.get(r.id)!.course;
  const popular = groups(cohort.map(fact), byCourse);
  chart("Course popularity", popular, "count", "Course starts");
  const earners = groups(received, byCourse);
  chart("Course revenue", earners, "money");
  const won = convertedIds;
  const sources = groups(leads.map(leadFact), (r) => leadById.get(r.id)!.source)
    .map((g) => {
      const n = g.rows.filter((r) => won.has(r.id)).length;
      return {
        ...g,
        name: g.name + " (" + n + "/" + g.rows.length + ")",
        value: (100 * n) / g.rows.length,
      };
    })
    .sort((a, b) => b.value - a.value);
  chart(
    "Source conversion",
    sources,
    "percent",
    "Conversions / leads by source",
  );
  const retention = popular
    .map((g) => ({
      ...g,
      value:
        (100 *
          g.rows.filter(
            (r) =>
              activeOn(courses.get(r.id)!, end) ||
              courses.get(r.id)!.status === "completed",
          ).length) /
        g.rows.length,
    }))
    .sort((a, b) => b.value - a.value);
  chart(
    "Course retention",
    retention,
    "percent",
    "Share active or successfully completed among course starts",
  );
  chart(
    "Student lifetime",
    groups(spans, (r) =>
      r.value < 31
        ? "Under 1 month"
        : r.value <= 90
          ? "1–3 months"
          : r.value <= 180
            ? "3–6 months"
            : "Over 6 months",
    ).map((g) => ({ ...g, value: g.rows.length })),
    "count",
    "Students by duration through end date",
  );
  chart(
    "Fee collection",
    [
      { name: "Collected", value: sum(payments), rows: payments },
      { name: "Outstanding", value: sum(outstanding), rows: outstanding },
    ],
    "money",
    "Cumulative through end date",
  );
  chart(
    "Lifetime value",
    groups(payments, (r) => {
      const s = courses.get(r.id)!;
      return s.name + " · " + referenceId(s.studentId);
    }),
    "money",
    "Cumulative receipts per student through end date",
  );
  const exits = new Set(
    data.students
      .filter(
        (c) =>
          c.ended === lastDay.get(c.studentId) &&
          ["inactive", "discontinued"].includes(c.status),
      )
      .map((c) => c.studentId),
  );
  const churn = people.filter(
    (s) =>
      !still.has(s.studentId) &&
      inRange(lastDay.get(s.studentId)!) &&
      exits.has(s.studentId),
  );
  chart(
    "Student churn",
    groups(
      churn.map((s) => ({ ...fact(s), date: lastDay.get(s.studentId)! })),
      (r) => r.date.slice(0, 7),
      true,
    ),
    "count",
    "Final exit was inactive or discontinued, with no active courses",
  );
  const insights: { text: string; rows: Fact[]; forecast?: boolean }[] = [];
  const add = (text: string, rows: Fact[], forecast = false) =>
    insights.push({ text, rows, forecast });
  const overdue = outstanding.filter((r) => r.date && r.date < end);
  if (overdue.length)
    add(
      money(sum(overdue)) +
        " overdue across " +
        overdue.length +
        " course balances. Follow up on these payments.",
      overdue,
    );
  const follow = data.leads.filter(
    (l) =>
      l.followUp &&
      l.followUp <= end &&
      ["new", "contacted"].includes(l.status),
  );
  if (follow.length)
    add(
      follow.length + " open enquiries have follow-ups due.",
      follow.map(leadFact),
    );
  const school = schools.find((g) => g.name !== "Unspecified");
  if (school)
    add(
      "Prioritise outreach to " +
        school.name +
        " · " +
        school.value +
        " new students.",
      school.rows,
    );
  if (earners.length)
    add(
      earners[0].name + " leads revenue with " + money(earners[0].value) + ".",
      earners[0].rows,
    );
  if (sources[0]?.value)
    add(
      "Highest conversion rate · " +
        sources[0].name +
        " at " +
        format(sources[0].value, "percent") +
        ".",
      sources[0].rows,
    );
  if (retention.length)
    add(
      "Highest course retention · " +
        retention[0].name +
        " at " +
        format(retention[0].value, "percent") +
        ".",
      retention[0].rows,
    );
  const previous = people.filter(
      (s) => s.joined >= prevStart && s.joined <= prevEnd,
    ),
    current = people.filter((s) => s.joined >= month);
  if (previous.length)
    add(
      "New students " +
        (current.length === previous.length
          ? "unchanged"
          : current.length > previous.length
            ? "up"
            : "down") +
        " · " +
        current.length +
        " this month to date vs " +
        previous.length +
        " last month.",
      [...current, ...previous].map(fact),
    );
  const upcoming = outstanding.filter(
    (r) => r.date >= end && r.date <= shift(end, 30),
  );
  if (upcoming.length)
    add(
      money(sum(upcoming)) +
        " potentially due in the next 30 days, assuming full balances are paid on their next due date.",
      upcoming,
      true,
    );
  const missing = outstanding.filter((r) => !r.date);
  if (missing.length)
    add(
      missing.length +
        " outstanding balances have no payment date. Schedule a follow-up.",
      missing,
    );
  return { metrics, charts, insights };
}
