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
import { DB, Row, date, lowStock, money, sum } from "./model";
import { totals } from "./reports";
export default function Dashboard({
  db,
  nav,
  owner,
  vat,
}: {
  db: DB;
  nav: (k: string, id?: string) => void;
  owner: boolean;
  vat: number;
}) {
  const [week, period] = useState(true);
  const { sales, received, expenses, wages, paid, profit } = totals(db, vat);
  const jobs = db.Orders?.filter((o) => o.stage !== "Delivered") || [];
  const low: Row[] = ["Products", "Materials"].flatMap(
    (k) => db[k]?.filter(lowStock).map((r) => ({ ...r, k })) || [],
  );
  const metrics: [string, string, string, any][] = [
    ["Invoices", "Sales", money(sales), Wallet],
    ["Payments", "Received", money(received), Banknote],
    ["Invoices", "Outstanding", money(sales - received), Receipt],
    ["Expenses", "Expenses", money(expenses), Wallet],
    ["Orders", "In production", String(jobs.length), Hammer],
    [
      "Orders",
      "Due within 3 days",
      String(jobs.filter((o) => o.due <= date(3)).length),
      Clock,
    ],
    ["Products", "Low stock", String(low.length), Package],
    ...(db.Payroll
      ? [
          ["Workers", "Wages remaining", money(wages - paid), Users] as [
            string,
            string,
            string,
            any,
          ],
        ]
      : []),
    ["Reports", "Est. profit", money(profit), TrendingUp],
  ];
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
                            sum(db.Payments.filter((p) => p.date === d)),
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
                    {k ? r.stage || money(r.amount) : r.stock + " left"}
                  </span>
                </button>
              ))}
            </section>
          ))}
      </div>
    </>
  );
}
