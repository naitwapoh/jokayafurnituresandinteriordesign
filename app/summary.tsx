import { useState } from "react";
import {
  Wallet,
  Hammer,
  Clock,
  Palette,
  Package,
  Banknote,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { DB, Row, date } from "./model";
import { money, Export } from "./page";
function sum(rows: Row[] = [], key = "amount") {
  return rows.reduce((a, b) => a + Number(b[key] || 0), 0);
}
export default function Dashboard({
  db,
  page,
  nav,
  owner,
  vat,
}: {
  db: DB;
  page: string;
  nav: (k: string, id?: string) => void;
  owner: boolean;
  vat: number;
}) {
  const [week, period] = useState(true);
  const sales = sum(db.Invoices),
    expenses = sum(db.Expenses),
    tax = (sales * vat) / (100 + vat);
  const payroll =
    db.Workers?.map((w) => {
      const days = new Set(
        db.Attendance.filter((a) => a.worker === w.id && a.clockOut).map(
          (a) => a.date,
        ),
      ).size;
      const entries = db.Payroll?.filter((p) => p.worker === w.id) || [];
      const advances = sum(
        entries.filter((p) => p.type === "Advance"),
        "quantity",
      );
      const gross =
        days * w.dailyWage +
        sum(
          entries.filter((p) => p.type === "Piece-work"),
          "quantity",
        ) *
          w.pieceRate;
      return { name: w.name, days, gross, advances, net: gross - advances };
    }) || [];
  const profit = sales - tax - expenses - sum(payroll, "gross");
  const jobs = db.Orders?.filter((o) => o.stage !== "Delivered") || [];
  const low: Row[] = ["Products", "Decor", "Materials"].flatMap(
    (k) =>
      db[k]
        ?.filter((x) => x.stock <= x.reorderLevel)
        .map((r) => ({ ...r, k })) || [],
  );
  const metrics: [string, string, string, any][] = [
    ["Invoices", "Sales", money(sales), Wallet],
    [
      "Payments",
      "Deposits",
      money(sum(db.Payments?.filter((p) => p.type === "Deposit"))),
      Banknote,
    ],
    ["Orders", "In production", String(jobs.length), Hammer],
    [
      "Orders",
      "Due within 3 days",
      String(jobs.filter((o) => o.due <= date(3)).length),
      Clock,
    ],
    [
      "Projects",
      "Active projects",
      String(db.Projects?.filter((p) => p.phase !== "Handover").length),
      Palette,
    ],
    ["Products", "Low stock", String(low.length), Package],
    ["Invoices", "Outstanding", money(sales - sum(db.Payments)), Receipt],
    ["Reports", "Est. profit", money(profit), TrendingUp],
  ];
  if (page !== "Overview") {
    const reports: DB = { Payroll: payroll };
    if (page === "Reports")
      Object.assign(reports, {
        Summary: [
          { sales, expenses, vat: tax, payroll: sum(payroll, "gross"), profit },
        ],
        Sales: db.Invoices,
        Expenses: db.Expenses,
        Projects: db.Projects.map(({ name, revenue, cost }) => ({
          name,
          revenue,
          cost,
          profit: revenue - cost,
        })),
      });
    return (
      <>
        {page === "Reports" ? (
          <>
            <Export db={reports} />
            <p>
              All dates · Profit estimates deduct included VAT, recorded
              expenses and gross wages. Project estimates use entered revenue
              and cost.
            </p>
          </>
        ) : (
          <p>
            All dates · One daily wage per completed workday, plus pieces ×
            rate, less advances.
          </p>
        )}
        {Object.entries(reports).map(([k, rows]) => (
          <section className="panel" key={k}>
            <header>
              <h3>{k}</h3>
            </header>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {Object.keys(rows[0] || {}).map((f) => (
                      <th key={f}>{f}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      {Object.entries(r).map(([f, v]) => (
                        <td key={f}>
                          {typeof v === "number" && f !== "days"
                            ? money(v)
                            : f === "customer"
                              ? db.Customers.find((c) => c.id === v)?.name
                              : v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </>
    );
  }
  const points = Array.from({ length: week ? 7 : 30 }, (_, i) =>
    date(i - (week ? 6 : 29)),
  );
  const trend = (k: string, f: string) =>
    points.map((day) =>
      sum(
        db[k]?.filter((r) => (r.date || r.due) === day),
        f,
      ),
    );
  const vals = db.Invoices
    ? trend("Invoices", "amount")
    : points.map((day) => db.Projects.filter((r) => r.due === day).length);
  const line = (a: number[]) =>
    a
      .map(
        (v, i) =>
          (i * 160) / (a.length - 1) +
          "," +
          (36 - (32 * v) / Math.max(1, ...a)),
      )
      .join(" ");
  return (
    <>
      <div className="metrics">
        {metrics
          .filter(([k]) => db[k] || (k === "Reports" && owner))
          .map(([k, n, v, Icon], i) => (
            <button
              key={n}
              className="panel metric"
              onClick={() => nav(n === "Low stock" ? low[0]?.k || k : k)}
            >
              <div>
                <Icon />
                {n}
              </div>
              <strong>{v}</strong>
              {[0, 1].includes(i) && db.Invoices && (
                <svg viewBox="0 0 160 40">
                  <polyline
                    points={line(
                      i
                        ? points.map((d) =>
                            sum(
                              db.Payments.filter(
                                (p) => p.type === "Deposit" && p.date === d,
                              ),
                            ),
                          )
                        : vals,
                    )}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                  />
                </svg>
              )}
            </button>
          ))}
      </div>
      <section className="panel pad">
        <header>
          <h3>
            {db.Invoices ? "Sales" : "Project deadlines"} ·{" "}
            {db.Invoices
              ? money(vals.reduce((a, b) => a + b, 0))
              : vals.reduce((a, b) => a + b, 0)}
          </h3>
          <div className="tabs">
            {["Weekly", "Monthly"].map((x, i) => (
              <button
                key={x}
                className={week === !i ? "on" : ""}
                onClick={() => period(!i)}
              >
                {x}
              </button>
            ))}
          </div>
        </header>
        <div className="bars">
          {vals.map((v, i) => (
            <div
              key={i}
              title={points[i] + " · " + (db.Invoices ? money(v) : v)}
            >
              <b
                style={{
                  height: Math.max(1, (95 * v) / Math.max(...vals, 1)) + "%",
                }}
              />
              <small>{week || i % 6 === 0 ? points[i].slice(8) : ""}</small>
            </div>
          ))}
        </div>
      </section>
      {[[...(db.Orders ? jobs : db.Projects || db.Invoices)], low].map(
        (a, i) => (
          <section className="panel pad" key={i}>
            <h3>
              {i
                ? "Low stock"
                : db.Orders
                  ? "Production orders"
                  : db.Projects
                    ? "Design studio"
                    : "Invoices"}
            </h3>
            {a.slice(0, 6).map((r) => (
              <button
                className="item"
                key={r.id}
                onClick={() =>
                  nav(
                    r.k ||
                      (db.Orders
                        ? "Orders"
                        : db.Projects
                          ? "Projects"
                          : "Invoices"),
                    r.id,
                  )
                }
              >
                {r.name}
                <span className="badge">
                  {i
                    ? r.stock + " left"
                    : r.stage || r.phase || money(r.amount)}
                </span>
              </button>
            ))}
          </section>
        ),
      )}
    </>
  );
}
