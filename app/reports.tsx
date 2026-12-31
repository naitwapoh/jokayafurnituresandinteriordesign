import { useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { DB, lowStock, money, sum } from "./model";
import { downloadExcel } from "./excel";
export const reportTables: [string, string][] = [
  ["Invoices", "Sales"],
  ["Payments", "Sales payments"],
  ["Quotes", "Quotes"],
  ["Expenses", "Expenses"],
  ["Materials", "Raw materials"],
  ["Products", "Products"],
  ["Orders", "Production orders"],
  ["Usage", "Material use"],
  ["Problems", "Problem reports"],
  ["Workers", "Workers"],
  ["Payroll", "Worker payments"],
  ["Attendance", "Attendance"],
  ["Customers", "Customers"],
  ["Suppliers", "Suppliers"],
];
export function totals(db: DB, vat: number) {
  const sales = sum(db.Invoices),
    received = sum(db.Payments),
    tax = (sales * vat) / (100 + vat),
    expenses = sum(db.Expenses),
    wages = sum(db.Workers, "totalWage"),
    paid = sum(db.Payroll);
  return {
    sales,
    received,
    tax,
    expenses,
    wages,
    paid,
    stock: (db.Materials || []).reduce((a, r) => a + r.unitCost * r.stock, 0),
    profit: sales - tax - expenses - wages,
  };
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
      ["Raw materials", String(db.Materials.length)],
      ["Stock value", money(totals(db, 0).stock)],
      ["Low stock", String(db.Materials.filter(lowStock).length), "warn"],
    ],
    Workers: () => [
      ["Total wages", money(sum(db.Workers, "totalWage"))],
      ["Paid", money(sum(db.Payroll)), "good"],
      [
        "Remaining",
        money(sum(db.Workers, "totalWage") - sum(db.Payroll)),
        "warn",
      ],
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
export default function Reports({
  db,
  role,
  vat,
  table,
}: {
  db: DB;
  role: string;
  vat: number;
  table: (k: string, action: React.ReactNode, name: string) => React.ReactNode;
}) {
  const [pick, set] = useState("All");
  const t = totals(db, vat);
  const summary: [string, number][] = [
    ["Sales", t.sales],
    ["Received from customers", t.received],
    ["Remaining from customers", t.sales - t.received],
    ["Expenses", t.expenses],
    ["Total wages", t.wages],
    ["Paid to workers", t.paid],
    ["Remaining to workers", t.wages - t.paid],
    ["VAT included in sales", t.tax],
    ["Raw material stock value", t.stock],
    ["Estimated profit", t.profit],
  ];
  return (
    <>
      <section className="reportHero">
        <div>
          <small>Estimated profit · all dates</small>
          <strong>{money(t.profit)}</strong>
          <p>Sales less included VAT, expenses and total wages.</p>
        </div>
        <ExcelButton
          main
          text="Download all reports (Excel)"
          run={() =>
            downloadExcel(
              db,
              role,
              "All-reports",
              reportTables.map(([k, name]) => ({ k, name })),
              summary,
            )
          }
        />
      </section>
      <div className="totals four">
        {summary.slice(0, -1).map(([name, v]) => (
          <div className="panel total" key={name}>
            <small>{name}</small>
            <strong>{money(v)}</strong>
          </div>
        ))}
      </div>
      <div className="chips" aria-label="Report category">
        {[["All", "All"], ...reportTables].map(([k, name]) => (
          <button
            key={k}
            aria-pressed={pick === k}
            className={pick === k ? "on" : ""}
            onClick={() => set(k)}
          >
            {name}
            {k !== "All" && <i>{db[k].length}</i>}
          </button>
        ))}
      </div>
      {reportTables
        .filter(([k]) => pick === "All" || pick === k)
        .map(([k, name]) =>
          table(
            k,
            <ExcelButton
              text="Excel"
              run={() =>
                downloadExcel(db, role, name.replaceAll(" ", "-"), [
                  { k, name },
                ])
              }
            />,
            name,
          ),
        )}
    </>
  );
}
