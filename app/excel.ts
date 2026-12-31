import { cell, columns, date, DB, isMoney, label, Row } from "./model";
type Sheet = { name: string; cols: string[][]; rows: Row[]; k: string };
/** Save real .xlsx files, one worksheet per table. */
export async function downloadExcel(
  db: DB,
  role: string,
  file: string,
  tables: { k: string; name: string; rows?: Row[] }[],
  summary?: [string, number][],
  months: Row[] = [],
) {
  const { default: write } = await import("write-excel-file/browser");
  const head = (value: string) => ({
    value,
    fontWeight: "bold" as const,
    textColor: "#FFFFFF",
    backgroundColor: "#4741A5",
    height: 24,
    alignVertical: "center" as const,
  });
  const sheets: Sheet[] = tables.map(({ k, name, rows }) => ({
    k,
    name,
    rows: (rows || db[k]).filter((r) => !r.removed),
    cols: [
      ...columns(k, role).filter(([, t]) => t !== "file"),
      ...(k === "Orders" ? [["completed", "date"]] : []),
    ],
  }));
  const out = sheets.map(({ k, name, cols, rows }) => ({
    sheet: name,
    stickyRowsCount: 1,
    columns: cols.map(([f, t]) => ({
      width: Math.min(
        42,
        Math.max(
          12,
          label(f, k).length + 9,
          ...rows.map((r) => String(cell(db, k, r, f, t) ?? "").length + 3),
        ),
      ),
    })),
    data: [
      cols.map(([f, t]) => head(label(f, k) + (isMoney(f, t) ? " (TSh)" : ""))),
      ...rows.map((r) =>
        cols.map(([f, t]) => {
          const v = cell(db, k, r, f, t);
          if (v === "" || v == null) return null;
          if (t === "#")
            return { value: Number(v), type: Number, format: "#,##0.##" };
          if (t === "date" && !isNaN(Date.parse(v)))
            return { value: new Date(v), type: Date, format: "dd/mm/yyyy" };
          return { value: String(v), type: String };
        }),
      ),
    ],
  }));
  if (months.length)
    out.unshift({
      sheet: "Profit by period",
      stickyRowsCount: 1,
      columns: [20, 18, 18, 18, 18].map((width) => ({ width })),
      data: [
        ["Dates", "Sales", "Expenses", "Wages", "Profit"].map((x, i) =>
          head(x + (i ? " (TSh)" : "")),
        ),
        ...months.map((m) => [
          { value: m.month, type: String },
          ...[m.sales, m.expenses, m.wages, m.profit].map((value) => ({
            value,
            type: Number,
            format: "#,##0",
          })),
        ]),
      ],
    });
  if (summary)
    out.unshift({
      sheet: "Summary",
      stickyRowsCount: 1,
      columns: [{ width: 34 }, { width: 20 }],
      data: [
        [head("Summary"), head("Amount (TSh)")],
        ...summary.map(([name, value]) => [
          { value: name, type: String },
          { value: Math.round(value), type: Number, format: "#,##0" },
        ]),
      ],
    });
  await write(out as any).toFile("Jokaya-" + file + "-" + date() + ".xlsx");
}
