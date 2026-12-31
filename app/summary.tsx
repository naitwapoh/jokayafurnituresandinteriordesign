import { useState } from "react";
import {
  Wallet,
  Hammer,
  Clock,
  Package,
  Banknote,
  Receipt,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  DB,
  Row,
  date,
  lowStock,
  day,
  money,
  paidTo,
  sum,
  wageOf,
} from "./model";
import { totals } from "./reports";
export default function Dashboard({
  db,
  nav,
  owner,
  quick,
}: {
  db: DB;
  nav: (k: string, id?: string) => void;
  owner: boolean;
  quick: React.ReactNode;
}) {
  const [week, period] = useState(true);
  const { sales, received, expenses, profit } = totals(db);
  const jobs = db.Orders?.filter((o) => !o.completed) || [];
  const low: Row[] = ["Products", "Materials"].flatMap(
    (k) =>
      db[k]
        ?.filter((r) => !r.removed && lowStock(r))
        .map((r) => ({ ...r, k })) || [],
  );
  // Workers paid ahead do not reduce what is owed to the others.
  const owed = (db.Workers || []).reduce(
    (a, w) => a + Math.max(0, wageOf(db, w.id) - paidTo(db, w.id)),
    0,
  );
  const due = jobs.filter((o) => o.due <= date(3)).length;
  type Card = [string, string, string, any, boolean?];
  const groups: [string, Card[]][] = [
    [
      "Money",
      [
        ["Invoices", "Sales", money(sales), Wallet],
        ["Invoices", "Received", money(received), Banknote],
        [
          "Invoices",
          "Outstanding",
          money(sales - received),
          Receipt,
          sales > received,
        ],
        ["Expenses", "Expenses", money(expenses), Wallet],
        ["Payroll", "Wages remaining", money(owed), Users, owed > 0],
        ["Reports", "Profit", money(profit), TrendingUp],
      ],
    ],
    [
      "Workshop and stock",
      [
        ["Orders", "In production", String(jobs.length), Hammer],
        ["Orders", "Due within 3 days", String(due), Clock, due > 0],
        ["Products", "Low stock", String(low.length), Package, low.length > 0],
      ],
    ],
  ];
  const open = (k: string, n: string) =>
    nav(k === "Payroll" ? "Workers" : n === "Low stock" ? low[0]?.k || k : k);
  const points = Array.from({ length: week ? 7 : 30 }, (_, i) =>
    date(i - (week ? 6 : 29)),
  );
  const trend = (k: string, f: string) =>
    points.map((day) =>
      sum(
        db[k]?.filter((r) => r.date === day),
        f,
      ),
    );
  const vals = trend("Invoices", "amount");
  const spark: Record<string, number[]> = {
    Sales: vals,
    Received: trend("Payments", "amount"),
    Expenses: trend("Expenses", "amount"),
  };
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
      {quick}
      {groups.map(([name, cards]) => {
        const shown = cards.filter(
          ([k]) => db[k] || (k === "Reports" && owner),
        );
        return (
          shown.length > 0 && (
            <section key={name} className="cardGroup">
              <h3>{name}</h3>
              <div className="metrics">
                {shown.map(([k, n, v, Icon, warn]) => (
                  <button
                    key={n}
                    className={"panel metric" + (warn ? " alert" : "")}
                    onClick={() => open(k, n)}
                  >
                    <div>
                      <Icon />
                      {n}
                    </div>
                    <strong>{v}</strong>
                    {spark[n] && (
                      <svg viewBox="0 0 160 40" aria-hidden="true">
                        <polyline
                          points={line(spark[n])}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                        />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )
        );
      })}
      {db.Invoices && (
        <section className="panel pad">
          <header>
            <h3>Sales · {money(vals.reduce((a, b) => a + b, 0))}</h3>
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
              <div key={i} title={points[i] + " · " + money(v)}>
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
      )}
      <div className="split">
        {(
          [
            db.Orders
              ? ["Orders", "Production orders", jobs]
              : ["Invoices", "Sales", db.Invoices || []],
            ["", "Low stock", low],
          ] as [string, string, Row[]][]
        )
          .filter(([k]) => !k || db[k])
          .map(([k, name, rows]) => (
            <section className="panel pad" key={name}>
              <h3>{name}</h3>
              {!rows.length && <p>Nothing here right now.</p>}
              {rows.slice(0, 6).map((r) => (
                <button
                  className="item"
                  key={(r.k || k) + r.id}
                  onClick={() => nav(r.k || k, r.id)}
                >
                  {r.name}
                  <span className={"badge" + (k ? "" : " warn")}>
                    {k === "Orders"
                      ? "Due " + day(r.due)
                      : k
                        ? money(r.amount)
                        : r.stock + " left"}
                  </span>
                </button>
              ))}
            </section>
          ))}
      </div>
    </>
  );
}
