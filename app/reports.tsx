import { useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  TriangleAlert,
} from "lucide-react";
import {
  date,
  day,
  DB,
  lowStock,
  money,
  paidFor,
  paidTo,
  Row,
  sum,
  wageOf,
} from "./model";
import { downloadExcel } from "./excel";
export const reportTables: [string, string][] = [
  ["Invoices", "Sales"],
  ["Payments", "Sales payments"],
  ["Quotes", "Quotes"],
  ["Expenses", "Expenses"],
  ["Materials", "Raw materials"],
  ["Products", "Products"],
  ["Orders", "Production orders"],
  ["Workers", "Workers"],
  ["Payroll", "Worker payments"],
  ["Attendance", "Attendance"],
  ["Customers", "Customers"],
  ["Suppliers", "Suppliers"],
];
export function totals(db: DB) {
  const sales = sum(db.Invoices),
    received = sum(db.Payments),
    expenses = sum(db.Expenses),
    wages = sum(db.Orders, "pay"),
    paid = sum(db.Payroll);
  return {
    sales,
    received,
    expenses,
    wages,
    paid,
    stock: (db.Materials || [])
      .filter((r) => !r.removed)
      .reduce((a, r) => a + r.unitCost * r.stock, 0),
    profit: sales - expenses - wages,
  };
}
/** Sales, expenses, wages and profit for each month, newest first. */
export function monthly(db: DB) {
  const months: Record<
    string,
    { sales: number; expenses: number; wages: number }
  > = {};
  const add = (day: string, k: "sales" | "expenses" | "wages", n: number) => {
    const m = (day || "").slice(0, 7);
    months[m] ??= { sales: 0, expenses: 0, wages: 0 };
    months[m][k] += Number(n) || 0;
  };
  db.Invoices.forEach((r) => add(r.date, "sales", r.amount));
  db.Expenses.forEach((r) => add(r.date, "expenses", r.amount));
  db.Orders.filter((r) => r.pay).forEach((r) => add(r.taken, "wages", r.pay));
  return Object.entries(months)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([m, v]) => ({
      month: m
        ? new Date(m + "-01").toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })
        : "No date",
      ...v,
      profit: v.sales - v.expenses - v.wages,
    }));
}
export function ExcelButton({
  run,
  text = "Download Excel",
  main = false,
}: {
  run: () => Promise<void>;
  text?: string;
  main?: boolean;
}) {
  const [state, set] = useState("");
  return (
    <button
      className={main ? "primary" : "outlineBtn excel"}
      disabled={state === "busy"}
      onClick={async () => {
        set("busy");
        try {
          await run();
          set("");
        } catch {
          set("failed");
        }
      }}
    >
      {main ? <Download /> : <FileSpreadsheet />}
      {state === "busy"
        ? "Preparing…"
        : state === "failed"
          ? "Download failed, try again"
          : text}
    </button>
  );
}
/** Totals shown above the main lists. */
export function Totals({ db, k }: { db: DB; k: string }) {
  const by = (t: string, f: string, v: string) =>
    sum(db[t]?.filter((r) => r[f] === v));
  const items: Record<string, () => [string, string, string?][]> = {
    Invoices: () => [
      ["Amount required", money(sum(db.Invoices))],
      ["Received", money(sum(db.Payments)), "good"],
      ["Amount remaining", money(sum(db.Invoices) - sum(db.Payments)), "warn"],
    ],
    Expenses: () => [
      ["Total expenses", money(sum(db.Expenses))],
      ["Paid in cash", money(by("Expenses", "method", "Cash"))],
      ["Paid by transfer", money(by("Expenses", "method", "Transfer"))],
    ],
    Materials: () => [
      ["Raw materials", String(db.Materials.filter((r) => !r.removed).length)],
      ["Stock value", money(totals(db).stock)],
      [
        "Low stock",
        String(db.Materials.filter((r) => !r.removed && lowStock(r)).length),
        "warn",
      ],
    ],
    Workers: () => [
      ["Total wages", money(sum(db.Orders, "pay"))],
      ["Paid", money(sum(db.Payroll)), "good"],
      ["Remaining", money(sum(db.Orders, "pay") - sum(db.Payroll)), "warn"],
    ],
    Payroll: () => [
      ["Total paid", money(sum(db.Payroll))],
      ["Paid as advance", money(by("Payroll", "type", "Advance"))],
      ["Requested by worker", money(by("Payroll", "type", "Requested"))],
    ],
  };
  if (!items[k] || (k === "Workers" && !db.Payroll)) return null;
  return (
    <div className="totals">
      {items[k]().map(([name, value, tone]) => (
        <div className={"panel total " + (tone || "")} key={name}>
          <small>{name}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
const periods = ["All dates", "Daily", "Weekly", "Monthly", "Yearly"];
const datedBy: Record<string, string> = {
  Invoices: "date",
  Payments: "date",
  Quotes: "date",
  Expenses: "date",
  Orders: "taken",
  Payroll: "date",
  Attendance: "date",
};
const recordGroups: [string, string[]][] = [
  ["Sales", ["Invoices", "Payments", "Quotes", "Customers"]],
  ["Workshop", ["Orders", "Workers", "Payroll", "Attendance"]],
  ["Stock and money", ["Products", "Materials", "Suppliers", "Expenses"]],
];
const nameOf = Object.fromEntries(reportTables);
type Range = { from: string; to: string };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (s: string, days: number) => {
  const d = new Date(s);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
};
const monthRange = (y: number, m: number): Range => ({
  from: iso(new Date(Date.UTC(y, m, 1))),
  to: iso(new Date(Date.UTC(y, m + 1, 0))),
});
/** Dates covered by a period that contains the chosen day. Weeks start Monday. */
function rangeOf(period: string, on: string): Range | null {
  const d = new Date(on);
  if (period === "Daily") return { from: on, to: on };
  if (period === "Weekly") {
    const from = shift(on, -((d.getUTCDay() + 6) % 7));
    return { from, to: shift(from, 6) };
  }
  if (period === "Monthly")
    return monthRange(d.getUTCFullYear(), d.getUTCMonth());
  if (period === "Yearly")
    return { from: on.slice(0, 4) + "-01-01", to: on.slice(0, 4) + "-12-31" };
  return null;
}
const monthName = (s: string, style: "short" | "long" = "long") =>
  new Date(s).toLocaleDateString("en-GB", {
    month: style,
    year: style === "long" ? "numeric" : "2-digit",
    timeZone: "UTC",
  });
const rangeName = (period: string, x: Range | null) =>
  !x
    ? "All dates"
    : period === "Daily"
      ? day(x.from)
      : period === "Weekly"
        ? day(x.from) + " – " + day(x.to)
        : period === "Monthly"
          ? monthName(x.from)
          : x.from.slice(0, 4);
const within = (d: string, x: Range | null) =>
  !x || (!!d && d >= x.from && d <= x.to);
const during = (db: DB, x: Range | null): DB =>
  Object.fromEntries(
    Object.entries(db).map(([k, rows]) => [
      k,
      rows.filter(
        (r) => !r.removed && (!datedBy[k] || within(r[datedBy[k]], x)),
      ),
    ]),
  );
const compact = (n: number) =>
  n >= 1e6
    ? +(n / 1e6).toFixed(1) + "M"
    : n >= 1e4
      ? +(n / 1e3).toFixed(1) + "K"
      : n.toLocaleString("en-US");
const series = [
  ["sales", "Sales"],
  ["expenses", "Expenses"],
  ["wages", "Worker pay"],
] as const;
type Bucket = { name: string; sales: number; expenses: number; wages: number };
/** Days of a week, weeks of a month, months of a year, or the latest months. */
function buckets(db: DB, period: string, x: Range | null): Bucket[] {
  const make = (name: string, part: Range): Bucket => {
    const t = totals(during(db, part));
    return { name, sales: t.sales, expenses: t.expenses, wages: t.wages };
  };
  const weekday = (s: string) =>
    new Date(s).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  if (x && (period === "Daily" || period === "Weekly")) {
    // One day alone says little, so it is shown with the six days before it.
    const from = period === "Daily" ? shift(x.to, -6) : x.from;
    return Array.from({ length: 7 }, (_, i) => shift(from, i)).map((d) =>
      make(weekday(d), { from: d, to: d }),
    );
  }
  if (x && period === "Monthly") {
    const end = Number(x.to.slice(8));
    const month = x.from.slice(0, 8);
    return [
      [1, 7],
      [8, 14],
      [15, 21],
      [22, end],
    ].map(([a, b]) =>
      make(a + "–" + b + " " + monthName(x.from, "short").split(" ")[0], {
        from: month + String(a).padStart(2, "0"),
        to: month + b.toString().padStart(2, "0"),
      }),
    );
  }
  if (x)
    return Array.from({ length: 12 }, (_, i) => {
      const m = monthRange(Number(x.from.slice(0, 4)), i);
      return make(monthName(m.from, "short").split(" ")[0], m);
    });
  const days = [
    ...db.Invoices.map((r) => r.date),
    ...db.Expenses.map((r) => r.date),
    ...db.Orders.filter((r) => r.pay).map((r) => r.taken),
    date(),
  ]
    .filter(Boolean)
    .sort();
  let m = rangeOf("Monthly", days[days.length - 1])!;
  const out: Bucket[] = [];
  // At least three months, so a single month still has something beside it.
  while (out.length < 12 && (out.length < 3 || m.to >= days[0])) {
    out.unshift(make(monthName(m.from, "short"), m));
    m = rangeOf("Monthly", shift(m.from, -1))!;
  }
  return out;
}
function Chart({ data }: { data: Bucket[] }) {
  const max = Math.max(...data.flatMap((b) => [b.sales, b.expenses, b.wages]));
  if (!max) return <p className="empty">Nothing recorded for these dates.</p>;
  const size = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 2.5, 5, 10].find((x) => x * size * 4 >= max)! * size;
  const top = step * 4;
  return (
    <div className="plot">
      <div className="axis" aria-hidden="true">
        {[4, 3, 2, 1, 0].map((i) => (
          <span key={i}>{compact(step * i)}</span>
        ))}
      </div>
      <div className="columns">
        {data.map((b, i) => (
          <div
            key={b.name}
            className={"slot" + (i >= data.length / 2 ? " late" : "")}
            tabIndex={0}
            role="img"
            aria-label={
              b.name +
              ": " +
              series.map(([k, n]) => n + " " + money(b[k])).join(", ")
            }
          >
            <div className="bunch">
              {series.map(([k]) => (
                <i
                  key={k}
                  className={"s-" + k}
                  style={{ height: (100 * b[k]) / top + "%" }}
                />
              ))}
            </div>
            <small>{b.name}</small>
            <div className="tip" aria-hidden="true">
              <b>{b.name}</b>
              {series.map(([k, n]) => (
                <span key={k}>
                  <i className={"s-" + k} />
                  <strong>{money(b[k])}</strong>
                  {n}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
export default function Reports({
  db,
  role,
  table,
}: {
  db: DB;
  role: string;
  table: (
    k: string,
    rows: Row[],
    action: React.ReactNode,
    name: string,
  ) => React.ReactNode;
}) {
  const [pick, set] = useState("");
  const [period, choose] = useState(periods[0]);
  const [on, go] = useState(date());
  const range = rangeOf(period, on);
  const name = rangeName(period, range);
  const earlier = range && rangeOf(period, shift(range.from, -1));
  const now = totals(db);
  const part = during(db, range);
  const t = totals(part);
  const before = earlier ? totals(during(db, earlier)).profit : null;
  const chart = buckets(db, period, range);
  // The table lists the same parts as the chart, plus undated pay for all dates.
  const parts =
    period === "All dates"
      ? monthly(part)
      : period === "Daily"
        ? []
        : chart.map(({ name, ...v }) => ({
            month: name,
            ...v,
            profit: v.sales - v.expenses - v.wages,
          }));
  const missing = db.Orders.filter((o) => !o.pay || !o.taken).length;
  const customers = db.Customers.map((c) => ({
    name: c.name,
    left: db.Invoices.filter((r) => r.customer === c.id).reduce(
      (a, r) => a + r.amount - paidFor(db, r.id),
      0,
    ),
  }))
    .filter((c) => c.left > 0)
    .sort((a, b) => b.left - a.left);
  const workers = db.Workers.map((w) => ({
    name: w.name,
    left: wageOf(db, w.id) - paidTo(db, w.id),
  }))
    .filter((w) => w.left > 0)
    .sort((a, b) => b.left - a.left);
  const owed = sum(workers, "left");
  const byCategory: Record<string, number> = {};
  for (const r of part.Expenses) {
    const name = String(r.category).trim();
    byCategory[name] = (byCategory[name] || 0) + r.amount;
  }
  const costs = [
    ...Object.entries(byCategory).map(([name, v]) => ({
      name,
      v,
      wage: false,
    })),
    { name: "Worker pay", v: t.wages, wage: true },
  ]
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v);
  const spent = t.expenses + t.wages;
  const shown = costs.slice(0, 6);
  if (costs.length > 6)
    shown.push({
      name: "Other expenses",
      v: sum(costs.slice(6), "v"),
      wage: false,
    });
  const summary: [string, number][] = [
    ["Sales", t.sales],
    ["Expenses", t.expenses],
    ["Worker pay", t.wages],
    ["Profit", t.profit],
    ["Received from customers", t.received],
    ["Paid to workers", t.paid],
    ["Today: cash balance", now.received - now.expenses - now.paid],
    ["Today: customers still owe", now.sales - now.received],
    ["Today: workers still to be paid", owed],
    ["Today: raw material stock value", now.stock],
  ];
  const file = range ? "-" + period + "-" + range.from : "";
  const excel = (k: string) => (
    <ExcelButton
      text="Excel"
      run={() =>
        downloadExcel(db, role, nameOf[k].replaceAll(" ", "-") + file, [
          { k, name: nameOf[k], rows: part[k] },
        ])
      }
    />
  );
  const unit =
    { Daily: "day", Weekly: "week", Monthly: "month", Yearly: "year" }[
      period
    ] || "";
  const bar = (
    <div className="reportBar">
      <div className="chips" role="group" aria-label="Dates">
        {periods.map((x) => (
          <button
            key={x}
            aria-pressed={period === x}
            className={period === x ? "on" : ""}
            onClick={() => {
              choose(x);
              go(date());
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {range && (
        <div className="stepper">
          <button
            aria-label={"Previous " + unit}
            onClick={() => go(earlier!.from)}
          >
            <ChevronLeft />
          </button>
          <b aria-live="polite">{name}</b>
          <button
            aria-label={"Next " + unit}
            disabled={range.to >= date()}
            onClick={() => go(shift(range.to, 1))}
          >
            <ChevronRight />
          </button>
          <input
            type="date"
            aria-label="Go to a date"
            value={on}
            max={date()}
            onChange={(e) => e.target.value && go(e.target.value)}
          />
        </div>
      )}
      <ExcelButton
        main
        text="Download everything"
        run={() =>
          downloadExcel(
            db,
            role,
            "All-reports" + file,
            reportTables.map(([k, name]) => ({ k, name, rows: part[k] })),
            summary,
            parts,
          )
        }
      />
    </div>
  );
  if (pick)
    return (
      <>
        <button className="back" onClick={() => set("")}>
          <ArrowLeft />
          Report summary
        </button>
        {bar}
        <div className="chips" role="group" aria-label="Report category">
          {[["All", "All"], ...reportTables].map(([k, name]) => (
            <button
              key={k}
              aria-pressed={pick === k}
              className={pick === k ? "on" : ""}
              onClick={() => set(k)}
            >
              {name}
              {k !== "All" && <i>{part[k].length}</i>}
            </button>
          ))}
        </div>
        {reportTables
          .filter(([k]) => pick === "All" || pick === k)
          .map(([k, name]) => table(k, part[k], excel(k), name))}
      </>
    );
  const people = (
    title: string,
    total: number,
    rows: { name: string; left: number }[],
    none: string,
    k: string,
  ) => (
    <section className="panel pad">
      <header>
        <h3>{title}</h3>
        <b className="figure">{money(total)}</b>
      </header>
      {rows.length ? (
        <dl className="lines">
          {rows.slice(0, 5).map((r, i) => (
            <div key={r.name + i}>
              <dt>{r.name}</dt>
              <dd>{money(r.left)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{none}</p>
      )}
      <button
        className="back"
        onClick={() => {
          choose(periods[0]);
          set(k);
        }}
      >
        See all {nameOf[k].toLowerCase()}
      </button>
    </section>
  );
  return (
    <>
      {bar}
      <section className="panel statement">
        <div>
          <small>
            {t.profit < 0 ? "Loss" : "Profit"} · {name}
          </small>
          <strong className={t.profit < 0 ? "low" : ""}>
            {money(Math.abs(t.profit))}
          </strong>
          {before !== null && (
            <p>
              {unit[0].toUpperCase() + unit.slice(1)} before: {money(before)}
            </p>
          )}
          {t.sales > 0 && t.profit > 0 && (
            <p>
              You keep {Math.round((100 * t.profit) / t.sales)}% of what you
              sell.
            </p>
          )}
        </div>
        <dl className="lines">
          <div>
            <dt>Sales</dt>
            <dd>{money(t.sales)}</dd>
          </div>
          <div>
            <dt>Less expenses</dt>
            <dd>{money(-t.expenses)}</dd>
          </div>
          <div>
            <dt>Less worker pay</dt>
            <dd>{money(-t.wages)}</dd>
          </div>
          <div className="sum">
            <dt>{t.profit < 0 ? "Loss" : "Profit"}</dt>
            <dd>{money(t.profit)}</dd>
          </div>
        </dl>
      </section>
      {missing > 0 && (
        <p className="notice">
          <TriangleAlert />
          {missing} production {missing === 1 ? "order has" : "orders have"} no
          worker pay or order date, so the real profit may be lower.
        </p>
      )}
      <div className="split wide">
        <section className="panel pad">
          <header>
            <h3>
              Sales and costs
              {period === "Daily" && <small>7 days up to {name}</small>}
            </h3>
            <div className="legend">
              {series.map(([k, n]) => (
                <span key={k}>
                  <i className={"s-" + k} />
                  {n}
                </span>
              ))}
            </div>
          </header>
          <Chart data={chart} />
        </section>
        <section className="panel pad">
          <header>
            <h3>Where the money went</h3>
            <b className="figure">{money(spent)}</b>
          </header>
          {shown.length ? (
            <div className="shares">
              {shown.map((c) => (
                <div
                  key={c.name + c.wage}
                  title={Math.round((100 * c.v) / spent) + "% of costs"}
                >
                  <span>
                    {c.name}
                    <b>{money(c.v)}</b>
                  </span>
                  <i
                    className={c.wage ? "s-wages" : "s-expenses"}
                    style={{ width: (100 * c.v) / shown[0].v + "%" }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p>No expenses or worker pay for these dates.</p>
          )}
        </section>
      </div>
      <h3 className="part">
        Today <small>These do not change with the dates above.</small>
      </h3>
      <div className="split three">
        {people(
          "Customers still owe",
          now.sales - now.received,
          customers,
          "Every customer has paid.",
          "Invoices",
        )}
        {people(
          "Workers still to be paid",
          owed,
          workers,
          "No worker is waiting for payment.",
          "Workers",
        )}
        <section className="panel pad">
          <h3>What the business has</h3>
          <dl className="lines">
            <div>
              <dt>
                Cash balance
                <small>Received, less expenses and worker payments</small>
              </dt>
              <dd>{money(now.received - now.expenses - now.paid)}</dd>
            </div>
            <div>
              <dt>
                Raw materials in stock
                <small>Price × number in stock</small>
              </dt>
              <dd>{money(now.stock)}</dd>
            </div>
          </dl>
        </section>
      </div>
      {period !== "Daily" && (
        <section className="panel">
          <header>
            <h3>
              {period === "Weekly"
                ? "Day by day"
                : period === "Monthly"
                  ? "Week by week"
                  : "Month by month"}
            </h3>
          </header>
          <div className="scroll">
            <table className="records">
              <thead>
                <tr>
                  <th>Dates</th>
                  {["Sales", "Expenses", "Worker pay", "Profit"].map((x) => (
                    <th className="num" key={x}>
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parts.map((m) => (
                  <tr key={m.month}>
                    <td data-label="Dates">{m.month}</td>
                    <td className="num" data-label="Sales">
                      {money(m.sales)}
                    </td>
                    <td className="num" data-label="Expenses">
                      {money(m.expenses)}
                    </td>
                    <td className="num" data-label="Worker pay">
                      {money(m.wages)}
                    </td>
                    <td className="num" data-label="Profit">
                      <span
                        className={"badge " + (m.profit < 0 ? "warn" : "good")}
                      >
                        {money(m.profit)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!parts.length && (
            <p className="empty">Nothing recorded for these dates.</p>
          )}
        </section>
      )}
      <section className="panel pad">
        <header>
          <h3>Open or download records</h3>
          <button className="outlineBtn" onClick={() => set("All")}>
            Show all on one page
          </button>
        </header>
        <div className="split three">
          {recordGroups.map(([name, keys]) => (
            <div key={name} className="recordList">
              <h4>{name}</h4>
              {keys.map((k) => (
                <div key={k}>
                  <button onClick={() => set(k)}>
                    {nameOf[k]}
                    <span className="count">{part[k].length}</span>
                  </button>
                  {excel(k)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
