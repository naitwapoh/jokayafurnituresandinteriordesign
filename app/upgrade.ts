import { DB, Row } from "./model";
import { sampleCompany } from "./seed";
const removed = [
  "Decor",
  "Projects",
  "Consultations",
  "Mood boards",
  "Proposals",
  "BOQ",
  "Installations",
];
const isDate = (s: any) => /^\d{4}-\d\d-\d\d$/.test(s);
/** Convert records saved before the raw materials, wages and sales changes.
 *  The originals stay in db.archive, which is never sent to the browser. */
export function upgrade(db: DB) {
  const { vat, ...settings } = db.Settings[0];
  db.Settings[0] = { ...sampleCompany, ...settings };
  for (const p of db.Payments) if (p.type === "Deposit") p.type = "Advance";
  // Orders used to have stages. Delivered ones are now marked completed.
  for (const o of db.Orders)
    if ("stage" in o) {
      o.lastStage = o.stage;
      if (o.stage === "Delivered") o.completed ||= o.due;
      delete o.stage;
    }
  if (!db.Decor) return;
  const kept = [
    "Materials",
    "Workers",
    "Orders",
    "Payroll",
    "Payments",
    "Expenses",
  ];
  db.archive = [
    structuredClone(
      Object.fromEntries([...removed, ...kept].map((k) => [k, db[k] || []])),
    ),
  ];
  db.Materials = [
    ...db.Materials.map((r) => ({
      id: r.id,
      name: r.unit ? r.name + " (" + r.unit + ")" : r.name,
      supplier: r.supplier,
      unitCost: r.unitCost,
      stock: r.stock,
    })),
    ...db.Decor.map((r) => ({
      id: r.id,
      name: r.name,
      supplier: r.supplier,
      unitCost: r.cost,
      stock: r.stock,
    })),
  ];
  db.Payroll = db.Payroll.filter((p) => p.type === "Advance").map(
    ({ quantity, ...p }) => ({ ...p, amount: quantity }) as Row,
  );
  // "Mixx by Yas" used to be read as extra "by" and "Yas" fields.
  db.Payments = db.Payments.map(({ by, Yas, ...r }) => {
    const p: Row = r;
    if (!isDate(p.date) && isDate(by))
      Object.assign(p, { receiptNumber: p.date, reference: Yas, date: by });
    if (p.method === "Mixx") p.method = "Mixx by Yas";
    return p;
  });
  db.Expenses = db.Expenses.map((r) => ({
    id: r.id,
    name: r.vendor,
    category: r.category,
    amount: r.amount,
    date: r.date,
    method: r.method === "Cash" ? "Cash" : "Transfer",
    receipt: String(r.receipt).startsWith("data:") ? r.receipt : "",
  }));
  for (const k of removed) delete db[k];
}
